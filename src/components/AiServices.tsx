import { useEffect, useState } from "react";
import { Check, Eye, EyeOff, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import {
  type AiAction, type AiSettings, type Profile, features, featureNames, protocols, protocolNames, presets
} from "../../shared/aiSettings";
import { apiFetch } from "../services/emailAuth";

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
  const [models, setModels] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void send<AiSettings>(user).then(data => { if (active) setSettings(data); })
      .catch(() => { if (active) setError("无法读取 AI 配置，请刷新重试。"); });
    return () => { active = false; };
  }, [user]);

  function change(value?: Editor) {
    setEditor(value);
    setModels([]);
    setRevealed(false);
    setError("");
    setNotice("");
  }

  async function run(action: AiAction) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (action.action === "models") {
        const result = await send<{ models: string[] }>(user, action);
        setModels(result.models);
        setNotice(`已获取 ${result.models.length} 个模型，也可以手动输入。`);
      } else if (action.action === "test") {
        await send(user, action);
        setNotice("连接成功，模型已回复。");
      } else {
        const updated = await send<AiSettings>(user, action);
        setSettings(updated);
        change();
        setNotice(action.action === "delete" ? "配置已删除。" : "已保存。");
        void onChange();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "请检查网络后重试。");
    } finally {
      setBusy(false);
    }
  }

  return <section className="v2-space-panel ai-services" aria-label="AI 服务">
    <div className="section-heading">
      <Sparkles size={17}/><h2>AI 服务</h2>
      {!editor && <button className="ghost-button" disabled={!settings || busy} onClick={() => change(fromPreset(presets[0]))}>
        <Plus size={15}/>新增配置</button>}
    </div>
    {settings && !editor && <>
      {!settings.profiles.length && <p>还没有配置模型。基础记录可正常使用，灵感和周回顾使用本地规则。</p>}
      {settings.profiles.map(profile => {
        const active = profile.id === settings.defaultId;
        return <div key={profile.id} className={active ? "ai-profile selected" : "ai-profile"}>
          <div><strong>{profile.name}</strong><small>{profile.model}</small></div>
          <button disabled={active || busy} className="ghost-button" onClick={() => void run({
            action: "route", revision: settings.revision, defaultId: profile.id, routes: settings.routes
          })}>{active && <Check size={13}/>}{active ? "默认" : "设为默认"}</button>
          <button className="name-pencil" disabled={busy} aria-label={"编辑 " + profile.name}
            onClick={() => change({ ...profile, apiKey: "" })}><Pencil size={15}/></button>
        </div>;
      })}
      {settings.defaultId && <ModelRoutes key={settings.revision} settings={settings} busy={busy} onSave={run}/>}
    </>}
    {settings && editor && <fieldset disabled={busy} className="compose-fields ai-form">
      <div className="ai-presets">
        {presets.map(preset => <button type="button" key={preset[0]}
          aria-pressed={editor.baseUrl === preset[2] || (!preset[2] && !presets.some(p => p[2] === editor.baseUrl))}
          onClick={() => change({ ...fromPreset(preset), id: editor.id })}>{preset[0]}</button>)}
      </div>
      <label>配置名称<input value={editor.name} maxLength={60} onChange={e => setEditor({ ...editor, name: e.target.value })}/></label>
      <div className="ai-presets" role="group" aria-label="接口协议">
        {protocols.map(protocol => <button key={protocol} aria-pressed={protocol === editor.protocol}
          onClick={() => { if (protocol !== editor.protocol) change({ ...editor, protocol, auth: undefined, apiKey: "" }); }}>
          {protocolNames[protocol]}</button>)}
      </div>
      {editor.protocol === "messages" && <div className="ai-presets">
        <button aria-pressed={editor.auth !== "bearer"} onClick={() => setEditor({ ...editor, auth: "apiKey" })}>x-api-key</button>
        <button aria-pressed={editor.auth === "bearer"} onClick={() => setEditor({ ...editor, auth: "bearer" })}>Bearer</button>
      </div>}
      <label>接口地址 · Base URL<input value={editor.baseUrl} type="url" placeholder="https://example.com/v1"
        autoCapitalize="none" spellCheck={false} onChange={e => change({ ...editor, baseUrl: e.target.value, apiKey: "" })}/></label>
      <small>请保留服务商要求的版本路径。密钥和所选内容会发送到上面的地址。</small>
      <div className="password-field">
        <label htmlFor="personal-key">API Key</label>
        <div>
          <input id="personal-key" type={revealed ? "text" : "password"} autoComplete="off" autoCapitalize="none" spellCheck={false}
            placeholder={editor.id ? "地址和协议不变时，留空沿用原密钥" : "输入服务商提供的 API Key"}
            value={editor.apiKey} onChange={e => { setEditor({ ...editor, apiKey: e.target.value }); setNotice(""); setModels([]); }}/>
          <button aria-label={revealed ? "隐藏密钥" : "显示密钥"} onClick={() => setRevealed(!revealed)}>{revealed ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
        </div>
      </div>
      <div className="ai-model">
        <label>模型名称<input value={editor.model} placeholder="手动填写或从列表选择" autoCapitalize="none"
          onChange={e => { setEditor({ ...editor, model: e.target.value }); setNotice(""); }}/></label>
        <button className="ghost-button" onClick={() => void run({ action: "models", profile: editor })}>获取模型</button>
      </div>
      {models.length > 0 && <div className="ai-presets ai-model-list" aria-label="可用模型">
        {models.map(model => <button key={model} aria-pressed={editor.model === model}
          onClick={() => { setEditor({ ...editor, model }); setNotice(""); }}>{model}</button>)}
      </div>}
      {editor.id && <small>更换地址或协议需重填密钥，关联功能将改用这套配置的新模型。</small>}
      <small>密钥按账号加密保存，不进入空间备份。测试连接会发起一次简短请求，可能计费。</small>
      <div className="ai-actions">
        {editor.id && <button className="name-pencil" aria-label="删除配置" onClick={() => {
          if (editor.id && window.confirm("删除该配置和密钥？使用它的功能将跟随默认配置。"))
            void run({ action:"delete", revision:settings.revision, id:editor.id });
        }}><Trash2 size={16}/></button>}
        <button className="ghost-button" onClick={() => change()}>取消</button>
        <button className="ghost-button" disabled={!editor.model.trim()} onClick={() => void run({ action:"test", profile:editor })}>测试连接</button>
        <button className="primary-button" disabled={!editor.name.trim() || !editor.model.trim() || !editor.baseUrl.trim()}
          onClick={() => void run({ action:"save", revision: settings.revision, profile:editor })}>保存配置</button>
      </div>
    </fieldset>}
    {busy && <small role="status">正在处理…</small>}
    {notice && <small role="status">{notice}</small>}
    {error && <p className="v2-error" role="alert">{error}</p>}
  </section>;
}

