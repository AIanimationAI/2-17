import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, rename, open, readFile, unlink } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

if (process.platform !== "win32" || process.arch !== "x64") {
  throw new Error(
    "Bundled setup targets Windows x64. For other systems see NIGHT_LLAMA_CLI in README.",
  );
}
const directory = fileURLToPath(new URL("../.night-model/", import.meta.url));
await mkdir(directory, { recursive: true });
async function hash(file) {
  const digest = createHash("sha256");
  for await (const chunk of createReadStream(file)) digest.update(chunk);
  return digest.digest("hex");
}
async function download(name, url, expected, bytes = 0) {
  const target = join(directory, name);
  if ((await hash(target).catch(() => "")) === expected) return;
  console.log("Downloading " + name);
  const curl = [
    "--fail",
    "--silent",
    "--show-error",
    "--location",
    "--retry",
    "2",
    "--connect-timeout",
    "15",
    "--max-time",
    "120",
  ];
  if (bytes) {
    const file = await open(target + ".partial", "w");
    const part = target + ".chunk";
    try {
      for (let start = 0; start < bytes; start += 16 * 1024 * 1024) {
        const end = Math.min(start + 16 * 1024 * 1024, bytes) - 1;
        execFileSync(
          "curl.exe",
          [
            ...curl,
            "--range",
            start + "-" + end,
            "--output",
            part,
            url + "&part=" + start,
          ],
          { stdio: "inherit", windowsHide: true },
        );
        const data = await readFile(part);
        if (data.length !== end - start + 1)
          throw new Error("Incomplete model part at " + start);
        await file.writeFile(data);
      }
    } finally {
      await file.close();
      await unlink(part).catch(() => {});
    }
  } else {
    execFileSync("curl.exe", [...curl, "--output", target + ".partial", url], {
      stdio: "inherit",
      windowsHide: true,
    });
  }
  if ((await hash(target + ".partial")) !== expected)
    throw new Error("SHA256 mismatch for " + name);
  await rename(target + ".partial", target);
}
await download(
  "runtime.zip",
  "https://github.com/ggml-org/llama.cpp/releases/download/b6240/llama-b6240-bin-win-cpu-x64.zip",
  "f32fde9cf176c203331a4e88eba90ae845268716f44f5e4c2d682e82fd13fcef",
);
const engine = join(directory, "runtime");
await mkdir(engine, { recursive: true });
execFileSync("tar.exe", ["-xf", join(directory, "runtime.zip"), "-C", engine], {
  windowsHide: true,
});
await download(
  "night.gguf",
  "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf?download=true",
  "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e",
  1117320736,
);
console.log("Local model ready.");
