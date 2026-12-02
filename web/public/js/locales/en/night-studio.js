import { assembleBoard, bindSavedBoard, isPodcast, savedBoardMarkup } from "./podcast-board.js";
import { hosted, publicAudio } from "../../public-edition.js";
import { listenerProfile, saveProfile, validRate } from "../../profile-settings.js";
import { allCases, personalCase, fileEpisode } from "./case-desk.js";
import { bindDossierExport } from "./episode-export.js";
import { caseConversation, catalogCases } from "./case-podcasts.js";
import { podcastIndex, finderMarkup, bindFinder } from "./podcast-finder.js";
import { recorderArt, syncRecorder } from "./recorder.js";
import { language, tagFor, originalLanguage } from "../../language.js";
import { bindTransport, bindTimer, transportMarkup, timerMarkup, timecode } from "./listening-controls.js";
import { reveal } from "../../motion.js";
import { api, art, back, h, icon, main, title, } from "../../common.js";
import { episode, nights, recording, saveEpisode, saveRecording, recordedIds, } from "../../night-store.js";
import { dossierEpisode, guidedStory, settings, } from "./night-content.js";
const starter = [
    "A lighthouse starts answering letters that were never sent.",
    "The last train arrives at a station that closed thirty years ago.",
    "A hotel guest hears tomorrow's rain inside a locked room.",
];
const names = ["The lighthouse", "The last train", "The empty hotel"];
const sampleUrl = (voice = "warm") => "/samples/voice-en-" + voice + ".wav";
export async function showNightList(slot, compact = false) {
    const items = await nights().catch(() => []);
    if (!items.length || !slot.isConnected)
        return;
    if (compact) {
        let lastId = "";
        try {
            lastId = localStorage.getItem("217.last-listened") || "";
        }
        catch { }
        const last = items.find(e => e.id === lastId) || items[0];
        let seconds = 0;
        try {
            seconds = Number(localStorage.getItem("217.playhead." + last.id));
        }
        catch { }
        const resume = Number.isFinite(seconds) && seconds > 1;
        slot.innerHTML = `<a class="resume-night" href="/listen/${encodeURIComponent(last.id)}">${icon("play")}<span><small>${resume ? "Continue listening" : "Your last session"}</small><strong>${h(last.title)}</strong></span>${resume ? `<time>${timecode(seconds)}</time>` : ""}</a>`;
        return;
    }
    const links = items
        .map((e) => `<a class="night-history" href="/listen/${encodeURIComponent(e.id)}"><span data-title>${icon("book")} ${h(e.title)}</span><small>${(e.language || "en").toUpperCase()} · ${h(e.label)} · ${new Date(e.created).toLocaleDateString(tagFor(language), { month: "short", day: "numeric" })}</small></a>`)
        .join("");
    slot.innerHTML = `<h2>Your private sessions</h2>${links}`;
}
export async function studio(mode) {
    const horror = mode === "horror";
    const projectId = new URLSearchParams(location.search).get("project");
    const project = !horror && projectId ? await personalCase(projectId) : undefined;
    if (projectId && !project)
        throw Error("Open this case in the browser where it was created.");
    const [ability, d] = await Promise.all([
        api("/api/night/abilities"),
        horror ? Promise.resolve(null) : api("/api/edition"),
    ]);
    title(horror ? "Create a horror story" : "Make a podcast");
    main.className = "studio-page " + (horror ? "fiction-studio" : "podcast-studio");
    const [sessions, projects, ready] = await Promise.all([horror ? [] : nights().catch(() => []), horror ? [] : allCases().catch(() => []), horror ? new Set() : recordedIds().catch(() => new Set())]);
    const topicItems = d ? podcastIndex(d, sessions, projects, ready) : [];
    const privateStories = sessions.filter((e) => e.label === "FICTION" && !e.origin.includes("adaptation"));
    const real = (d?.cases || []).filter((c) => !c.demo);
    const demo = (d?.cases || []).filter((c) => c.demo);
    const personalTopics = (value) => sessions.find(e => "night:" + e.id === value)?.topics || [];
    const caseOptions = (cases) => cases
        .map((c) => `<option value="case:${h(c.id)}">${h(c.title)}</option>`)
        .join("");
    main.innerHTML = `<div class="studio-wrap composer"><div class="composer-desk">
    <header class="studio-head composer-photo"><div><span class="night-class">${horror ? "Fiction" : "Private audio"}</span><h1>${horror ? "Create a horror story" : "Make a podcast"}</h1>
    <p>${horror ? "Give the night a place, a person, or a single strange detail." : "Enter a person, case, or topic to make your own episode."}</p></div>
    <img src="${art(horror ? "sleeper" : "telephone")}" alt=""></header>
    <form id="night-form">${horror
        ? `<label for="idea">Your story idea</label>
    <textarea id="idea" name="idea" rows="3" maxlength="650" placeholder="A lighthouse starts answering letters that were never sent…"></textarea>
    <div class="idea-chips" aria-label="Story starters">${ability.model ? '<button class="shuffle-idea" type="button" id="shuffle-idea">' + icon("shuffle") + ' Surprise me</button>' : ""}${names.map((n, i) => `<button type="button" data-idea="${i}">${n}</button>`).join("")}</div>`
        : `${finderMarkup}<div class="podcast-setup"><label for="material">Start from</label><select id="material" name="material"><optgroup label="Real case · official records">${catalogCases.map(c => `<option value="${c.id}">${h(c.read("timeline").title)}</option>`).join("")}${caseOptions(real)}</optgroup>
    <optgroup label="Your stories"><option value="paste">Paste my own story</option>${privateStories.map((e) => `<option value="night:${h(e.id)}">${h(e.title)} · private story</option>`).join("")}${(d?.stories || []).map((s) => `<option value="story:${h(s.id)}">${h(s.title)} · ${h(s.label)}</option>`).join("")}</optgroup>
    ${demo.length ? `<optgroup label="Demo / fictional dossiers">${caseOptions(demo)}</optgroup>` : ""}</select><div class="material-notes"></div>
    <div id="own-story" hidden><label for="account-type">Kind of story</label><select id="account-type" name="account"><option value="fiction">Fiction · adapt for a podcast</option><option value="record">Personal account · keep my wording</option></select><label for="story-text">Your story text</label><textarea id="story-text" name="copy" rows="6" maxlength="6500" placeholder="Paste the story you want to hear…"></textarea></div>
    <label>Podcast style<select name="style"><option value="night">Night radio · a quiet host</option><option value="documentary">Documentary · direct narration</option><option value="evidence">Evidence notebook · measured reading</option></select></label>
    <div id="case-focus"><label>Voices<select name="format"><option value="conversation">Two hosts in conversation</option><option value="solo">One storyteller</option></select></label><label>Edition length<select name="cut"><option value="full">Full script</option><option value="brief">Brief edition</option></select></label><label for="focus">Episode focus</label><select id="focus" name="focus"><option value="timeline">Tell it in order</option><option value="sources">Follow the evidence</option></select></div>`}
    <details class="session-settings"><summary><span>Listening preferences</span><small id="preference-summary"></small></summary><div class="session-options">
    ${horror && ability.model ? '<label>Story mode<select id="story-mode" name="method"><option value="write">Write from my idea</option><option value="guided">Choose a ready-to-hear story</option></select></label>' : ""}
    <div id="creative-options" ${horror ? "" : "hidden"}><div class="studio-grid"><label>Mood<select name="tone"><option value="quiet">Quiet & uncanny</option><option value="eerie">More suspenseful</option></select></label>
    <label>Story length<select name="length"><option value="short">Short</option><option value="long">Longer</option></select></label></div></div>
    <label class="voice-choice">Narrator<select name="voice" id="night-voice"><option value="warm">${ability.narrator === "elevenlabs" ? "Warm voice · ElevenLabs" : "Zira · warm voice"}</option><option value="low">${ability.narrator === "elevenlabs" ? "Low voice · ElevenLabs" : "David · low voice"}</option></select></label>
    <div class="audition" ${ability.narrator === "elevenlabs" ? "hidden" : ""}><button type="button" class="text-button" id="audition-button" aria-expanded="false">Listen to the voice</button><audio id="audition" controls hidden preload="none" aria-label="Voice sample"></audio></div>
    </div></details>
    <p class="studio-note" id="engine-note"></p>
    <button class="ink-action" id="make-night" type="submit">Create &amp; listen ${icon("chevron")}</button>
    ${hosted ? "" : '<a class="credit-link" href="/studio/minutes">Studio minutes</a>'}<p id="studio-status" role="status"></p>${horror ? "" : "</div>"}</form></div></div>`;
    const form = main.querySelector("#night-form");
    const btn = form.querySelector("#make-night");
    const material = form.querySelector("#material");
    const voices = form.querySelector("#night-voice");
    voices.value = listenerProfile().voice;
    const audition = form.querySelector("#audition");
    const previewButton = form.querySelector("#audition-button");
    function configureVoices() {
        audition.pause();
        audition.src = sampleUrl(voices.value);
    }
    configureVoices();
    voices.onchange = configureVoices;
    form.querySelector(".session-settings").addEventListener("toggle", event => {
        if (!event.currentTarget.open)
            audition.pause();
    });
    previewButton.onclick = () => {
        audition.hidden = !audition.hidden;
        previewButton.setAttribute("aria-expanded", String(!audition.hidden));
        if (audition.hidden)
            audition.pause();
        else {
            reveal(audition);
            void audition.play().catch(() => { });
        }
    };
    const styleField = form.querySelector("[name=style]");
    styleField?.addEventListener("change", () => {
        const focus = form.querySelector("#focus");
        if (focus)
            focus.value = styleField.value === "evidence" ? "sources" : "timeline";
        const format = form.querySelector("[name=format]");
        if (format)
            format.value = styleField.value === "documentary" ? "solo" : "conversation";
    });
    let chosen = "lighthouse";
    const creative = (v) => v === "paste" || v.startsWith("story:") || v.startsWith("night:");
    const method = form.querySelector("#story-mode");
    const guided = () => !ability.model || method?.value === "guided";
    let customIdea = "";
    const ideaField = form.querySelector("#idea");
    function update() {
        const value = material?.value || "";
        const catalogCase = catalogCases.find(c => c.id === value);
        if (material) {
            form.querySelector("#own-story").hidden = value !== "paste";
            form.querySelector("#case-focus").hidden = creative(value);
            form.querySelector("#creative-options").hidden =
                !creative(value) ||
                    !ability.model ||
                    (value === "paste" &&
                        form.querySelector("#account-type").value ===
                            "record");
            form.querySelector("#story-text").required =
                value === "paste";
        }
        else if (guided()) {
            const idea = form.querySelector("#idea");
            if (!idea.readOnly)
                customIdea = idea.value;
            idea.readOnly = true;
            idea.value = starter[settings.indexOf(chosen)];
            form.querySelector("[name=length]").parentElement.hidden = true;
        }
        if (horror && !guided()) {
            if (ideaField.readOnly)
                ideaField.value = customIdea;
            ideaField.readOnly = false;
            form.querySelector("[name=length]").parentElement.hidden = false;
        }
        const options = form.querySelector("#creative-options");
        const tone = form.querySelector("[name=tone]");
        const length = form.querySelector("[name=length]");
        const summary = [voices.selectedOptions[0].label.split(" · ")[0]];
        if (!options.hidden)
            summary.push(tone.value === "quiet" ? "Quiet" : "Suspenseful");
        if (!options.hidden && !length.parentElement.hidden)
            summary.push(length.value === "short" ? "Short" : "Longer");
        form.querySelector("#preference-summary").textContent = summary.join(" · ");
        form.querySelectorAll("[data-idea]").forEach((button, i) => {
            button.setAttribute("aria-pressed", String(starter[i] === ideaField?.value));
        });
        form.querySelector("#engine-note").textContent = horror
            ? method?.value === "guided"
                ? ("Choose a setting and mood for your reading.")
                : ability.model
                    ? "Written on this computer. Saved in this browser."
                    : hosted ? "Choose a setting and mood for your private night story." : "Guided mode uses the three story starters. Install the local model for free-form ideas."
            : catalogCase
                ? catalogCase.note
                : !creative(value)
                    ? "Built from the published dossier and its linked records."
                    : value === "paste" &&
                        form.querySelector("#account-type").value ===
                            "record"
                        ? "Your wording is narrated as a personal account."
                        : ability.model
                            ? "Adapted for one narrator on this computer."
                            : "Narrated reading with a short introduction and close.";
    }
    form.querySelectorAll("[data-idea]").forEach((b) => (b.onclick = () => {
        const i = Number(b.dataset.idea);
        chosen = settings[i];
        form.dataset.setting = chosen;
        form.querySelector("#idea").value =
            starter[i];
        update();
    }));
    const surprise = form.querySelector("#shuffle-idea");
    if (surprise) {
        const premises = [
            ["lighthouse", "A lighthouse keeper hears tomorrow’s weather report in a seashell. It begins with an apology."],
            ["station", "The last train stops for a passenger who appears only in the station clock’s reflection."],
            ["hotel", "A hotel guest finds a key in the lining of a borrowed coat. It opens yesterday’s room."],
            ["lighthouse", "A light across the bay blinks the first line of a letter you never mailed."],
            ["station", "A return ticket slides from an empty machine. The destination is the street where you grew up."],
            ["hotel", "At 2:17 a sleeping hotel’s switchboard receives a wake-up call from a room that was never built."]
        ];
        let remaining = Array.from(premises.keys());
        surprise.onclick = () => {
            if (!remaining.length)
                remaining = Array.from(premises.keys());
            const [index] = remaining.splice(Math.floor(Math.random() * remaining.length), 1);
            const [setting, idea] = premises[index];
            chosen = setting;
            if (method)
                method.value = "write";
            update();
            const field = form.querySelector("#idea");
            field.value = idea;
            update();
            reveal(field, true);
            field.focus();
        };
    }
    form.addEventListener("change", update);
    ideaField?.addEventListener("input", update);
    const deep = new URLSearchParams(location.search).get("source");
    if (material && deep && [...material.options].some((o) => o.value === deep))
        material.value = deep;
    if (project && material) {
        material.value = "paste";
        form.querySelector("#story-text").value = project.notes;
        form.querySelector("#account-type").value = project.kind === "fiction" ? "fiction" : "record";
    }
    update();
    if (material)
        bindFinder(form, topicItems, material);
    form.onsubmit = async (event) => {
        event.preventDefault();
        if (btn.disabled)
            return;
        const fields = new FormData(form);
        const value = (key) => String(fields.get(key) || "");
        const status = form.querySelector("#studio-status");
        audition.pause();
        const outputLanguage = language;
        btn.disabled = true;
        form.setAttribute("aria-busy", "true");
        status.textContent = "Preparing your episode…";
        try {
            let script;
            let dossier;
            let inheritedPhotos;
            const selected = value("material");
            const catalogCase = catalogCases.find(c => c.id === selected);
            const premise = value("idea").trim() || starter[0];
            if (horror && guided())
                script = guidedStory(chosen, value("tone"));
            else if (!horror && catalogCase)
                script = catalogCase.read(value("focus"));
            else if (!horror && selected.startsWith("case:")) {
                const c = await api("/api/case/" + encodeURIComponent(selected.slice(5)));
                if (originalLanguage(c.happened) !== "en")
                    throw Error("Choose an English dossier for this edition.");
                dossier = c;
                script = dossierEpisode(c, value("focus"));
                if (value("cut") === "brief")
                    script.text = [c.demo ? "This is a fictional demonstration." : "", c.happened, c.evidence, c.unknowns].filter(Boolean).join("\n\n");
            }
            else {
                let original;
                if (selected.startsWith("story:"))
                    original = await api("/api/story/" + encodeURIComponent(selected.slice(6)));
                const personal = selected.startsWith("night:")
                    ? await episode(selected.slice(6))
                    : undefined;
                inheritedPhotos = personal?.photos;
                const keepWording = selected === "paste" && value("account") === "record";
                const idea = horror
                    ? premise
                    : personal?.text ||
                        original?.paragraphs.join("\n\n") ||
                        value("copy").trim();
                if ((keepWording || !ability.model) && !horror && originalLanguage(idea) !== "en")
                    throw Error("Choose English text for a word-for-word reading.");
                if (!idea)
                    throw Error("Enter a story first.");
                let text = idea, heading = personal?.title ||
                    original?.title ||
                    (horror
                        ? premise
                        : idea.trim().split(/[.!?\n]/)[0].slice(0, 76) || "My story podcast");
                if (ability.model && !keepWording) {
                    status.textContent = horror
                        ? "Writing your story on this computer…"
                        : "Adapting your story for a narrator…";
                    const prose = await api("/api/night/write", {
                        mode: horror ? "horror" : "storycast",
                        style: value("style"),
                        idea,
                        language: outputLanguage,
                        tone: value("tone"),
                        length: value("length"),
                    });
                    text = prose.text;
                    heading = prose.title || heading;
                }
                else if (!keepWording) {
                    text =
                        ("Tonight, a story from your reading desk.") +
                            "\n\n" +
                            idea +
                            "\n\n" +
                            ("That is where we leave tonight's story.");
                }
                script = {
                    title: heading.slice(0, 110),
                    text,
                    label: horror
                        ? "FICTION"
                        : keepWording
                            ? "PERSONAL ACCOUNT"
                            : personal?.label || original?.label || "FICTION",
                    origin: horror
                        ? "Private horror story"
                        : keepWording
                            ? "Private reading · supplied by you"
                            : ability.model
                                ? "Private story adaptation"
                                : "Private narrated reading",
                    art: personal?.art ||
                        original?.art ||
                        (horror ? placesArt(chosen) : "hotel"),
                    sources: original
                        ? [
                            {
                                title: "Original · " + original.title,
                                url: "/story/" + encodeURIComponent(original.id),
                            },
                        ]
                        : personal?.sources || [],
                };
            }
            const style = (value("style") || "night");
            let turns;
            if (!horror && !creative(selected)) {
                if (value("cut") === "brief" && catalogCase)
                    script.text = catalogCase.brief;
                const intro = style === "night" ? "This is Two Seventeen. Settle in. Tonight’s file is " + script.title + "."
                    : style === "documentary" ? "The case in this edition is " + script.title + "."
                        : "Open the evidence notebook. Our question for this reading is what the records establish.";
                if (value("format") === "conversation") {
                    turns = caseConversation(selected, script.text, value("focus"), value("cut") === "brief");
                    script.text = turns.map(t => t.text).join("\n\n");
                }
                else
                    script.text = intro + "\n\n" + script.text;
            }
            if (project && selected === "paste") {
                script.title = project.title;
                script.label = project.kind === "fiction" ? "FICTION" : "PERSONAL ACCOUNT";
                script.sources = project.sources;
            }
            let photos = inheritedPhotos;
            const publicPhotoQuery = catalogCase ? catalogCase.photoQuery || catalogCase.read("timeline").title : dossier && !dossier.demo ? dossier.title : "";
            if (publicPhotoQuery) {
                const search = await api("/api/photos/search", { q: publicPhotoQuery, live: true }).catch(() => undefined);
                photos = search?.photos.slice(0, 2);
            }
            else if (project?.photo && selected === "paste") {
                photos = [project.photo];
            }
            const item = {
                ...script,
                id: crypto.randomUUID(),
                kind: mode === "horror" ? "story" : "podcast",
                turns, photos,
                description: catalogCase?.description,
                studioStyle: !horror || ability.narrator === "elevenlabs" ? style : undefined,
                voice: value("voice"),
                language: outputLanguage,
                topics: horror ? ["Horror"] : topicItems.find(i => !i.episode && i.value === selected)?.topics || personalTopics(selected),
                created: Date.now(),
            };
            if (!horror)
                item.board = assembleBoard(item, { dossier, catalogId: catalogCase?.id, cover: selected === "paste" ? project?.cover : undefined });
            await saveEpisode(item);
            if (project && selected === "paste")
                await fileEpisode(project.id, item.id);
            history.pushState(null, "", "/listen/" + item.id);
            window.addEventListener("popstate", () => location.reload(), {
                once: true,
            });
            window.scrollTo(0, 0);
            await listen(item.id, true);
        }
        catch (err) {
            status.textContent =
                err.message || "Your browser could not save this session.";
            btn.disabled = false;
            form.removeAttribute("aria-busy");
        }
    };
}
const placesArt = (s) => s === "lighthouse" ? "blackwater" : s === "station" ? "platform" : "hotel";
export async function listen(id, auto = false) {
    const e = await episode(id);
    if (!e) {
        main.innerHTML = `<div class="studio-wrap">${back("/", "Tonight")}<h1>Session unavailable</h1><p>Private sessions open in the browser where they were created.</p></div>`;
        return;
    }
    title(e.title);
    const personalBoard = isPodcast(e) ? e.board || assembleBoard(e) : undefined;
    main.className = "studio-page listening-room";
    main.innerHTML = `<article class="studio-wrap"><header class="listening-cover">${recorderArt("episode-deck")}<div><span class="night-class">${h(e.label)}</span><h1 data-verbatim>${h(e.title)}</h1><p>${h(e.origin)} · ${(e.language || "en").toUpperCase()}</p></div></header>
    <section class="night-player" aria-label="Episode player"><div class="player-state"><span class="level-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><p role="status" id="audio-status"></p></div><audio id="night-audio" controls preload="metadata" hidden aria-label="Your recording"></audio>
    ${transportMarkup}<button class="ink-action" id="prepare-audio" type="button">Prepare audio</button>
    ${timerMarkup}<div class="player-footer"><details class="audio-tools" hidden><summary>Playback options</summary><div class="play-options">
    <label id="rate-row" hidden>Playback speed<select id="play-rate"><option value="0.8">0.8×</option><option value="1" selected>1×</option><option value="1.2">1.2×</option></select></label><a id="download-audio" class="section-link" hidden>Download WAV</a></div></details><button id="dim-player" class="text-button" type="button" aria-pressed="false"></button></div></section>
    ${personalBoard ? savedBoardMarkup(personalBoard) : ""}
    <details class="night-transcript"><summary>Transcript</summary>${e.turns ? e.turns.map(t => `<p><strong>${t.role === "host" ? "Host" : "Researcher"}</strong><br>${h(t.text)}</p>`).join("") : e.text
        .split(/\n+/)
        .filter(Boolean)
        .map((p) => "<p>" + h(p) + "</p>")
        .join("")}</details>
    ${e.sources.length ? `<section class="night-sources"><h2>Source notes</h2>${e.sources.map((s) => `<a class="section-link" href="${h(s.url)}" target="_blank" rel="noopener noreferrer">${h(s.title)} ${icon("link")}</a>`).join("")}</section>` : ""}
    ${e.photos?.length ? `<details class="export-box photo-enclosures"><summary>Archive photographs</summary>${e.photos.map(p => `<figure><img loading="lazy" src="${h(p.src)}" alt="${h(p.caption)}"><figcaption>${h(p.caption)} <a href="${h(p.page)}" target="_blank" rel="noopener noreferrer">${h(p.creator)}</a> · <a href="${h(p.licenseUrl)}" target="_blank" rel="noopener noreferrer">${h(p.license)}</a></figcaption></figure>`).join("")}</details>` : ""}
    <div id="dossier-export"></div><div class="actions"><a class="section-link" href="/desk?episode=${encodeURIComponent(e.id)}">File in my desk</a>${e.label === "FICTION" && !e.origin.includes("adaptation") ? `<a class="section-link" href="/studio/podcast?source=night:${encodeURIComponent(e.id)}">Make a podcast from this story</a>` : ""}<a href="/studio/${e.label === "FICTION" && e.origin.includes("horror") ? "horror" : "podcast"}" class="section-link">Create another</a><a href="/saved" class="section-link">My sessions</a></div></article>`;
    const status = main.querySelector("#audio-status"), audio = main.querySelector("#night-audio"), make = main.querySelector("#prepare-audio"), download = main.querySelector("#download-audio");
    const player = main.querySelector(".night-player");
    const board = main.querySelector(".episode-board");
    if (board && personalBoard) {
        bindSavedBoard(board, personalBoard);
        if (location.hash === "#episode-board")
            board.scrollIntoView({ block: "start" });
    }
    const enableExport = bindDossierExport(main.querySelector("#dossier-export"), e);
    const cover = main.querySelector(".listening-cover");
    syncRecorder(audio, cover);
    const dim = main.querySelector("#dim-player");
    const setDim = (enabled) => {
        document.body.classList.toggle("dim-listening", enabled);
        dim.setAttribute("aria-pressed", String(enabled));
        dim.innerHTML = icon("moon") + " Dim screen";
    };
    const preferences = listenerProfile();
    let dimmed = preferences.dim;
    setDim(dimmed);
    dim.onclick = () => {
        dimmed = !dimmed;
        setDim(dimmed);
        saveProfile({ dim: dimmed });
    };
    const rate = main.querySelector("#play-rate");
    rate.value = preferences.rate;
    rate.onchange = () => {
        audio.playbackRate = Number(rate.value);
        saveProfile({ rate: validRate(rate.value) });
    };
    const rememberListen = () => { try {
        localStorage.setItem("217.last-listened", id);
    }
    catch { } };
    let timerFinished = false;
    for (const event of ["playing", "pause", "ended", "waiting"]) {
        audio.addEventListener(event, () => {
            player.dataset.state = event;
            if (event === "playing") {
                rememberListen();
                timerFinished = false;
                status.textContent = ("Playing");
            }
            if (event === "pause" && !timerFinished)
                status.textContent = ("Paused");
            if (event === "ended")
                status.textContent = ("Episode finished.");
        });
    }
    const key = "217.playhead." + id;
    let url = "", lastSaved = -2, speech;
    const remember = () => {
        if (!audio.src || !Number.isFinite(audio.duration))
            return;
        try {
            localStorage.setItem(key, String(audio.ended ? 0 : audio.currentTime));
        }
        catch { }
    };
    bindTransport(player, audio, status);
    function stopDeviceVoice() {
        if (!speech)
            return;
        speech.onstart = speech.onresume = speech.onend = speech.onerror = speech.onpause = null;
        window.speechSynthesis.cancel();
        cover.dataset.rolling = "false";
    }
    const timer = bindTimer(player, () => {
        timerFinished = true;
        audio.pause();
        stopDeviceVoice();
        make.textContent = speech ? "Listen again" : "Prepare audio";
        status.textContent = "Sleep timer finished.";
    });
    audio.ontimeupdate = () => {
        timer.tick();
        if (Math.abs(audio.currentTime - lastSaved) > 1) {
            remember();
            lastSaved = audio.currentTime;
        }
    };
    audio.onpause = remember;
    audio.onended = () => {
        remember();
        timer.reset();
    };
    window.addEventListener("pagehide", (event) => {
        remember();
        audio.pause();
        if (speech) {
            stopDeviceVoice();
            make.textContent = "Listen again";
        }
        if (event.persisted)
            return;
        if (url)
            URL.revokeObjectURL(url);
    });
    function attach(blob, play) {
        if (url)
            URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        audio.src = url;
        audio.hidden = false;
        audio.playbackRate = Number(rate.value);
        main.querySelector(".audio-tools").hidden = false;
        main.querySelector("#rate-row").hidden = false;
        reveal(audio);
        make.hidden = true;
        download.hidden = false;
        download.href = url;
        const extension = blob.type.includes("mpeg") ? "mp3" : "wav";
        download.download = "217-" + e.id + "." + extension;
        download.textContent = "Download " + extension.toUpperCase();
        enableExport(blob);
        audio.onloadedmetadata = () => {
            let pos = 0;
            try {
                pos = Number(localStorage.getItem(key));
            }
            catch { }
            if (pos > 0 && pos < audio.duration - 1)
                audio.currentTime = pos;
        };
        status.textContent = "Ready to listen.";
        if (play && !timerFinished)
            void audio.play().catch((err) => {
                if (err.name !== "AbortError" && !timerFinished)
                    status.textContent = "Tap play to start.";
            });
    }
    function deviceReader() {
        if (!("speechSynthesis" in window))
            return false;
        const voices = window.speechSynthesis.getVoices().filter(v => v.localService && v.lang.toLowerCase().startsWith(e.language || "en"));
        if (!voices.length)
            return false;
        const turns = e.turns || [{ role: "host", text: e.text }];
        const parts = turns.flatMap(t => (t.text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [t.text]).map(line => ({ line, role: t.role })));
        let i = 0;
        function next() {
            if (i >= parts.length) {
                make.textContent = "Listen again";
                timer.reset();
                status.textContent = "Episode finished.";
                return;
            }
            const part = parts[i++];
            speech = new SpeechSynthesisUtterance(part.line);
            speech.lang = tagFor(e.language || "en");
            const alternate = (e.voice === "low") !== (part.role === "partner");
            speech.voice = voices[alternate && voices.length > 1 ? 1 : 0];
            speech.rate = 0.9 * Number(rate.value);
            speech.onstart = speech.onresume = () => { cover.dataset.rolling = "true"; status.textContent = "Playing"; };
            speech.onpause = () => { cover.dataset.rolling = "false"; status.textContent = "Paused"; };
            speech.onend = () => { cover.dataset.rolling = "false"; next(); };
            speech.onerror = () => {
                cover.dataset.rolling = "false";
                make.textContent = "Listen again";
                status.textContent = "The device voice stopped. Tap to restart.";
            };
            window.speechSynthesis.speak(speech);
        }
        make.hidden = false;
        make.textContent = "Listen with device voice";
        make.onclick = () => {
            if (window.speechSynthesis.speaking) {
                if (window.speechSynthesis.paused) {
                    window.speechSynthesis.resume();
                    make.textContent = "Pause";
                }
                else {
                    window.speechSynthesis.pause();
                    cover.dataset.rolling = "false";
                    make.textContent = "Resume";
                }
            }
            else {
                i = 0;
                timerFinished = false;
                rememberListen();
                next();
                make.textContent = "Pause";
            }
        };
        return true;
    }
    const production = { id, text: e.text, voice: e.voice, language: e.language || "en", style: e.studioStyle, turns: e.turns };
    let acceptedCost = 0;
    async function offer(autoFree) {
        try {
            const q = await api("/api/studio/quote", production);
            acceptedCost = q.cost;
            const provider = q.provider === "elevenlabs" ? "ElevenLabs" : "Offline demo voice";
            const rate = q.trial ? "Your first recording is free." : q.ready ? "Already recorded." : "Fixed price: " + q.cost + " studio min. Balance: " + q.balance + " min.";
            status.textContent = provider + " · about " + q.estimate + " min. " + rate + (q.provider === "elevenlabs" && !q.ready ? " Recording sends this script to ElevenLabs." : "");
            make.textContent = q.ready ? "Open recording" : q.trial ? "Record for free" : "Record for " + q.cost + " studio min";
            if (!q.ready && q.balance < q.cost) {
                make.textContent = "Add studio minutes";
                make.onclick = () => location.assign("/studio/minutes?episode=" + encodeURIComponent(id));
            }
            else {
                make.onclick = () => void prepare();
                if (q.ready || autoFree && q.trial && q.provider !== "elevenlabs")
                    await prepare();
            }
        }
        catch (err) {
            status.textContent = err.message;
            make.textContent = "Retry quote";
            make.onclick = () => void offer(false);
        }
    }
    async function prepare() {
        player.setAttribute("aria-busy", "true");
        make.disabled = true;
        status.textContent = "Preparing your recording…";
        try {
            const res = await fetch(e.studioStyle ? "/api/studio/render" : "/api/night/speak", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(e.studioStyle ? { ...production, acceptedCost } : {
                    text: e.text,
                    voice: e.voice,
                    language: e.language || "en",
                }),
            });
            if (!res.ok) {
                const data = await res.json();
                throw Error(data.error);
            }
            const wav = await res.blob();
            let stored = true;
            try {
                await saveRecording(id, wav);
            }
            catch {
                stored = false;
            }
            attach(wav, true);
            if (!stored)
                status.textContent =
                    "Ready for this visit. Download the recording to keep it.";
        }
        catch (err) {
            status.textContent = err.message;
            if (e.studioStyle) {
                make.textContent = "Review quote";
                make.onclick = () => void offer(false);
            }
            else if (deviceReader())
                status.textContent += " A local device voice is available.";
            else
                make.textContent = "Retry audio";
        }
        finally {
            player.removeAttribute("aria-busy");
            make.disabled = false;
        }
    }
    async function playPublic() {
        make.disabled = true;
        status.textContent = "Opening your recording…";
        try {
            const sound = await publicAudio(e);
            if (sound) {
                await saveRecording(id, sound).catch(() => undefined);
                attach(sound, auto);
            }
            else {
                main.querySelector("#dossier-export").hidden = true;
                function offerDevice() {
                    if (deviceReader()) {
                        status.textContent = "Your episode is ready to read aloud on this device.";
                        window.speechSynthesis.removeEventListener("voiceschanged", offerDevice);
                    }
                    else {
                        status.textContent = "An English device voice is needed for this script. The transcript and case board are saved below.";
                        make.textContent = "Check device voices";
                        make.onclick = offerDevice;
                    }
                }
                if ("speechSynthesis" in window)
                    window.speechSynthesis.addEventListener("voiceschanged", offerDevice);
                offerDevice();
            }
        }
        catch {
            status.textContent = "The recording could not load. Your script and board are saved.";
            make.textContent = "Retry audio";
            make.onclick = () => void playPublic();
        }
        finally {
            make.disabled = false;
        }
    }
    make.onclick = hosted ? () => void playPublic() : () => void prepare();
    const blob = await recording(id).catch(() => undefined);
    if (blob)
        attach(blob, auto);
    else if (hosted)
        await playPublic();
    else if (e.studioStyle)
        await offer(auto);
    else if (auto)
        await prepare();
    else
        status.textContent =
            "Your transcript is saved. Prepare a recording to listen.";
}