function ModelRoutes({ settings, busy, onSave }: { settings: AiSettings; busy: boolean; onSave: (action: AiAction) => void }) {
  const [routes, setRoutes] = useState(settings.routes);
  return <details className="ai-routing">
    <summary>按功能指定模型</summary>
    {features.map(feature => {
      const choice = routes[feature];
      const label = featureNames[feature];
      return <div key={feature} className="ai-route">
        <label>{label}
          <select disabled={busy} aria-label={label + "配置"} value={choice?.profileId ?? ""}
            onChange={e => {
              const next = { ...routes };
              if (e.target.value) next[feature] = { profileId:e.target.value };
              else delete next[feature];
              setRoutes(next);
            }}>
            <option value="">跟随默认</option>
            {settings.profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        {choice && <input disabled={busy} aria-label={label + "模型"} value={choice.model ?? ""}
          placeholder={settings.profiles.find(p => p.id === choice.profileId)?.model}
          onChange={e => setRoutes({ ...routes, [feature]: { ...choice, model: e.target.value || undefined } })}/>}
      </div>;
    })}
    <small>留空使用配置中的模型。今日灵感仅在使用 DeepSeek 官方搜索且获得来源时显示联网结果。</small>
    <button className="secondary-button" disabled={busy} onClick={() => onSave({
      action: "route", routes, defaultId: settings.defaultId!, revision: settings.revision
    })}>保存分配</button>
  </details>;
}
