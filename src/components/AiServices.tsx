import {feedback} from "../ui/feedback";
import { Collection } from "../ui/Collection";
import { useEffect, useState } from "react";
import { Check, ChevronRight, Eye, EyeOff, Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import {
  type AiAction, type AiSettings, type Profile, features, featureNames, protocols, protocolNames, presets
} from "../../shared/aiSettings";
import { apiFetch } from "../services/emailAuth";
import { AppModal, ConfirmModal } from "./AppModal";
import { OptionPicker } from "./OptionPicker";

type Editor = Omit<Profile, "id"> & { id?: string; apiKey: string };

async function send<T>(user: string, action?: AiAction): Promise<T> {
  const response = await apiFetch("/api/ai-settings", {
    method: action ? "POST" : "GET",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + user },
    body: action && JSON.stringify(action)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.message ?? "配置暂不可用，请稍后重试。");
  return result;
}

function fromPreset([name, protocol, baseUrl]: typeof presets[number]): Editor {
  return { name, protocol, baseUrl, model: "", apiKey: "" };
}

export default function AiServices({ user, onChange }: { user: string; onChange: () => Promise<void> }) {
  const [settings, setSettings] = useState<AiSettings>();
  const [editor, setEditor] = useState<Editor>();
  const [routingOpen, setRoutingOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [modelQuery, setModelQuery] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [modalNotice, setModalNotice] = useState("");
  const [modalError, setModalError] = useState("");

  useEffect(() => {
    let active = true;
    void send<AiSettings>(user).then(data => { if (active) setSettings(data); })
      .catch(() => { if (active) setError("无法读取 AI 配置，请刷新重试。"); });
    return () => { active = false; };
  }, [user]);

  function openEditor(value?: Editor) {
    setEditor(value);
    setModels([]);
    setModelQuery("");
    setRevealed(false);
    setModalError("");
    setModalNotice("");
  }

  async function run(action: AiAction, fromModal = false) {
    if (busy) return;
    setBusy(true);
    if (fromModal) {
      setModalError("");
      setModalNotice("");
    } else {
      setError("");
      setNotice("");
    }
    try {
      if (action.action === "models") {
        const result = await send<{ models: string[] }>(user, action);
        setModels(result.models);
        setModalNotice(`已获取 ${result.models.length} 个模型，也可以手动输入。`);
      } else if (action.action === "test") {
        await send(user, action);
        feedback("success","action");
        setModalNotice("连接成功，模型已回复。");
      } else {
        const finish = action.action === "delete" ? prepareSand(document.querySelector(".ai-form")?.closest(".app-modal") ?? null, "sand", "danger") : undefined;
        const updated = await send<AiSettings>(user, action);
        finish?.();
        setSettings(updated);
        if(action.action!=="delete")feedback("confirm","action");
        if (action.action === "save" || action.action === "delete") {
          setConfirmDeleteId(null);
          openEditor();
        }
        if (action.action === "route") {
          setRoutingOpen(false);
        }
        setError("");
        setNotice(action.action === "delete" ? "配置已删除。" : "已保存。");
        void onChange();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "请检查网络后重试。";
      if (fromModal) setModalError(message);
      else setError(message);
    } finally {
      setBusy(false);
    }
  }

  const customRouteCount = settings ? Object.keys(settings.routes).length : 0;

  return (
    <div className="ai-services">
      <div className="settings-detail-actions">
        <button className="ghost-button" type="button" disabled={!settings || busy} onClick={() => openEditor(fromPreset(presets[0]))}>
          <Plus size={15} />新增配置
        </button>
      </div>

      {settings ? (
        <>
          {!settings.profiles.length ? (
            <p>还没有配置模型。基础记录可正常使用，灵感和周回顾使用内置建议。</p>
          ) : null}
          <Collection items={settings.profiles} initial={5}>{profile => {
            const active = profile.id === settings.defaultId;
            return (
              <div key={profile.id} className={active ? "ai-profile selected" : "ai-profile"}>
                <div>
                  <strong>{profile.name}</strong>
                  <small>{profile.model} · {protocolNames[profile.protocol]}</small>
                </div>
                <button
                  type="button"
                  disabled={active || busy}
                  className="ghost-button"
                  onClick={() => void run({
                    action: "route", revision: settings.revision, defaultId: profile.id, routes: settings.routes
                  })}
                >
                  {active ? <Check size={13} /> : null}{active ? "默认" : "设为默认"}
                </button>
                <button
                  type="button"
                  className="name-pencil"
                  disabled={busy}
                  aria-label={"编辑 " + profile.name}
                  onClick={() => openEditor({ ...profile, apiKey: "" })}
                >
                  <Pencil size={15} />
                </button>
              </div>
            );
          }}</Collection>
          {settings.defaultId ? (
            <button
              type="button"
              className="settings-entry-row"
              disabled={busy}
              onClick={() => { setModalError(""); setModalNotice(""); setRoutingOpen(true); }}
            >
              <span className="settings-entry-copy">
                <strong><SlidersHorizontal size={15} />按功能指定模型</strong>
                <small>{customRouteCount ? `已单独指定 ${customRouteCount} 项功能` : "全部跟随默认配置，点击可按场景分别指定"}</small>
              </span>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          ) : null}
        </>
      ) : null}

      {busy && !editor && !routingOpen ? <small role="status">正在处理…</small> : null}
      {notice ? <small role="status">{notice}</small> : null}
      {error ? <p className="v2-error" role="alert">{error}</p> : null}

      {settings && editor ? (
        <AppModal
          label={editor.id ? "编辑 AI 配置" : "新增 AI 配置"}
          eyebrow="AI 服务"
          title={editor.id ? `编辑 ${editor.name || "配置"}` : "新增模型配置"}
          className="ai-editor-modal"
          onClose={() => openEditor()}
        >
          {(close) => (
            <fieldset disabled={busy} className="compose-fields ai-form">
              <div className="ai-presets">
                {presets.map(preset => (
                  <button
                    type="button"
                    key={preset[0]}
                    aria-pressed={editor.baseUrl === preset[2] || (!preset[2] && !presets.some(p => p[2] === editor.baseUrl))}
                    onClick={() => openEditor({ ...fromPreset(preset), id: editor.id })}
                  >
                    {preset[0]}
                  </button>
                ))}
              </div>
              <label>配置名称<input value={editor.name} maxLength={60} onChange={e => setEditor({ ...editor, name: e.target.value })} /></label>
              <div className="ai-presets" role="group" aria-label="接口协议">
                {protocols.map(protocol => (
                  <button
                    type="button"
                    key={protocol}
                    aria-pressed={protocol === editor.protocol}
                    onClick={() => { if (protocol !== editor.protocol) openEditor({ ...editor, protocol, auth: undefined, apiKey: "" }); }}
                  >
                    {protocolNames[protocol]}
                  </button>
                ))}
              </div>
              {editor.protocol === "messages" ? (
                <div className="ai-presets">
                  <button type="button" aria-pressed={editor.auth !== "bearer"} onClick={() => setEditor({ ...editor, auth: "apiKey" })}>x-api-key</button>
                  <button type="button" aria-pressed={editor.auth === "bearer"} onClick={() => setEditor({ ...editor, auth: "bearer" })}>Bearer</button>
                </div>
              ) : null}
              <label>
                接口地址 · Base URL
                <input
                  value={editor.baseUrl}
                  type="url"
                  placeholder="https://example.com/v1"
                  autoCapitalize="none"
                  spellCheck={false}
                  onChange={e => openEditor({ ...editor, baseUrl: e.target.value, apiKey: "" })}
                />
              </label>
              <small>请保留服务商要求的版本路径。密钥和所选内容会发送到上面的地址。</small>
              <div className="password-field">
                <label htmlFor="personal-key">API Key</label>
                <div>
                  <input
                    id="personal-key"
                    type={revealed ? "text" : "password"}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder={editor.id ? "地址和协议不变时，留空沿用原密钥" : "输入服务商提供的 API Key"}
                    value={editor.apiKey}
                    onChange={e => { setEditor({ ...editor, apiKey: e.target.value }); setModalNotice(""); setModels([]); }}
                  />
                  <button type="button" aria-label={revealed ? "隐藏密钥" : "显示密钥"} onClick={() => setRevealed(!revealed)}>
                    {revealed ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
              <div className="ai-model">
                <label>
                  模型名称
                  <input
                    value={editor.model}
                    placeholder="手动填写或从列表选择"
                    autoCapitalize="none"
                    onChange={e => { setEditor({ ...editor, model: e.target.value }); setModalNotice(""); }}
                  />
                </label>
                <button type="button" className="ghost-button" onClick={() => void run({ action: "models", profile: editor }, true)}>获取模型</button>
              </div>
              {models.length > 0 ? (
                <div className="ai-presets ai-model-list" aria-label="可用模型">
                  {models.length > 12 && <input type="search" aria-label="搜索模型" placeholder="搜索模型" value={modelQuery} onChange={e => setModelQuery(e.target.value)} />}
                  <Collection items={models.filter(m => m.toLowerCase().includes(modelQuery.trim().toLowerCase()))} scope={modelQuery}>{model => (
                    <button
                      type="button"
                      key={model}
                      aria-pressed={editor.model === model}
                      onClick={() => { setEditor({ ...editor, model }); setModalNotice(""); }}
                    >
                      {model}
                    </button>
                  )}</Collection>
                </div>
              ) : null}
              {editor.id ? <small>更换地址或协议需重填密钥，关联功能将改用这套配置的新模型。</small> : null}
              <small>密钥按账号加密保存，不进入空间备份。测试连接会发起一次简短请求，可能计费。</small>
              {busy ? <small role="status">正在处理…</small> : null}
              {modalNotice ? <small role="status">{modalNotice}</small> : null}
              {modalError ? <p className="v2-error" role="alert">{modalError}</p> : null}
              <footer className="modal-footer ai-actions">
                {editor.id ? (
                  <button type="button" className="name-pencil" aria-label="删除配置" onClick={() => setConfirmDeleteId(editor.id!)}>
                    <Trash2 size={16} />
                  </button>
                ) : null}
                <button type="button" className="ghost-button" onClick={close}>取消</button>
                <button type="button" className="ghost-button" disabled={!editor.model.trim()} onClick={() => void run({ action: "test", profile: editor }, true)}>测试连接</button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={!editor.name.trim() || !editor.model.trim() || !editor.baseUrl.trim()}
                  onClick={() => void run({ action: "save", revision: settings.revision, profile: editor }, true)}
                >
                  保存配置
                </button>
              </footer>
            </fieldset>
          )}
        </AppModal>
      ) : null}

      {settings && routingOpen && settings.defaultId ? (
        <ModelRoutesModal
          key={settings.revision}
          settings={settings}
          busy={busy}
          error={modalError}
          onSave={(action) => void run(action, true)}
          onClose={() => setRoutingOpen(false)}
        />
      ) : null}

      {settings && confirmDeleteId ? (
        <ConfirmModal
          eyebrow="AI 服务"
          title="删除这套配置？"
          description="删除后对应的密钥也会一并移除，使用它的功能将自动跟随默认配置。"
          confirmLabel="确认删除"
          danger
          busy={busy}
          onConfirm={() => void run({ action: "delete", revision: settings.revision, id: confirmDeleteId }, true)}
          onClose={() => setConfirmDeleteId(null)}
        />
      ) : null}
    </div>
  );
}

function ModelRoutesModal({
  settings,
  busy,
  error,
  onSave,
  onClose
}: {
  settings: AiSettings;
  busy: boolean;
  error: string;
  onSave: (action: AiAction) => void;
  onClose: () => void;
}) {
  const [routes, setRoutes] = useState(settings.routes);
  const defaultProfile = settings.profiles.find((profile) => profile.id === settings.defaultId);
  const profileOptions = [
    {
      value: "",
      label: "跟随默认",
      description: defaultProfile ? `当前默认：${defaultProfile.name}（${defaultProfile.model}）` : "跟随默认配置"
    },
    ...settings.profiles.map((profile) => ({
      value: profile.id,
      label: profile.name,
      description: `${protocolNames[profile.protocol]} · ${profile.model}`
    }))
  ];

  return (
    <AppModal
      label="按功能指定模型"
      eyebrow="AI 服务"
      title="按功能指定模型"
      className="ai-routing-modal"
      onClose={onClose}
    >
      {(close) => (
        <div className="ai-form">
          {features.map(feature => {
            const choice = routes[feature];
            const label = featureNames[feature];
            const selectedProfile = choice ? settings.profiles.find(p => p.id === choice.profileId) : undefined;
            return (
              <div key={feature} className="ai-route-card">
                <div className="ai-route-field">
                  <span className="ai-route-label">{label}</span>
                  <OptionPicker
                    eyebrow="按功能指定模型"
                    title={`${label}使用的配置`}
                    ariaLabel={label + "配置"}
                    value={choice?.profileId ?? ""}
                    options={profileOptions}
                    disabled={busy}
                    onChange={(nextProfileId) => {
                      const next = { ...routes };
                      if (nextProfileId) next[feature] = { profileId: nextProfileId };
                      else delete next[feature];
                      setRoutes(next);
                    }}
                  />
                </div>
                {choice ? (
                  <label className="ai-route-model">
                    指定模型（可选）
                    <input
                      disabled={busy}
                      aria-label={label + "模型"}
                      value={choice.model ?? ""}
                      placeholder={`留空沿用 ${selectedProfile?.model ?? "默认模型"}`}
                      onChange={e => setRoutes({ ...routes, [feature]: { ...choice, model: e.target.value || undefined } })}
                    />
                  </label>
                ) : null}
              </div>
            );
          })}
          <small>留空使用配置中的模型。今日灵感仅在使用 DeepSeek 官方搜索且获得来源时显示联网结果。</small>
          {error ? <p className="v2-error" role="alert">{error}</p> : null}
          <footer className="modal-footer">
            <button type="button" className="ghost-button" disabled={busy} onClick={close}>取消</button>
            <button
              type="button"
              className="primary-button"
              disabled={busy}
              onClick={() => onSave({ action: "route", routes, defaultId: settings.defaultId!, revision: settings.revision })}
            >
              保存分配
            </button>
          </footer>
        </div>
      )}
    </AppModal>
  );
}
import { prepareSand } from "../ui/effects";
