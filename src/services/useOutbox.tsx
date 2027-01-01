import { useEffect, useRef, useState, useMemo, type Dispatch, type SetStateAction } from "react";
import { liveQuery } from "dexie";
import { AppModal } from "../components/AppModal";
import { confirmAction } from "../components/confirmDialog";
import type { V2SpaceContent, V2Member, V2PartnerSpace, V2MediaAsset } from "../../shared/partnerSpaceContracts";
import { ApiResponseError, getSpaceContent } from "./partnerSpaceClient";
import { jobs, loadJobs, complete, resource, snapshots, sessionKey, type Job, type Operation } from "./outboxDb";
import { deliver } from "./outboxDelivery";
import { project } from "./outboxProjection";

function handlesOwnFailure(op: Operation){
  return op.type==="reminder" && !op.edit && !op.onlyReminder;
}

function nextJob(rows: Job[]) {
  const blocked = new Set<string>();
  for (const row of rows) {
    if (row.error || (row.undoUntil ?? 0) > Date.now()) blocked.add(resource(row.op));
    else if (!blocked.has(resource(row.op))) return row;
  }
}
export async function cachedSession(token: string) {
  return snapshots.get(await sessionKey(token));
}

export function useOutbox(
  space: V2PartnerSpace | null,
  member: V2Member | null,
  token: string | undefined,
  base: V2SpaceContent | null,
  setBase: Dispatch<SetStateAction<V2SpaceContent | null>>
) {
  const scope = space && member && token ? space.id + ":" + member.id : "";
  const [list, setList] = useState<Job[]>([]);
  const [notice, setNotice] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  const [wake, setWake] = useState(0);
  const current = useRef(scope);
  current.current = scope;
  const preview = useRef(new Map<string, string>());
  const rows = useMemo(() => list.filter((row) => row.scope === scope), [list, scope]);
  const head = nextJob(rows)?.seq;
  // 撤销窗口写入本机队列，刷新后仍生效，不阻塞其他资源。
  useEffect(()=>{
    const now=Date.now();
    const deadline=Math.min(...rows.map(row=>row.undoUntil??Infinity).filter(value=>value>now));
    if(!Number.isFinite(deadline)) return;
    const timer=window.setTimeout(()=>setWake(v=>v+1),deadline-now+1);
    return ()=>clearTimeout(timer);
  },[rows,wake]);
  const retry = useRef(0);
  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine);
      setWake((v) => v + 1);
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    if (!token || !base || !space || !member) return;
    let active = true;
    void sessionKey(token)
      .then((key) => {
        if (active) return snapshots.put({ space, member, content: { ...base, footprintLocations: [] } }, key);
      })
      .catch(() => setNotice("无法缓存离线内容，请检查本机存储空间。"));
    return () => {
      active = false;
    };
  }, [token, space, member, base]);
  useEffect(() => {
    setNotice("");
    setList([]);
    if (!scope) return;
    const sub = liveQuery(() => loadJobs(scope)).subscribe({
      next: (items) => {
        const keep = new Set<string>();
        for (const { files, op } of items) {
          if (!files?.length || !(op.type === "memory" || op.type === "visit" || op.type === "record")) continue;
          const ids = op.value.mediaAssetIds.slice(-files.length);
          files.forEach((file, i) => {
            keep.add(ids[i]);
            if (!preview.current.has(ids[i])) preview.current.set(ids[i], URL.createObjectURL(file));
          });
        }
        for (const [id, url] of preview.current)
          if (!keep.has(id)) {
            URL.revokeObjectURL(url);
            preview.current.delete(id);
          }
        setList(items);
      },
      error: () => setNotice("本机存储不可用，请允许网站保存数据。")
    });
    return () => {
      sub.unsubscribe();
      preview.current.forEach((url) => URL.revokeObjectURL(url));
      preview.current.clear();
    };
  }, [scope]);
  const loaded = !!base;
  useEffect(() => {
    if (!head || !online || !loaded || !token) return;
    let active = true,
      timer: number;
    const sync = async () => {
      if (!active) return;
      const job = nextJob(await loadJobs(scope));
      if (!active || !job || job.seq !== head) return;
      try {
        const { saved, assets } = await deliver(job, token);
        if (current.current === scope) setBase((c) => c && project(c, saved, assets));
        await complete(job, saved, assets);
        retry.current = 0;
      } catch (e) {
        if (e instanceof ApiResponseError && e.status < 500 && ![408, 429].includes(e.status)) {
          await jobs.update(head, { error: e.message || "服务器未接受本次修改。" });
          if (!handlesOwnFailure(job.op) && current.current === scope) {
            setOpened(head);
            void getSpaceContent(job.op.value.spaceId, token)
              .then((latest) => {
                if (current.current === scope) setBase((previous) => (previous === base ? latest : previous));
              })
              .catch(() => undefined);
          }
          return;
        }
        if (active)
          timer = window.setTimeout(() => setWake((v) => v + 1), Math.min(30000, 750 * 2 ** retry.current++));
      }
    };
    const task = navigator.locks ? navigator.locks.request("yuer:" + scope, sync) : sync();
    void task.catch(() => setNotice("同步暂停，请检查浏览器存储后刷新。"));
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [head, online, loaded, scope, token, wake, setBase]);
  const visible = useMemo(() => {
    if (!base || !member || !space) return base;
    const blocked = new Set<string>();
    return rows.reduce((content, row) => {
      const { op, files } = row;
      if (row.error) blocked.add(resource(op));
      if (blocked.has(resource(op))) return content;
      const assets: V2MediaAsset[] = [];
      if (files?.length && (op.type === "visit" || op.type === "memory" || op.type === "record")) {
        const ids = op.value.mediaAssetIds.slice(-files.length);
        files.forEach((file, i) =>
          assets.push({
            id: ids[i],
            url: preview.current.get(ids[i])!,
            storage: "url",
            ownerId: member.id,
            spaceId: space.id,
            visibility: "private",
            kind: file.type.startsWith("audio/") ? "audio" : file.type.startsWith("video/") ? "video" : "image",
            filename: file.name,
            createdAt: op.value.createdAt
          })
        );
      }
      return project(content, op, assets);
    }, base);
  }, [base, rows, member, space]);
  async function enqueue(op: Operation, files?: File[], undoUntil?:number) {
    if (
      !scope ||
      !base ||
      !space ||
      !member ||
      !token ||
      scope !== current.current ||
      op.value.spaceId !== space.id
    )
      throw new Error("请重新进入空间。");
    try {
      await jobs.add({ scope, op, files, undoUntil });
    } catch {
      throw new Error("无法保存到本机，请检查浏览器存储空间。");
    }
  }
  async function forget() {
    if (token) await snapshots.delete(await sessionKey(token));
  }
  const issue = rows.find((r) => r.error && !handlesOwnFailure(r.op));
  const [opened, setOpened] = useState<number>();
  const value = issue?.op.value;
  const status = notice ? (
    <p role="alert">{notice}</p>
  ) : issue && value ? (
    <>
      <button className="ghost-button" onClick={() => setOpened(issue.seq)}>
        查看未同步修改
      </button>
      {opened === issue.seq && (
        <AppModal label="同步未完成" title="同步未完成" onClose={() => setOpened(undefined)}>
          <p role="alert">{issue.error}</p>
          <strong>{"title" in value ? value.title : "name" in value ? value.name : value.visit?.placeName}</strong>
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {"content" in value ? value.content : "note" in value ? value.note : value.address}
          </p>
          <a
            download="本地修改.json"
            href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(issue.op, null, 2))}
          >
            下载本地修改
          </a>
          {issue.files?.map((file, i) => (
            <a
              key={i}
              download={file.name}
              href={
                issue.op.type === "memory" || issue.op.type === "visit"
                  ? preview.current.get(issue.op.value.mediaAssetIds.slice(-issue.files!.length)[i])
                  : undefined
              }
            >
              {file.name}
            </a>
          ))}
          <button className="ghost-button" onClick={() => void jobs.update(issue.seq!, { error: undefined })}>
            重试
          </button>
          <button
            className="ghost-button"
            onClick={async e => {
              const finish = prepareSand(e.currentTarget.closest(".app-modal"), "sand", "danger");
              if (await confirmAction({ message: "放弃这条未同步的修改和它的后续编辑？", danger: true })) {
                await jobs
                  .where("scope")
                  .equals(scope)
                  .and((j) => resource(j.op) === resource(issue.op) && j.seq! >= issue.seq!)
                  .delete();
                finish();
              }
            }}
          >
            放弃本地修改
          </button>
        </AppModal>
      )}
    </>
  ) : head ? (
    <small role="status">
      {online ? "待同步" : "离线 · 待同步"} {rows.length}
    </small>
  ) : null;
  return { visible, enqueue, rows, status, forget, busy: !!head };
}
import { prepareSand } from "../ui/effects";
