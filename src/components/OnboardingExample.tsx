import { Archive, ClipboardList, MapPin, Star } from "lucide-react";

export function OnboardingExample({ kind }: { kind: "record" | "proposal" | "memory" | "place" | "visit" }) {
  if (kind === "proposal") {
    return (
      <section className="example-proposals" aria-label="提案示例">
        <span className="example-label">示例</span>
        <div className="example-proposal-list">
          {[
            ["主线", "夏末海边", "挑个周末一起去海边住一晚。"],
            ["支线", "雨天火锅", "下雨时约一顿热乎的火锅。"],
            ["DLC", "胶片相机", "哪天有空一起拍一卷日常。"]
          ].map(([type, title, note]) => (
            <article key={type} className="onboarding-example">
              <small>{type}</small><strong>{title}</strong><p>{note}</p>
            </article>
          ))}
        </div>
      </section>
    );
  }
  return (
    <article className="onboarding-example" aria-label={{
      record: "共享记录示例", memory: "记忆卡片示例", place: "足迹地点示例", visit: "到访记录示例"
    }[kind]}>
      <span className="example-label">示例</span>
      {kind === "record" ? (
        <><strong><Archive size={15} />周末在靠窗咖啡店坐了一会儿</strong><p>外面下着雨，我们喝完咖啡又聊了很久。</p></>
      ) : kind === "memory" ? (
        <><strong><ClipboardList size={15} />喜欢安静的靠窗座位</strong><p>下次约咖啡时，可以先找有窗边座位的小店。</p><small>偏好 · 约会</small></>
      ) : (
        <><strong><MapPin size={15} />靠窗咖啡店片区</strong>
          {kind === "visit" ? <><small><Star size={13} />4.5 分 · 咖啡厅</small><p>窗边很安静，适合一起坐一会儿。</p></>
            : <small>共同点亮 · 咖啡厅</small>}
        </>
      )}
    </article>
  );
}
