import { useEffect, useRef, useState } from "react";
import type { RecordComment } from "../../domain";

export function useCommentWindow(comments: RecordComment[], unread: string[], onRead: (ids: string[]) => void) {
  const list = useRef<HTMLDivElement>(null);
  const [first] = useState(unread[0]);
  const [start, setStart] = useState(() => Math.max(0, first ? comments.findIndex(c => c.id === first) : comments.length - 20));
  const [end, setEnd] = useState(start + 20);
  const previousSize = useRef(comments.length);
  useEffect(() => {
    const previous = previousSize.current;
    previousSize.current = comments.length;
    if (comments.length > previous && end >= previous) setEnd(Math.max(end, comments.length));
  }, [comments.length, end]);
  const visible = comments.slice(start, end);
  useEffect(() => {
    if (first) list.current?.querySelector(".unread-divider")?.scrollIntoView({ block: "center" });
  }, [first]);
  useEffect(() => {
    if (!list.current || !unread.length) return;
    const seen = new Set<string>();
    const check = () => { if (!document.hidden && seen.size) onRead([...seen]); };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).dataset.unread!;
        if (entry.isIntersecting && entry.intersectionRect.height > 0) seen.add(id);
        else seen.delete(id);
      }
      check();
    }, { rootMargin: "0px 0px -90px" });
    list.current.querySelectorAll("[data-unread]").forEach(node => observer.observe(node));
    document.addEventListener("visibilitychange", check);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", check); };
  }, [start, end, unread, onRead]);
  return { list, first, visible, start, end, earlier: () => setStart(Math.max(0, start - 20)), later: () => setEnd(end + 20) };
}
