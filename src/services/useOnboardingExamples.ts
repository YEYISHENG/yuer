import { useEffect, useState } from "react";

const storageKey = "shared-memory-space:onboarding";
const sections = ["records", "proposals", "memories", "footprints"] as const;
type Section = (typeof sections)[number];
type Progress = Record<string, Section[]>;

export function useOnboardingExamples(
  scope: string, ready: boolean, { records, proposals, memories, footprints }: Record<Section, boolean>
): Record<Section, boolean> {
  const [progress, setProgress] = useState<Progress>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      return Object.fromEntries(Object.entries(parsed).flatMap(([key, value]) =>
        Array.isArray(value) ? [[key, sections.filter((section) => value.includes(section))]] : []
      ));
    } catch {
      return {};
    }
  });
  useEffect(() => {
    if (!ready) return;
    const hasContent = { records, proposals, memories, footprints };
    setProgress((current) => {
      const previous = current[scope] ?? [];
      const added = sections.filter((section) => hasContent[section] && !previous.includes(section));
      return added.length ? { ...current, [scope]: [...previous, ...added] } : current;
    });
  }, [scope, ready, records, proposals, memories, footprints]);

  useEffect(() => localStorage.setItem(storageKey, JSON.stringify(progress)), [progress]);
  const completed = progress[scope] ?? [];
  return {
    records: ready && !records && !completed.includes("records"),
    proposals: ready && !proposals && !completed.includes("proposals"),
    memories: ready && !memories && !completed.includes("memories"),
    footprints: ready && !footprints && !completed.includes("footprints")
  };
}
