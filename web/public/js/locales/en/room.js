import { boothPortrait, listenerProfile } from "../../profile-settings.js";
import { mountCord } from "./board-cord.js";
import { icon, main, title } from "../../common.js";
import { nights, recording } from "../../night-store.js";
import { recorderArt, syncRecorder } from "./recorder.js";
import { timecode } from "./listening-controls.js";
function wireBoard(board) {
    const prints = [...board.querySelectorAll(".print")];
    const pins = prints.map(print => print.querySelector(".pin"));
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const drawCord = mountCord(board, pins, schedule);
    const poses = prints.map(() => 0);
    const velocities = prints.map(() => 0);
    const swing = [-1.9, 1.7, -1.7, 1.9];
    let previousTime = 0;
    let hovered = -1;
    let focused = -1;
    let frame = 0;
    function paint(time) {
        frame = 0;
        const active = hovered >= 0 ? hovered : focused;
        const dt = Math.min((time - previousTime) / 1000 || 1 / 60, 1 / 32);
        previousTime = time;
        let moving = false;
        prints.forEach((print, i) => {
            const held = active === i && !reduce.matches;
            print.toggleAttribute("data-held", held);
            const distance = Math.abs(i - active);
            const goal = reduce.matches || active < 0 ? 0 : swing[i] * (held ? 1 : distance === 1 ? .52 : .25);
            velocities[i] += ((goal - poses[i]) * 240 - velocities[i] * 21) * dt;
            poses[i] += velocities[i] * dt;
            if (reduce.matches || (Math.abs(goal - poses[i]) < .008 && Math.abs(velocities[i]) < .08)) {
                poses[i] = goal;
                velocities[i] = 0;
            }
            else {
                moving = true;
            }
            print.style.setProperty("--move", poses[i].toFixed(3) + "deg");
        });
        drawCord(Math.min(1, Math.max(...poses.map(Math.abs)) / 1.8));
        if (moving)
            schedule();
    }
    function schedule() { if (!frame)
        frame = requestAnimationFrame(paint); }
    prints.forEach((print, index) => {
        if (!print.matches(".action-print"))
            return;
        const enter = (e) => {
            if (!e.isPrimary)
                return;
            hovered = index;
            schedule();
        };
        const leave = () => {
            if (hovered === index) {
                hovered = -1;
                schedule();
            }
        };
        print.addEventListener("pointerenter", e => { if (e.pointerType !== "touch")
            enter(e); });
        print.addEventListener("pointerdown", enter);
        print.addEventListener("pointerleave", leave);
        print.addEventListener("pointercancel", leave);
        print.addEventListener("pointerup", e => { if (e.pointerType !== "mouse")
            leave(); });
        print.addEventListener("focus", () => {
            if (print.matches(":focus-visible")) {
                focused = index;
                schedule();
            }
        });
        print.addEventListener("blur", () => { focused = -1; schedule(); });
    });
    window.addEventListener("blur", () => { focused = hovered = -1; schedule(); });
    reduce.addEventListener("change", schedule);
    new ResizeObserver(schedule).observe(board);
    schedule();
}
async function wireRadio(unit) {
    const audio = unit.querySelector("audio");
    const play = unit.querySelector("#radio-play");
    const range = unit.querySelector("#radio-position");
    const select = unit.querySelector("#tape-select");
    const name = unit.querySelector("#tape-title");
    const kind = unit.querySelector("#tape-kind");
    const status = unit.querySelector("#radio-status");
    const open = unit.querySelector("#open-tape");
    unit.querySelector(".radio-image").innerHTML = recorderArt("room-radio");
    syncRecorder(audio, unit);
    let current = "", objectUrl = "", revision = 0, touched = false, ready = false;
    let items = [];
    const sponsor = unit.querySelector("#episode-sponsor");
    void fetch("/api/night/sponsor").then(r => r.json()).then(info => {
        if (info && /^https:\/\//.test(info.url)) {
            sponsor.href = info.url;
            sponsor.textContent = "Sponsored by " + info.name;
            sponsor.hidden = !!current;
        }
    }).catch(() => { });
    const dossier = unit.querySelector("#featured-dossier");
    const tonight = main.querySelector("#play-tonight");
    tonight.addEventListener("click", async () => {
        touched = true;
        if (current || !audio.hasAttribute("src")) {
            select.value = "";
            await tune("");
        }
        try {
            await audio.play();
        }
        catch {
            status.textContent = "Tap play to start the episode.";
        }
    });
    const positionKey = () => "217.playhead." + current;
    function remember() {
        if (!current || !ready || !Number.isFinite(audio.duration))
            return;
        try {
            localStorage.setItem(positionKey(), String(audio.ended ? 0 : audio.currentTime));
        }
        catch { }
    }
    function display() {
        if (!Number.isFinite(audio.duration))
            return;
        range.max = String(audio.duration);
        range.value = String(audio.currentTime);
        const at = timecode(audio.currentTime), length = timecode(audio.duration);
        unit.querySelector("#radio-duration").textContent = length;
        unit.querySelector("#radio-elapsed").textContent = at;
        range.setAttribute("aria-valuetext", at + " of " + length);
    }
    function button() {
        const running = !audio.paused && !audio.ended;
        play.innerHTML = icon(running ? "pause" : "play");
        play.setAttribute("aria-label", (running ? "Pause " : "Play ") + name.textContent);
    }
    function loaded() {
        ready = true;
        if (current) {
            try {
                const last = Number(localStorage.getItem(positionKey()));
                if (last > 0 && last < audio.duration - 1)
                    audio.currentTime = last;
            }
            catch { }
        }
        display();
    }
    async function tune(id) {
        const turn = ++revision;
        remember();
        ready = false;
        audio.pause();
        current = id;
        dossier.hidden = !!id;
        sponsor.hidden = !!id || !sponsor.hasAttribute("href");
        if (objectUrl) {
            URL.revokeObjectURL(objectUrl);
            objectUrl = "";
        }
        const item = items.find(entry => entry.id === id);
        status.textContent = "";
        name.textContent = item?.title || "The Milwaukee investigation";
        kind.textContent = item ? "Your recording · " + item.label : "Real case · Free episode";
        open.href = item ? "/listen/" + encodeURIComponent(id) : "/studio/podcast?source=jeffrey-dahmer";
        open.textContent = item ? "Open recording" : "Episode sources";
        play.hidden = false;
        play.disabled = true;
        open.hidden = !!item;
        range.parentElement.hidden = true;
        button();
        audio.removeAttribute("src");
        audio.load();
        let blob;
        if (item) {
            try {
                blob = await recording(id);
            }
            catch { }
            if (turn !== revision)
                return;
            if (!blob) {
                play.hidden = true;
                open.hidden = false;
                return;
            }
        }
        objectUrl = blob ? URL.createObjectURL(blob) : "";
        audio.src = objectUrl || "/samples/milwaukee-investigation.wav";
        play.disabled = false;
        range.parentElement.hidden = false;
        if (!item) {
            unit.querySelector("#radio-duration").textContent = "–:––";
            unit.querySelector("#radio-elapsed").textContent = "0:00";
        }
        if (item) {
            unit.querySelector("#radio-duration").textContent = "–:––";
            unit.querySelector("#radio-elapsed").textContent = "0:00";
        }
    }
    audio.addEventListener("loadedmetadata", loaded);
    if (audio.readyState >= 1)
        loaded();
    for (const event of ["play", "pause", "ended"])
        audio.addEventListener(event, button);
    audio.addEventListener("playing", () => {
        if (current)
            try {
                localStorage.setItem("217.last-listened", current);
            }
            catch { }
    });
    audio.addEventListener("timeupdate", display);
    audio.addEventListener("pause", () => { display(); remember(); });
    audio.addEventListener("ended", remember);
    audio.addEventListener("error", () => { if (audio.hasAttribute("src"))
        status.textContent = "This recording could not load. Try opening it again."; });
    play.onclick = async () => {
        touched = true;
        if (!audio.paused) {
            audio.pause();
            return;
        }
        try {
            status.textContent = "";
            await audio.play();
        }
        catch {
            status.textContent = "Playback could not start. Tap play to try again.";
        }
    };
    range.oninput = () => { touched = true; if (Number.isFinite(audio.duration))
        audio.currentTime = Number(range.value); display(); };
    window.addEventListener("pagehide", e => {
        remember();
        audio.pause();
        if (!e.persisted && objectUrl)
            URL.revokeObjectURL(objectUrl);
    });
    button();
    async function refreshRecordings() {
        try {
            items = await nights();
        }
        catch {
            items = [];
        }
        select.replaceChildren(new Option("The Milwaukee investigation · free episode", ""));
        for (const e of items)
            select.add(new Option(e.title, e.id));
        select.closest("label").hidden = !items.length;
        let preferred = current;
        if (items.length && !touched) {
            let last = "";
            try {
                last = localStorage.getItem("217.last-listened") || "";
            }
            catch { }
            preferred = items.find(e => e.id === last)?.id || items[0].id;
        }
        select.value = preferred;
        if (!audio.hasAttribute("src") || preferred !== current || (preferred && open.hidden === false))
            await tune(preferred);
    }
    select.onchange = () => { touched = true; void tune(select.value); };
    window.addEventListener("pageshow", event => { if (event.persisted)
        void refreshRecordings(); });
    await refreshRecordings();
}
export function listeningRoom() {
    title("Tonight");
    document.body.className = "room";
    main.className = "home-room";
    main.innerHTML = `<section class="wall" aria-labelledby="room-title"><div class="frame room-floor">
      <div class="room-intro"><p class="room-kicker">Personal audio studio</p><h1 id="room-title">Still<br>awake?</h1>
        <p class="room-lede">Pick a photograph. Follow a mystery, make a story, or find a voice for the small hours.</p>
        <a class="down-link" id="play-tonight" href="#radio">Play tonight’s episode <span aria-hidden="true">↓</span></a>
      </div>
      <div class="evidence-board" role="group" aria-label="Studio board">
        <div class="board-scraps" aria-hidden="true" inert>
          <img class="chalk-note" src="/art/board-chalk.webp" width="350" height="88" alt="">
          <div class="contact-strip"><img src="/art/press/woods.webp" alt=""><img src="/art/press/coast.webp" alt=""></div>
          <img class="night-ticket" src="/art/board-night-ticket.webp" width="380" height="148" alt="">
          <img class="folded-note" src="/art/board-side-b.webp" width="360" height="233" alt="">
        </div>
        <a class="print print-story action-print" href="/studio/horror"><i class="pin" aria-hidden="true"></i><img src="/art/press/ghost2.webp" width="623" height="623" alt="" fetchpriority="high"><span class="print-label">Create a story <b aria-hidden="true">↗</b></span></a>
        <a class="print print-beacon action-print" href="/mysteries"><i class="pin" aria-hidden="true"></i><img src="/art/press/replica.webp" width="623" height="623" alt=""><span class="print-label">Mysteries <b aria-hidden="true">↗</b></span></a>
        <a class="print print-podcast action-print" href="/studio/podcast"><i class="pin" aria-hidden="true"></i><img src="/art/press/court.webp" width="623" height="623" alt=""><span class="print-label">Find a podcast <b aria-hidden="true">↗</b></span></a>
        <a class="print print-profile action-print" href="/desk/profile"><i class="pin" aria-hidden="true"></i><img id="board-portrait" src="${boothPortrait}" width="530" height="530" alt=""><span class="print-label">My profile <b aria-hidden="true">↗</b></span></a>
      </div>
    <a class="board-credits" href="/mysteries#credits">Photo credits</a></div></section>
    <section class="radio-bay" id="radio" aria-label="Listening room radio"><div class="frame radio-unit">
      <div class="radio-image" aria-hidden="true"></div>
      <div class="radio-identity"><div class="radio-line"><i class="pilot" aria-hidden="true"></i><span id="tape-kind">Real case · Free episode</span></div>
        <h2 id="tape-title">The Milwaukee investigation</h2>
        <a class="featured-file" id="featured-dossier" href="/samples/milwaukee-case-file.html" download>Download audio dossier</a><a id="episode-sponsor" hidden target="_blank" rel="sponsored noopener noreferrer"></a><label class="tape-menu" hidden>Change recording <select id="tape-select" aria-label="Choose a recording"></select></label>
      </div>
      <div class="radio-controls"><button class="radio-play" id="radio-play" type="button" disabled aria-label="Play recording"><span aria-hidden="true">▶</span></button>
        <div class="radio-tuning"><div class="tuning-lines" aria-hidden="true"></div><input id="radio-position" type="range" aria-label="Playback position" min="0" max="1" value="0" step="0.1"><div class="radio-times"><span id="radio-elapsed">0:00</span><span id="radio-duration">–:––</span></div></div>
        <a id="open-tape" hidden>Open recording ↗</a>
      </div>
      <audio id="room-audio" preload="metadata"></audio>
      <span id="radio-status" role="status" class="radio-status"></span>
    </div></section>`;
    const portrait = main.querySelector("#board-portrait");
    function refreshPortrait() {
        const profile = listenerProfile();
        portrait.src = profile.photo || boothPortrait;
        portrait.closest("a").title = profile.name ? profile.name + " · My profile" : "My profile";
    }
    refreshPortrait();
    window.addEventListener("pageshow", event => { if (event.persisted)
        refreshPortrait(); });
    window.addEventListener("storage", refreshPortrait);
    wireBoard(main.querySelector(".evidence-board"));
    void wireRadio(main.querySelector(".radio-unit"));
}
