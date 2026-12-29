import { Hills } from "../../ui/Hills";
import { localDateKey } from "../../services/calendar";
import type { FeedItem } from "./RecordFeed";

export function JournalCover({ items, onOpen }: { items: FeedItem[]; onOpen: (key: string) => void }) {
  const now = new Date();
  const today = localDateKey(now);
  const memory = items.find(item => {
    const day = localDateKey(new Date(item.createdAt));
    return day < today && day.slice(4) === today.slice(4);
  });
  const years = memory ? now.getFullYear() - new Date(memory.createdAt).getFullYear() : 0;
  const label = years === 1 ? "去年的今天" : years + " 年前的今天";
  const first = items.at(-1);
  const start = first && localDateKey(new Date(first.createdAt));
  const days = start && start <= today ? 1 + Math.round((Date.parse(today) - Date.parse(start)) / 86400000) : 0;
  const date = now.toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "long" });
  return (
    <div className="diary-cover">
      <Hills />
      {memory ? (
        <button type="button" onClick={() => onOpen(memory.recordKey)}>
          <small>{label}　›</small>
          <strong>{memory.content}</strong>
        </button>
      ) : (
        <div>
          <small>{date}</small>
          <strong>{days ? `一起记录的第 ${days} 天` : "今天，想和 TA 分享什么？"}</strong>
        </div>
      )}
    </div>
  );
}
