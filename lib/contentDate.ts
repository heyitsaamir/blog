import { execFileSync } from "child_process";
import fs from "fs";

/**
 * The date for a content file. A note's `date` property wins; without one, use
 * the date the file was first committed. Enveloppe commits each note when it's
 * published, so that's the publish date and it never changes afterwards. The
 * file's modified time is the last resort (e.g. a file not committed yet).
 */
export function contentDate(value: unknown, filePath: string): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" && value.trim() && !Number.isNaN(Date.parse(value))) {
    return value.trim();
  }
  try {
    const out = execFileSync(
      "git",
      ["log", "--diff-filter=A", "--follow", "--format=%aI", "--", filePath],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
    ).trim();
    // Newest first; the last line is the first time the file was added.
    const first = out.split("\n").filter(Boolean).pop();
    if (first) return first;
  } catch {
    // Not a git checkout; fall through.
  }
  return fs.statSync(filePath).mtime.toISOString();
}
