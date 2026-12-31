import type { MemoryJournal, MemoryReview } from "../../../shared/memoryJournal";
import type { V2MemoryVisibility, V2SheetId } from "../../services/partnerSpaceClient";

export type JournalWrite = {
  title: string;
  content: string;
  visibility: V2MemoryVisibility;
  sheetId?: V2SheetId;
  journal: MemoryJournal;
  review?: MemoryReview | null;
  mediaAssetIds: string[];
  files?: File[];
};
