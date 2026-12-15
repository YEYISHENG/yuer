import { useState } from "react";
import type { CandidateMemory } from "../domain";
import { createV2Draft, createV2MemoryCard, deleteV2Draft, updateV2Draft, type V2Draft } from "./partnerSpaceClient";

export function useSpaceComposer(spaceId?: string, token?: string) {
  const [draft, setDraft] = useState<V2Draft>();
  const [busy, setBusy] = useState(false);
  const session = spaceId && token ? { spaceId, token } : undefined;

  async function save(content: string) {
    if (!session) throw new Error("请先进入双人空间。");
    if (draft?.content === content) return draft;
    const saved = draft
      ? await updateV2Draft(session.spaceId, draft.id, content, session.token)
      : await createV2Draft(session.spaceId, content, [], session.token);
    setDraft(saved);
    return saved;
  }

  async function discard() {
    if (session && draft) await deleteV2Draft(session.spaceId, draft.id, session.token);
    setDraft(undefined);
  }

  async function saveCandidate(source: V2Draft, candidate: CandidateMemory) {
    if (!session) throw new Error("请先进入双人空间。");
    const { title, content, tags, sheetId } = candidate;
    return createV2MemoryCard(session.spaceId, {
      visibility: "private", title, content, tags, sheetId, sourceDraftId: source.id
    }, session.token);
  }

  async function run(action: () => Promise<void>, onError: (message: string) => void) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      onError(error instanceof Error ? error.message : "保存失败，请重试。");
    } finally {
      setBusy(false);
    }
  }

  return { draft, busy, save, discard, saveCandidate, run, reset: () => setDraft(undefined) };
}
