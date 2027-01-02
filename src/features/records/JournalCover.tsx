import { RollingCount } from "../../ui/RollingCount";
import { MemberAvatar } from "../../components/MemberAvatar";
import type { V2Member, V2MediaAsset } from "../../services/partnerSpaceClient";
import { useV2MediaHref } from "../../services/mediaAssetUrl";
import { localDateKey } from "../../services/calendar";
import type { FeedItem } from "./recordFeedModel";

export function JournalCover({ items, members, media, onOpen }: { members: V2Member[]; media: Map<string,V2MediaAsset>; items: FeedItem[]; onOpen: (key: string) => void }) {
  const now = new Date();
  const today = localDateKey(now);
  const memory = items.find(item => {
    const day = localDateKey(new Date(item.createdAt));
    return day < today && day.slice(4) === today.slice(4);
  });
  const photo = useV2MediaHref(memory?.mediaAssets.find(asset => asset.kind === "image"));
  const years = memory ? now.getFullYear() - new Date(memory.createdAt).getFullYear() : 0;
  const label = years === 1 ? "去年的今天" : years + " 年前的今天";
  const first = items.at(-1);
  const start = first && localDateKey(new Date(first.createdAt));
  const days = start && start <= today ? 1 + Math.round((Date.parse(today) - Date.parse(start)) / 86400000) : 0;
  const date = now.toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "long" });
  return (
    <div className="diary-cover">
      {memory ? (
        <button type="button" onClick={() => onOpen(memory.recordKey)}>
          {photo && <img src={photo} alt="" />}
          <small>{label}　›</small>
          <strong>{memory.content}</strong>
        </button>
      ) : (
        <div>
          <strong>{date}</strong>
          <small>{days ? <>一起记录的第 <RollingCount value={days} animateOnMount /> 天</> : "写下今天的第一件小事"}</small>
          <span className="journal-pair">{members.map(m => <MemberAvatar key={m.id} name={m.displayName} avatarMediaId={m.avatarMediaId} mediaById={media} />)}</span>
        </div>
      )}
    </div>
  );
}
