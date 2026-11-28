import { recorderArt, syncRecorder } from "./recorder.js";
import { icon } from "../../common.js";
// RMS envelope sampled from the 17-second lighthouse recording.
const peaks = [20, 12, 30, 24, 9, 3, 22, 27, 22, 21, 19, 18, 22, 17, 18, 19, 18, 4, 3, 3, 20, 27, 27, 16, 3, 3, 3, 25, 15, 19, 23, 21, 14, 3, 3, 3, 21, 24, 20, 22, 24, 21, 24, 18, 3, 19, 21, 17, 22, 13, 24, 26, 29, 26, 20, 5, 3, 3];
export function sampleStrip() {
    const bars = peaks.map((height, i) => `<rect x="${i * 4}" y="${(34 - height) / 2}" width="2.5" height="${height}" rx="1.25"/>`).join("");
    return `<section class="aircheck" aria-label="Listen to a sample"><button class="sample-surface" type="button" aria-label="Play the lighthouse sample">${recorderArt("sample-deck")}<span class="sample-play">${icon("play")}</span>
  <span class="sample-info"><small>Voice sample · Fiction</small><strong>A voice from the lighthouse</strong></span>
  <svg class="sample-wave" aria-hidden="true" viewBox="0 0 232 34" preserveAspectRatio="none">${bars}</svg><span class="sample-time" aria-hidden="true">0:17</span></button>
  <audio preload="none" src="/samples/voice-en-warm.wav"></audio><span class="sr sample-status" role="status"></span></section>`;
}
export function bindSample(root) {
    const strip = root.querySelector(".aircheck");
    if (!strip)
        return;
    const audio = strip.querySelector("audio"), button = strip.querySelector("button");
    const status = strip.querySelector(".sample-status"), time = strip.querySelector(".sample-time");
    syncRecorder(audio, button);
    const bars = strip.querySelectorAll(".sample-wave rect");
    const update = () => {
        const playing = !audio.paused && !audio.ended;
        button.querySelector(".sample-play").innerHTML = icon(playing ? "pause" : "play");
        button.setAttribute("aria-label", (playing ? "Pause" : "Play") + " the lighthouse sample");
        strip.dataset.playing = String(playing);
    };
    const progress = () => {
        const duration = Number.isFinite(audio.duration) ? audio.duration : 17;
        const remaining = audio.ended ? 17 : Math.max(0, Math.round(duration - audio.currentTime));
        time.textContent = "0:" + String(remaining).padStart(2, "0");
        bars.forEach((bar, i) => bar.classList.toggle("heard", !audio.ended && i / bars.length < audio.currentTime / duration));
    };
    for (const event of ["play", "pause", "ended"])
        audio.addEventListener(event, update);
    for (const event of ["timeupdate", "ended", "loadedmetadata"])
        audio.addEventListener(event, progress);
    button.onclick = async () => {
        if (!audio.paused) {
            audio.pause();
            return;
        }
        try {
            status.textContent = "";
            button.removeAttribute("title");
            await audio.play();
        }
        catch {
            status.textContent = "The sample could not play. Tap to try again.";
            button.title = status.textContent;
        }
    };
}
