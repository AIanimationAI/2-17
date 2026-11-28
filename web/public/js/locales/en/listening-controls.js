import { icon } from "../../common.js";
export const timecode = (seconds) => {
    const total = Math.max(0, Math.floor(seconds));
    return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
};
export const transportMarkup = `<div class="tape-transport" hidden>
  <div class="tape-buttons"><button type="button" id="toggle-tape" aria-label="Play recording">${icon("play")}</button>
  <button type="button" id="rewind-tape" aria-label="Rewind 15 seconds">${icon("return")}<span>15s</span></button></div>
  <div class="tape-scrub"><input type="range" id="play-position" min="0" max="1" step="1" value="0" aria-label="Playback position">
  <div class="tape-times"><span id="tape-elapsed">0:00</span><span id="tape-duration"></span></div></div>
</div>`;
export function bindTransport(player, audio, status) {
    const transport = player.querySelector(".tape-transport");
    const play = player.querySelector("#toggle-tape");
    const rewind = player.querySelector("#rewind-tape");
    const position = player.querySelector("#play-position");
    const elapsed = player.querySelector("#tape-elapsed");
    const duration = player.querySelector("#tape-duration");
    function syncPosition() {
        if (!Number.isFinite(audio.duration) || !audio.duration)
            return;
        transport.hidden = false;
        audio.controls = false;
        position.max = String(audio.duration);
        position.value = String(Math.floor(audio.currentTime));
        elapsed.textContent = timecode(audio.currentTime);
        duration.textContent = timecode(audio.duration);
        position.setAttribute("aria-valuetext", elapsed.textContent + " of " + duration.textContent);
        position.style.setProperty("--played", (100 * audio.currentTime / audio.duration) + "%");
        rewind.disabled = audio.currentTime < 1;
    }
    function syncButton() {
        const playing = !audio.paused && !audio.ended;
        play.innerHTML = icon(playing ? "pause" : "play");
        play.setAttribute("aria-label", playing ? "Pause recording" : "Play recording");
    }
    play.onclick = async () => {
        if (!audio.paused)
            audio.pause();
        else
            try {
                await audio.play();
            }
            catch {
                status.textContent = "Playback could not start. Tap play to try again.";
            }
    };
    rewind.onclick = () => { audio.currentTime = Math.max(0, audio.currentTime - 15); syncPosition(); };
    position.oninput = () => { audio.currentTime = Number(position.value); syncPosition(); };
    for (const name of ["loadedmetadata", "durationchange", "timeupdate", "seeked"])
        audio.addEventListener(name, syncPosition);
    for (const name of ["play", "pause", "ended"])
        audio.addEventListener(name, syncButton);
}
export const timerMarkup = `<fieldset class="sleep-presets"><legend>Sleep timer</legend>
  <div>${[0, 5, 15, 30].map(n => `<label><input type="radio" name="sleep-minutes" value="${n}" ${n === 0 ? "checked" : ""}><span>${n ? n + " min" : "Off"}</span></label>`).join("")}</div>
  <span class="sleep-remaining" aria-hidden="true"></span>
</fieldset>`;
export function bindTimer(player, onFinish) {
    const choices = player.querySelectorAll('[name="sleep-minutes"]');
    const remaining = player.querySelector(".sleep-remaining");
    let deadline = 0, interval = 0;
    function reset() {
        clearInterval(interval);
        deadline = 0;
        choices[0].checked = true;
        remaining.textContent = "";
    }
    function tick() {
        if (!deadline)
            return;
        const seconds = Math.ceil((deadline - Date.now()) / 1000);
        if (seconds <= 0) {
            reset();
            onFinish();
        }
        else
            remaining.textContent = timecode(seconds) + " left";
    }
    for (const choice of choices)
        choice.onchange = () => {
            const minutes = Number(choice.value);
            reset();
            if (minutes) {
                choice.checked = true;
                deadline = Date.now() + minutes * 60000;
                tick();
                interval = window.setInterval(tick, 1000);
            }
        };
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("pageshow", tick);
    window.addEventListener("pagehide", event => {
        reset();
        if (!event.persisted) {
            document.removeEventListener("visibilitychange", tick);
            window.removeEventListener("pageshow", tick);
        }
    });
    return { reset, tick };
}
