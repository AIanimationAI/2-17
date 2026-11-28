import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { directory } from "./db.ts";
export function editorPassword() {
  if (process.env.NIGHT_READER_PASSWORD)
    return process.env.NIGHT_READER_PASSWORD;
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = resolve(directory, "editor-password.txt");
  try {
    writeFileSync(file, randomBytes(18).toString("base64url") + "\n", {
      flag: "wx",
      mode: 0o600,
    });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  return readFileSync(file, "utf8").trim();
}
