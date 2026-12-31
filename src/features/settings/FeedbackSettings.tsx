import { useState } from "react";
import { AppModal } from "../../components/AppModal";
import { feedback, preferences, savePreferences, scenes, type Scene, type Effect } from "../../ui/feedback";
import "../../ui/interaction.css";

const samples: [Effect, string, Scene][] = [
  ["tick", "刻度", "control"],
  ["selection", "选择", "control"],
  ["snap", "契合", "navigation"],
  ["confirm", "确认", "action"],
  ["success", "成功", "task"],
  ["achievement", "成就", "task"],
  ["warning", "警示", "danger"],
  ["sand", "流沙", "task"]
];
export function FeedbackSettings({ close }: { close: () => void }) {
  const [prefs, set] = useState(preferences);
  const [note, show] = useState("");
  function update(next: typeof prefs) {
    savePreferences(next);
    set(next);
    show("");
    if (next.enabled && next.motion === prefs.motion) feedback("selection", "control");
  }
  function toggle(key: Scene | "enabled" | "motion", label: string) {
    return (
      <button
        type="button"
        role="switch"
        key={key}
        aria-checked={prefs[key]}
        disabled={!prefs.enabled && key !== "enabled" && key !== "motion"}
        onClick={() => update({ ...prefs, [key]: !prefs[key] })}
      >
        {label}
        <i />
      </button>
    );
  }
  return (
    <AppModal title="触感反馈" eyebrow="仅保存在本机" label="触感反馈" onClose={close}>
      <div className="feedback-panel">
        {toggle("enabled", "开启触感反馈")}
        <div className="wheel-actions">
          {[0.7, 1, 1.5].map((strength, i) => (
            <button
              key={strength}
              className="secondary-button"
              aria-pressed={strength === prefs.strength}
              disabled={!prefs.enabled}
              onClick={() => update({ ...prefs, strength })}
            >
              {["轻柔", "标准", "明显"][i]}
            </button>
          ))}
        </div>
        <small>反馈场景</small>
        {Object.entries(scenes).map(([k, v]) => toggle(k as Scene, v))}
        <small>轻点体验 · 网页通过时长和节奏模拟强度</small>
        <div className="feedback-samples">
          {samples.map(([effect, label, scene]) => (
            <button
              className="ghost-button"
              key={effect}
              disabled={!prefs.enabled || !prefs[scene]}
              onClick={() =>
                show(
                  feedback(effect, scene)
                    ? "已请求" + label + "反馈，实际效果取决于系统模式。"
                    : "浏览器未接受振动请求。"
                )
              }
            >
              {label}
            </button>
          ))}
        </div>
        <small role="status">{note || "部分手机需要开启振动模式，浏览器无法绕过系统限制。"}</small>
        {toggle("motion", "复杂动效")}
        <small>控制流沙和主题融景，系统减少动态效果时自动简化。</small>
      </div>
    </AppModal>
  );
}
