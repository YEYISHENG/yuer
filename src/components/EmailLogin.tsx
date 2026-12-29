import { Hills } from "../ui/Hills";
import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import App from "../App";

export default function EmailLogin({ auth }: { auth: SupabaseClient["auth"] }) {
  const [userId, setUserId] = useState<string | null>();
  const [mode, setMode] = useState<"login" | "signup" | "forgot" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      setVisible(false);
      if (event === "PASSWORD_RECOVERY") setMode("reset");
      if (event === "SIGNED_OUT") {
        if (window.BMap) window.location.reload();
        setMode("login");
        setFeedback("");
        setPassword("");
      }
      setUserId(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, [auth]);

  function switchMode(next: typeof mode) {
    setVisible(false);
    setMode(next);
    setPassword("");
    setError("");
    setFeedback("");
  }

  async function submit() {
    setVisible(false);
    setBusy(true);
    setError("");
    setFeedback("");
    const redirect = new URL(import.meta.env.BASE_URL, window.location.origin).href;
    try {
      if (mode === "signup") {
        const { data, error } = await auth.signUp({
          email: email.trim(), password, options: { emailRedirectTo: redirect }
        });
        if (error) throw error;
        if (!data.session) {
          switchMode("login");
          setFeedback("请在邮箱中打开确认链接，完成验证后登录。");
        }
      } else if (mode === "forgot") {
        const { error } = await auth.resetPasswordForEmail(email.trim(), { redirectTo: redirect });
        if (error) throw error;
        switchMode("login");
        setFeedback("如果邮箱已注册，请查收重置密码邮件。");
      } else if (mode === "reset") {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        switchMode("login");
      } else {
        const { error } = await auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (caught) {
      const code = caught && typeof caught === "object" && "code" in caught ? caught.code : "";
      setError(code === "invalid_credentials" ? "邮箱或密码有误。" :
        code === "email_not_confirmed" ? "请先打开邮箱中的确认链接。" :
        code === "over_email_send_rate_limit" ? "邮件发送频繁，请稍后再试。" :
        caught instanceof Error ? caught.message : "暂时无法连接账号服务，请重试。");
    } finally {
      setBusy(false);
    }
  }

  if (userId === undefined) {
    return (
      <main className="app-shell">
        <section className="phone-frame">
          <div className="phone-content">
            <section className="space-loading" aria-busy="true">
              <p role="status">正在恢复登录…</p>
              <div aria-hidden="true" />
              <div aria-hidden="true" />
            </section>
          </div>
        </section>
      </main>
    );
  }
  if (userId && mode !== "reset") return <App key={userId} emailUserId={userId} />;
  const title = { login: "登录", signup: "注册并验证邮箱", forgot: "发送重置邮件", reset: "设置新密码" }[mode];
  return (
    <main className="app-shell">
      <section className="phone-frame">
        <div className="phone-content">
          <form className="v2-space-panel email-login" onSubmit={(event) => {
            event.preventDefault();
            if (!busy) void submit();
          }}>
            <header className="welcome-landscape">
              <Hills />
              <h1>与尔</h1>
              <p>两个人的生活，慢慢记下来。</p>
            </header>
            {mode !== "reset" && <label>邮箱
              <input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
            </label>}
            {mode !== "forgot" && <div className="password-field">
              <label htmlFor="account-password">密码</label>
              <div>
              <input id="account-password" type={visible ? "text" : "password"} required minLength={mode === "login" ? 1 : 8}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder={mode === "login" ? "" : "至少 8 位"}
                value={password} onChange={event => setPassword(event.target.value)} />
              <button type="button" aria-label={visible ? "隐藏密码" : "显示密码"}
                onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
              </div>
            </div>}
            {feedback && <p role="status">{feedback}</p>}
            {error && <p className="v2-error" role="alert">{error}</p>}
            <button type="submit" disabled={busy} className="primary-button">{busy ? "请稍候…" : title}</button>
            {mode !== "reset" && <div className="v2-actions">
              <button type="button" disabled={busy} className="ghost-button" onClick={() => switchMode(mode === "login" ? "signup" : "login")}>
                {mode === "login" ? "注册新账号" : "返回登录"}
              </button>
              {mode === "login" && <button type="button" disabled={busy} className="ghost-button" onClick={() => switchMode("forgot")}>忘记密码</button>}
            </div>}
          </form>
        </div>
      </section>
    </main>
  );
}
