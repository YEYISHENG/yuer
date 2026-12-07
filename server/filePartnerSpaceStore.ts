import { dirname } from "node:path";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { InMemoryPartnerSpaceStore, type V2StoreSnapshot } from "./partnerSpace.js";

type PersistedPartnerSpaceStore = {
  version: 1;
  savedAt: string;
  snapshot: V2StoreSnapshot;
};

export class FileBackedPartnerSpaceStore extends InMemoryPartnerSpaceStore {
  private isLoading = false;

  constructor(private readonly filePath: string) {
    super();
    this.loadFromDisk();
  }

  protected override afterMutation(): void {
    if (this.isLoading) return;
    this.saveToDisk();
  }

  getFilePath(): string {
    return this.filePath;
  }

  private loadFromDisk(): void {
    if (!existsSync(this.filePath)) return;

    this.isLoading = true;
    try {
      const raw = readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as PersistedPartnerSpaceStore;
      if (parsed.version !== 1) {
        throw new Error(`Unsupported V2 store version: ${parsed.version}`);
      }
      this.importSnapshot(parsed.snapshot);
    } finally {
      this.isLoading = false;
    }
  }

  private saveToDisk(): void {
    mkdirSync(dirname(this.filePath), { recursive: true });
    const payload: PersistedPartnerSpaceStore = {
      version: 1,
      savedAt: new Date().toISOString(),
      snapshot: this.exportSnapshot()
    };
    const tempPath = `${this.filePath}.tmp`;
    writeFileSync(tempPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    renameSync(tempPath, this.filePath);
  }
}
