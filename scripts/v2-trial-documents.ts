import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const directory = "data/v2-trial";

export const trialDocumentPaths = {
  packet: join(directory, "v2-trial-packet.md"),
  checkin: join(directory, "v2-trial-checkin.md"),
  retro: join(directory, "v2-trial-retro.md")
} as const;

export async function writeTrialDocument(document: keyof typeof trialDocumentPaths, content: string): Promise<string> {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const path = trialDocumentPaths[document];
  await writeFile(path, content, { encoding: "utf8", mode: 0o600 });
  return path;
}
