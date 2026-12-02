import { itemUrl } from "../../public-edition.js";
import { episodeBoard, bindEpisodeBoard } from "./episode-board.js";
import { h, icon, label, pathFor } from "../../common.js";
import { catalogCases } from "./case-podcasts.js";
export function podcastIndex(d, sessions, projects, ready) {
    const catalog = catalogCases.map(c => {
        const script = c.read("timeline");
        return { value: c.id, title: script.title, kind: script.label, topics: c.topics,
            body: [...c.aliases, script.text, ...script.sources.map(s => s.title)].join(" "),
            links: script.sources, catalogNote: c.note, aliases: c.aliases };
    });
    const recordings = [
        { caseId: "jeffrey-dahmer", title: "The Milwaukee investigation", audio: "milwaukee-investigation.wav", dossier: "milwaukee-case-file.html" },
        { caseId: "rendlesham-lights", title: "One sheet from Rendlesham Forest", audio: "rendlesham-conversation.wav", dossier: "rendlesham-case-file.html" },
    ];
    return [
        ...recordings.flatMap(recording => {
            const entry = catalog.find(c => c.value === recording.caseId);
            if (!entry)
                return [];
            return [{ ...entry, value: "recording:" + entry.value, title: recording.title,
                    featured: { audio: "/samples/" + recording.audio, dossier: "/samples/" + recording.dossier } }];
        }),
        ...projects.map(p => ({ value: p.id, title: p.title, kind: p.kind === "fiction" ? "PRIVATE FICTION" : "PERSONAL INVESTIGATION",
            topics: [p.kind === "fiction" ? "Horror" : "Investigation"], body: [p.notes, ...p.sources.map(s => s.title + " " + s.url), ...sessions.filter(e => p.episodes.includes(e.id)).map(e => e.title)].join(" "), links: p.sources, project: true })),
        ...sessions.map(e => ({
            value: e.id, title: e.title, kind: e.label, topics: e.topics || [],
            body: [e.origin, e.text, ...e.sources.map(s => s.title),
                ...catalog.filter(c => c.links.some(link => e.sources.some(s => s.url === link.url))).flatMap(c => c.aliases)
            ].join(" "), links: e.sources, episode: true, recorded: ready.has(e.id),
        })),
        ...catalog,
        ...d.cases.map(c => ({
            value: "case:" + c.id, title: c.title, kind: label(c), topics: [c.topic, c.stage],
            body: [c.docket, c.court, c.happened, c.evidence, c.demo ? "training dossier" : "true crime"].join(" "),
            links: [{ title: "Dossier and source records", url: pathFor("case", c.id) }],
        })),
        ...d.stories.map(s => ({
            value: "story:" + s.id, title: s.title, kind: s.label, topics: [s.genre, s.label === "FOLKLORE" ? "Folklore" : "Horror"],
            body: s.deck, links: [{ title: "Original story", url: pathFor("story", s.id) }],
        })),
    ];
}
export const finderMarkup = `<div class="podcast-finder" role="search" aria-label="Podcast topics">
  <label for="topic-query">Who or what would you like to hear about?</label>
  <div class="topic-input">${icon("search")}<input type="search" id="topic-query" placeholder="Try Jeffrey Dahmer or museum theft" autocomplete="off" aria-controls="topic-results"><button type="button" class="topic-clear" hidden>Clear</button></div>
  <div class="topic-shortcuts" aria-label="Browse topics"></div>
  <div id="topic-results" hidden></div><span class="sr" id="topic-count" role="status"></span>
</div>`;
const normalize = (s) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const safeUrl = (s) => /^https?:\/\//i.test(s) || /^\/(?!\/)/.test(s);
// Ignore conversational framing while keeping substantive names and topics together.
const requestWords = new Set("please make create generate me a an the podcast episode about on give tell find listen to i want would like создай создать сделай сделать найди расскажи включи хочу послушать мне пожалуйста подкаст выпуск про о об какого нибудь".split(" ").map(normalize));
const topicAliases = {
    "призраки": ["ghost", "folklore", "haunted"], "мистика": ["mysteries", "folklore"], "необъяснимое": ["mysteries"], "призрак": ["ghost", "folklore"], "ghosts": ["ghost", "folklore"], "хоррор": ["horror"], "ужасы": ["horror"], "фольклор": ["folklore"], "маяк": ["lighthouse", "blackwater"],
    "музей": ["museum"], "музеев": ["museum"], "музея": ["museum"], "кража": ["theft"], "краже": ["theft"], "кражи": ["theft"], "ограбление": ["theft"], "ограбления": ["theft"],
};
export function bindFinder(form, items, material) {
    const root = form.querySelector(".podcast-finder");
    const input = root.querySelector("#topic-query");
    const results = root.querySelector("#topic-results");
    const clear = root.querySelector(".topic-clear");
    const shortcuts = root.querySelector(".topic-shortcuts");
    const builder = form.querySelector(".podcast-setup");
    const notes = form.querySelector(".material-notes");
    const count = root.querySelector("#topic-count");
    const index = items.map(item => ({ item, name: normalize(item.title), tags: normalize([item.kind, ...item.topics].join(" ")), body: normalize(item.body) }));
    const queryUrl = new URL(location.href);
    let mine = queryUrl.searchParams.get("scope") === "mine";
    input.value = queryUrl.searchParams.get("q") || "";
    const allTopics = [...new Set(items.filter(i => !i.episode).flatMap(i => i.topics))];
    const featured = ["UFO & UAP", "Museum theft", "Folklore"].filter(t => allTopics.includes(t));
    const chip = (t) => `<button type="button" data-topic="${h(t)}" aria-pressed="false">${h(t)}</button>`;
    shortcuts.innerHTML = featured.map(chip).join("") +
        `<details><summary>More topics</summary><div>${allTopics.filter(t => !featured.includes(t)).map(chip).join("")}${items.some(i => i.episode) ? '<button type="button" data-mine aria-pressed="false">My episodes</button>' : ""}</div></details>`;
    function sourceNotes() {
        const item = items.find(i => !i.episode && !i.project && !i.featured && i.value === material.value);
        notes.innerHTML = item ? `<small>${h(item.kind)}</small> ${item.links.filter(s => safeUrl(s.url)).map(s => `<a href="${h(s.url)}" target="_blank" rel="noopener noreferrer">${h(s.title.split(" · ")[0])}</a>`).join(" · ")}` : "";
    }
    function renderGroup(heading, rows) {
        if (!rows.length)
            return "";
        return `<section><h2>${heading}</h2>${rows.map(i => {
            const text = `<span><small>${h([i.kind, i.topics[0]].filter(Boolean).join(" · "))}</small><strong>${h(i.title)}</strong></span>`;
            if (i.project)
                return `<a class="topic-result" href="${itemUrl("desk", i.value)}">${text}<span>Open case</span></a>`;
            if (i.featured)
                return `<article class="case-match free-match"><small>REAL CASE · FREE EPISODE</small><h3>${h(i.title)}</h3><audio controls preload="none" aria-label="Play ${h(i.title)}" src="${h(i.featured.audio)}"></audio><a href="${h(i.featured.dossier)}" download>Download audio dossier</a>${i.value === "recording:rendlesham-lights" ? episodeBoard() : ""}</article>`;
            if (i.catalogNote) {
                const sources = i.links.filter(s => safeUrl(s.url)).map(s => `<a href="${h(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="${h(s.title)}">${h(s.title.split(" · ")[0])}</a>`).join(" · ");
                return `<article class="case-match"><small>${h(i.kind)}</small><h3>${h(i.title)}</h3><p>${h(i.catalogNote)}</p><div class="match-sources">${sources}</div>
          <div class="match-actions"><button class="ink-action" type="button" data-start="${h(i.value)}">Create &amp; listen</button><button class="text-button" type="button" data-source="${h(i.value)}" aria-label="${h(i.title)} · Select options">Options</button></div></article>`;
            }
            return i.episode ? `<a class="topic-result" href="${itemUrl("listen", i.value)}">${text}<span>${i.recorded ? "Listen" : "Open script"}</span></a>`
                : `<button class="topic-result" data-source="${h(i.value)}" type="button">${text}<span>Select</span></button>`;
        }).join("")}</section>`;
    }
    function refresh() {
        const raw = input.value.trim(), query = normalize(raw), searching = !!raw || mine;
        const url = new URL(location.href);
        if (raw)
            url.searchParams.set("q", raw);
        else
            url.searchParams.delete("q");
        if (mine)
            url.searchParams.set("scope", "mine");
        else
            url.searchParams.delete("scope");
        if (url.href !== location.href)
            history.replaceState(history.state, "", url);
        clear.hidden = !searching;
        results.hidden = !searching;
        builder.hidden = searching;
        shortcuts.querySelectorAll("[data-topic]").forEach(b => b.setAttribute("aria-pressed", String(normalize(b.dataset.topic) === query && !mine)));
        shortcuts.querySelector("[data-mine]")?.setAttribute("aria-pressed", String(mine));
        if (!searching) {
            results.innerHTML = "";
            count.textContent = "";
            return;
        }
        const proposedTitle = raw.replace(/^.*?\bpodcast\s+(?:about|on)\s+/i, "").replace(/^.*?(?:подкаст|выпуск)\s+(?:про|об?|по теме)\s+/iu, "").trim();
        const terms = query.split(" ").filter(t => t && !requestWords.has(t));
        const hasTerm = (field, t) => [t, ...(topicAliases[t] || [])].some(word => field.includes(word));
        const matches = index.filter(row => (!mine || row.item.episode) && (!raw || !!terms.length) && terms.every(t => [row.name, row.tags, row.body].some(field => hasTerm(field, t))))
            .map(row => ({ item: row.item, score: terms.reduce((n, t) => n + (hasTerm(row.name, t) ? 4 : 0) + (hasTerm(row.tags, t) ? 2 : 0), 0) }))
            .sort((a, b) => b.score - a.score).map(row => row.item);
        count.textContent = matches.length + " " + (matches.length === 1 ? "match" : "matches");
        results.innerHTML = matches.length
            ? renderGroup("Your recordings", matches.filter(i => i.episode && i.recorded)) + renderGroup("Ready to play", matches.filter(i => i.featured)) + renderGroup("My case files", matches.filter(i => i.project)) + renderGroup("Make an episode", matches.filter(i => !i.episode && !i.project && !i.featured)) + renderGroup("Your scripts", matches.filter(i => i.episode && !i.recorded))
            : `<p>No matching episode or reviewed source yet. Try another name or topic.</p><div class="actions"><a href="/desk?name=${encodeURIComponent(proposedTitle.slice(0, 100))}">Start a personal case</a><button class="text-button" type="button" data-source="paste">Use my own text</button></div>`;
        const board = results.querySelector(".episode-board");
        if (board)
            bindEpisodeBoard(board, board.closest("article").querySelector("audio"));
    }
    function finish(value) {
        material.value = value;
        const url = new URL(location.href);
        url.searchParams.set("source", value);
        history.replaceState(history.state, "", url);
        input.value = "";
        mine = false;
        refresh();
        material.dispatchEvent(new Event("change", { bubbles: true }));
        (value === "paste" ? form.querySelector("#story-text") : material)?.focus();
    }
    input.oninput = refresh;
    input.onkeydown = e => {
        if (e.key === "Enter") {
            e.preventDefault();
            results.querySelector("audio, .topic-result, [data-start], [data-source]")?.focus();
        }
        if (e.key === "Escape") {
            e.preventDefault();
            mine = false;
            input.value = "";
            refresh();
        }
    };
    clear.onclick = () => { mine = false; input.value = ""; refresh(); input.focus(); };
    const drawer = shortcuts.querySelector("details");
    drawer.addEventListener("keydown", e => {
        if (e.key === "Escape" && drawer.open) {
            e.preventDefault();
            drawer.open = false;
            drawer.querySelector("summary").focus();
        }
    });
    shortcuts.onclick = e => {
        const button = e.target.closest("button");
        if (!button)
            return;
        if (button.hasAttribute("data-mine")) {
            mine = !mine;
            input.value = "";
        }
        else {
            const term = button.dataset.topic;
            input.value = input.value === term && !mine ? "" : term;
            mine = false;
        }
        drawer.open = false;
        refresh();
        if (drawer.contains(button))
            drawer.querySelector("summary").focus();
    };
    results.onclick = e => {
        const button = e.target.closest("[data-start], [data-source]");
        if (!button)
            return;
        const instant = button.dataset.start;
        finish(instant || button.dataset.source);
        if (instant)
            form.requestSubmit();
    };
    material.addEventListener("change", sourceNotes);
    sourceNotes();
    refresh();
}
