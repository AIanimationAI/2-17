import { execFile, spawn } from "node:child_process";
import { constants } from "node:fs";
import { access, writeFile, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { check, Problem, type Row } from "./db.ts";

const run = promisify(execFile);
function languageOf(value: unknown): "en" | "ru" {
  check(
    value === undefined || value === "en" || value === "ru",
    "Unsupported episode language.",
  );
  return value === "ru" ? "ru" : "en";
}

const directory = fileURLToPath(new URL("../.night-model/", import.meta.url));
const model = process.env.NIGHT_MODEL_FILE || resolve(directory, "night.gguf");
const engine =
  process.env.NIGHT_LLAMA_CLI || resolve(directory, "runtime", "llama-cli.exe");
export async function abilities() {
  const ready = await Promise.all([
    access(model, constants.R_OK),
    access(engine, constants.X_OK),
  ]).then(
    () => true,
    () => false,
  );
  return { model: ready, voice: process.platform === "win32" };
}

let writing = false;
export async function generateNight(data: Row, signal: AbortSignal) {
  const lang = languageOf(data.language);
  const genre =
    data.mode === "horror"
      ? "horror"
      : data.mode === "storycast"
        ? "storycast"
        : "";
  check(
    genre &&
      ["quiet", "eerie"].includes(data.tone) &&
      ["short", "long"].includes(data.length),
    "Choose a story format.",
  );
  check(
    typeof data.idea === "string" &&
      data.idea.trim() &&
      data.idea.length <= (genre === "horror" ? 650 : 6500),
    "Enter a shorter story idea or text.",
  );
  check(
    (await abilities()).model,
    "The local writing model is not installed. The guided story and source episodes work offline.",
    503,
  );
  check(
    !writing,
    "Another story is being written. Please try again shortly.",
    429,
  );
  writing = true;
  const cwd = dirname(model),
    file = ".prompt-" + randomUUID() + ".txt";
  try {
    const idea = data.idea.trim().replace(/<\|[^|>]{1,40}\|>/g, " ");
    const words = data.length === "long" ? "550 to 650" : "230 to 290";
    let instruction =
      genre === "horror"
        ? "Write an original, complete bedtime ghost story for one adult listener. Use the listener's premise. Use specific sensory detail, an ordinary task interrupted by one uncanny event, a decision and a memorable ending. No graphic violence. Do not introduce yourself or address the user."
        : "Adapt the supplied fiction into a one-host nighttime podcast. Open with a hook, tell it in natural spoken language and close on the story's central image. Keep its established events and ending. Do not add real-world allegations, outside facts, credits, stage directions, music cues or a second host.";
    if(genre==="storycast")
      instruction += data.style==="evidence"?" Shape the fictional telling as a private field notebook told to a friend. Keep the original facts of the story."
        :data.style==="documentary"?" Tell it chronologically. Alternate concrete observations and short spoken transitions."
        :" Speak to one person, as if you finally have time to tell them what happened. Use contractions, changes of pace and the occasional question you actually answer.";
    else instruction+=" Tell it aloud as if to one trusted listener. Give the narrator a particular voice, use short lines at moments of discovery, and let characters react to one another. Keep the delivery intimate.";
    const content = `<|im_start|>system\n${instruction} Write ${words} English words in paragraphs. ${data.tone === "quiet" ? "Use a hushed, gentle, reflective tone." : "Build an unsettling sense of suspense."} Start with a short title on its own line, then a blank line and the complete narration. No markdown.<|im_end|>\n<|im_start|>user\n${idea}<|im_end|>\n<|im_start|>assistant\n`;
    const russianPrompt = `<|im_start|>system\nТы русскоязычный автор коротких аудиоисторий для взрослых перед сном. Пиши целиком по-русски, естественным литературным языком. ${genre === "horror" ? "Сочини законченную мистическую историю по замыслу слушателя: одна странность, одно решение и ясная развязка. Без жестоких подробностей." : "Адаптируй присланную историю в камерный подкаст одного ведущего. Сохрани её события и развязку, даже если оригинал на другом языке. Без новых фактов."} ${data.tone === "quiet" ? "Спокойное, слегка тревожное настроение." : "Постепенно наращивай напряжение."} Объём от ${data.length === "long" ? "450 до 600" : "180 до 250"} слов. Используй короткие предложения. Первая строка — только короткое название, дальше текст абзацами. Без предисловия и разметки.<|im_end|>\n<|im_start|>user\n${idea}<|im_end|>\n<|im_start|>assistant\n`;
    await writeFile(
      resolve(cwd, file),
      lang === "ru" ? russianPrompt : content,
      {
        encoding: "utf8",
        mode: 0o600,
        flag: "wx",
      },
    );
    const { stdout } = await run(
      engine,
      [
        "-m",
        relative(cwd, model),
        "-f",
        file,
        "--no-conversation",
        "--no-display-prompt",
        "--simple-io",
        "--no-warmup",
        "-c",
        "4096",
        "-t",
        "6",
        "-n",
        data.length === "long"
          ? lang === "ru"
            ? "1750"
            : "1050"
          : lang === "ru"
            ? "850"
            : "560",
        ...(lang === "ru"
          ? [
              "--grammar",
              String.raw`root ::= [\u0400-\u04FF\x20-\x40\n\r\u00AB\u00BB\u2010-\u2026]+`,
            ]
          : []),
        "--temp",
        lang === "ru" ? "0.58" : "0.77",
        "--repeat-penalty",
        "1.12",
      ],
      {
        cwd,
        encoding: "utf8",
        timeout: 210000,
        maxBuffer: 512000,
        windowsHide: true,
        signal,
      },
    );
    const clean = stdout
      .replace(/\x1b\[[0-9;]*m/g, "")
      .split(/<\|im_end\|>|\[end of text\]/)[0]
      .trim();
    check(
      clean.length > 90,
      "The local model returned too little text. Try a different idea.",
      503,
    );
    const letters = clean.match(/\p{L}/gu)?.length || 1;
    const cyrillic = (clean.match(/[а-яё]/gi) || []).length;
    check(
      lang === "ru"
        ? cyrillic / letters > 0.72
        : (clean.match(/[a-z]/gi) || []).length / letters > 0.78,
      "The local writer mixed languages. Please retry.",
      503,
    );
    const lines = clean.split(/\r?\n/);
    const first = lines[0]
      .replace(/^(?:(?:title|название):\s*|#+\s*)/i, "")
      .replace(/[*"]+/g, "")
      .trim();
    const hasTitle =
      lines.length > 1 &&
      first.length > 0 &&
      first.length <= 85 &&
      first.split(/\s+/).length <= 13;
    const narration = hasTitle ? lines.slice(1).join("\n").trim() : clean;
    return { title: hasTitle ? first : undefined, text: narration || clean };
  } catch (error) {
    if (error instanceof Problem) throw error;
    throw new Problem(
      503,
      "Local writing stopped before the story was ready. Try again or choose the guided version.",
    );
  } finally {
    writing = false;
    await unlink(resolve(cwd, file)).catch(() => {});
  }
}
const speechProgram = `
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$data=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd())) | ConvertFrom-Json
$synth=New-Object System.Speech.Synthesis.SpeechSynthesizer
$stream=New-Object IO.MemoryStream
try {
  $voices=@($synth.GetInstalledVoices() | Where-Object {$_.Enabled -and $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq $data.language})
  if(-not $voices.Count){throw 'Voice unavailable for this language'}
  $selected=$voices | Where-Object {$_.VoiceInfo.Gender.ToString() -eq $data.gender} | Select-Object -First 1
  if(-not $selected){$selected=$voices[0]}
  $synth.SelectVoice($selected.VoiceInfo.Name)
  $synth.Rate=[int]$data.rate
  $synth.SetOutputToWaveStream($stream)
  if ($data.turns) {
    foreach($turn in $data.turns) {
      $gender=if($turn.role -eq 'host'){$data.gender}elseif($data.gender -eq 'Male'){'Female'}else{'Male'}
      $v=$voices | Where-Object {$_.VoiceInfo.Gender.ToString() -eq $gender} | Select-Object -First 1
      if(!$v){$v=$selected}
      $synth.SelectVoice($v.VoiceInfo.Name)
      $synth.Rate=if($turn.role -eq 'host'){[int]$data.rate + 1}else{[int]$data.rate}
      $synth.Speak([string]$turn.text)
    }
  }else{$synth.Speak([string]$data.text)}
  $synth.SetOutputToNull()
  $bytes=$stream.ToArray()
  $out=[Console]::OpenStandardOutput()
  $out.Write($bytes,0,$bytes.Length)
  $out.Flush()
} finally {$synth.Dispose(); $stream.Dispose()}
`;
let voicing = false;
export async function speakNight(
  data: Row,
  signal: AbortSignal,
): Promise<Buffer> {
  check(
    typeof data.text === "string" &&
      data.text.trim().length > 0 &&
      data.text.length <= 16000,
    "Text must contain 1 to 16,000 characters.",
  );
  const language = languageOf(data.language);
  check(data.voice === "warm" || data.voice === "low", "Choose a voice.");
  check(
    process.platform === "win32",
    "File narration is unavailable on this server.",
    503,
  );
  check(
    !voicing,
    "Another recording is being prepared. Try again shortly.",
    429,
  );
  voicing = true;
  try {
    return await new Promise<Buffer>((ok, fail) => {
      const exe = resolve(
        process.env.SystemRoot || "C:/Windows",
        "System32/WindowsPowerShell/v1.0/powershell.exe",
      );
      const child = spawn(
        exe,
        [
          "-NoLogo",
          "-NoProfile",
          "-NonInteractive",
          "-EncodedCommand",
          Buffer.from(speechProgram, "utf16le").toString("base64"),
        ],
        {
          stdio: ["pipe", "pipe", "ignore"],
          windowsHide: true,
          timeout: 90000,
          signal,
        },
      );
      const chunks: Buffer[] = [];
      let size = 0;
      child.stdout.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > 80 * 1024 * 1024) child.kill();
        else chunks.push(chunk);
      });
      child.on("error", fail);
      child.stdin.on("error", () => {});
      child.on("close", (code) => {
        const wav = Buffer.concat(chunks);
        if (
          code === 0 &&
          wav.length > 44 &&
          wav.toString("ascii", 0, 4) === "RIFF" &&
          wav.toString("ascii", 8, 12) === "WAVE"
        )
          ok(wav);
        else fail(new Error("Wave output unavailable"));
      });
      const payload = {
        text: data.text,
        language,
        turns: Array.isArray(data.turns) && data.turns.length<=100 && data.turns.every((t:Row)=>t && typeof t.text==="string") && data.turns.map((t:Row)=>t.text).join("\n\n")===data.text ? data.turns : undefined,
        rate: data.style === "night" ? -2 : data.style === "documentary" ? 0 : -1,
        gender: data.voice === "low" ? "Male" : "Female",
      };
      child.stdin.end(
        Buffer.from(JSON.stringify(payload), "utf8").toString("base64"),
      );
    });
  } catch {
    throw new Problem(
      503,
      "The local voice could not make a recording in this language. Your transcript is saved.",
    );
  } finally {
    voicing = false;
  }
}
