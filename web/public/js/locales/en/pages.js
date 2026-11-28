import { main, h, icon, tag, art, pathFor, date, t, has, toggle, empty, opts, label, back, title, } from "../../common.js";
export { listeningRoom as tonight } from "./room.js";
import { showNightList } from "./night-studio.js";
import { workbookLink } from "./workbook.js";
import { confirmAction, reveal, revealCovers } from "../../motion.js";
export function saveButton(group, id, small = false) {
    const saved = has(group, id), follow = group === "follows", name = follow
        ? saved
            ? t.unfollow
            : t.follow
        : saved
            ? t.unsave
            : t.bookmark;
    return ('<button class="' +
        (small ? "save-small" : "soft-button") +
        (saved ? " selected" : "") +
        '" data-group="' +
        h(group) +
        '" data-id="' +
        h(id) +
        '" aria-label="' +
        h(name) +
        (small ? " story" : "") +
        '" aria-pressed="' +
        saved +
        '">' +
        icon(follow ? "bell" : "bookmark") +
        (small ? "" : name) +
        "</button>");
}
export function bindSaves(after) {
    main.querySelectorAll("[data-group]").forEach((btn) => (btn.onclick = () => {
        toggle(btn.dataset.group, btn.dataset.id);
        const tmp = document.createElement("div");
        tmp.innerHTML = saveButton(btn.dataset.group, btn.dataset.id, btn.classList.contains("save-small"));
        const next = tmp.firstElementChild;
        btn.className = next.className;
        btn.innerHTML = next.innerHTML;
        btn.setAttribute("aria-pressed", next.getAttribute("aria-pressed"));
        btn.setAttribute("aria-label", next.getAttribute("aria-label"));
        confirmAction(btn);
        after?.();
    }));
}
// Shelves and saved stories use the same compact library row.
const sectionLink = (url, name) => '<a class="section-link" href="' + url + '">' + h(name) + "</a>";
function preview(s) {
    return ('<aside class="reading-preview"><div class="preview-frame"><img src="' +
        art(s.art) +
        '" alt=""></div><div class="preview-text">' +
        tag(s.label) +
        "<h2>" +
        h(s.title) +
        '</h2><p class="preview-byline">' +
        h(s.genre) +
        " · " +
        s.minutes +
        ' min read</p><div class="preview-rule"></div><p class="excerpt">' +
        h(s.excerpt || s.deck) +
        '</p></div><a class="read-link" href="' +
        pathFor("story", s.id) +
        '">' +
        icon("book") +
        "Read the story</a></aside>");
}
function libraryRow(s) {
    return ('<article class="library-row story-card"><a href="' +
        pathFor("story", s.id) +
        '"><img src="' +
        art(s.art) +
        '" alt=""><span><span class="row-label">' +
        h(s.label) +
        "</span><strong>" +
        h(s.title) +
        "</strong><small>" +
        h(s.genre) +
        " · " +
        s.minutes +
        " min read</small></span></a>" +
        saveButton("stories", s.id, true) +
        "</article>");
}
export function fiction(d) {
    title(t.fiction);
    main.className = "library-layout";
    main.innerHTML =
        '<section class="library-column"><header class="page-intro"><h1>Fiction library</h1><p>Original stories and folklore.</p><a class="section-link" href="/studio/horror">Create a horror story</a></header><div class="library-choices" role="group" aria-label="Filter fiction">' +
            ["All", "Fiction", "Folklore"]
                .map((v) => '<button data-shelf="' +
                v +
                '" aria-pressed="' +
                (v === "All") +
                '">' +
                v +
                "</button>")
                .join("") +
            '</div><div id="library-rows"></div><a href="/collection" class="collection-link">Preview the story collection</a></section>' +
            (d.stories[0] ? preview(d.stories[0]) : "");
    function list(v) {
        const s = d.stories.filter((s) => v === "All" || s.label === v.toUpperCase());
        document.getElementById("library-rows").innerHTML =
            s.map(libraryRow).join("") || empty("No stories", "This shelf is empty.");
        const pane = main.querySelector(".reading-preview");
        if (pane && s[0])
            pane.outerHTML = preview(s[0]);
        main
            .querySelectorAll("[data-shelf]")
            .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.shelf === v)));
        bindSaves();
    }
    main.querySelectorAll("[data-shelf]").forEach((b) => (b.onclick = () => {
        if (b.getAttribute("aria-pressed") === "true")
            return;
        list(b.dataset.shelf);
        reveal(document.getElementById("library-rows"), true);
        reveal(main.querySelector(".preview-text"));
    }));
    list("All");
    revealCovers(main);
}
function caseList(cs) {
    return cs.length
        ? '<div class="case-list">' +
            cs
                .map((c) => '<article class="case-row"><div class="file-icon">' +
                icon("folder") +
                '</div><div class="case-row-copy"><div class="kicker-row">' +
                tag(label(c), "blue") +
                '<span class="meta">' +
                h(c.topic) +
                ' · ' + h(c.docket) + '</span></div><h3><a href="' +
                pathFor("case", c.id) +
                '">' +
                h(c.title) +
                "</a></h3><p>" +
                h(c.happened) +
                '</p><span class="meta">Updated ' +
                date(c.updated_at, true) +
                '</span></div><span class="stage">' +
                h(c.stage) +
                "</span></article>")
                .join("") +
            "</div>"
        : empty("No matching dossiers", "Choose another topic or status to see more files.");
}
export function cases(d) {
    title(t.cases);
    const p = new URLSearchParams(location.search), topic = p.get("topic") || "", stage = p.get("stage") || "";
    main.innerHTML =
        '<div class="page-intro file-heading"><h1>Case Files</h1><a class="section-link" href="/studio/podcast">Make a case podcast</a></div><form id="filters" class="filters"><label>Topic<select name="topic"><option value="">All topics</option>' +
            opts(d.topics, topic) +
            '</select></label><label>Case status<select name="stage"><option value="">All statuses</option>' +
            opts(d.stages, stage) +
            '</select></label><button type="reset" class="text-button">Clear filters</button></form><p id="count" class="meta" role="status"></p><div id="results"></div>';
    const form = main.querySelector("#filters");
    let demo = p.has("edition")
        ? p.get("edition") === "demo"
        : !d.cases.some((c) => !c.demo);
    form.insertAdjacentHTML("beforebegin", '<div class="library-choices" role="group" aria-label="Dossier collection"><button id="real-files">Real cases</button><button id="demo-files">Demo files</button></div>');
    const filter = () => {
        const f = new FormData(form), a = String(f.get("topic") || ""), b = String(f.get("stage") || "");
        const cs = d.cases.filter((c) => Boolean(c.demo) === demo &&
            (!a || c.topic === a) &&
            (!b || c.stage === b));
        const q = new URLSearchParams();
        q.set("edition", demo ? "demo" : "real");
        if (a)
            q.set("topic", a);
        if (b)
            q.set("stage", b);
        history.replaceState(null, "", "/cases" + (q.size ? "?" + q : ""));
        document
            .getElementById("real-files")
            .setAttribute("aria-pressed", String(!demo));
        document
            .getElementById("demo-files")
            .setAttribute("aria-pressed", String(demo));
        document.getElementById("results").innerHTML =
            !demo && !d.cases.some((c) => !c.demo)
                ? empty("No approved case files yet", "Real dossiers appear here after an editor verifies and approves their sources.")
                : caseList(cs);
        document.getElementById("count").textContent =
            cs.length + " " + (cs.length === 1 ? "dossier" : "dossiers");
        form.querySelector('button[type="reset"]').hidden =
            !a && !b;
    };
    document.getElementById("real-files").onclick = () => {
        demo = false;
        filter();
    };
    document.getElementById("demo-files").onclick = () => {
        demo = true;
        filter();
    };
    form.onchange = () => {
        filter();
        reveal(document.getElementById("results"), true);
    };
    form.onreset = (e) => {
        e.preventDefault();
        form.querySelectorAll("select").forEach((s) => (s.value = ""));
        filter();
    };
    filter();
}
export function dossier(c) {
    title(c.title);
    main.className = "case-file-page";
    main.innerHTML =
        '<div class="reading-wrap file-sheet">' +
            back("/cases", "Case Files") +
            '<header class="article-head dossier-head file-jacket"><div class="jacket-copy"><span class="tab-label">File ' + h(c.docket) + '</span><div class="kicker-row">' +
            tag(label(c), "blue") +
            tag(c.stage) +
            "</div><h1>" +
            h(c.title) +
            '</h1><p class="meta">' +
            h(c.topic) +
            " · " +
            (c.demo ? "Updated " : "Source review ") +
            date(c.verified_at || c.updated_at) +
            '</p><div class="actions">' +
            saveButton("cases", c.id) +
            saveButton("follows", c.id) +
            '<a class="soft-button case-listen" href="/studio/podcast?source=case:' + encodeURIComponent(c.id) + '">Make a podcast</a>' +
            '</div></div>' + (c.demo && c.id === "blackwater-ledger" ? '<figure class="jacket-art"><img src="' + art("ledger") + '" alt="An open ledger on an archive desk" width="1200" height="800"><figcaption>Editorial illustration</figcaption></figure>' : '<div class="file-imprint" aria-hidden="true">' + icon("folder") + '</div>') + '</header>' +
            (c.people?.length
                ? '<section class="case-section"><h2>Last documented status by participant</h2>' +
                    c.people
                        .map((p) => "<p>" +
                        h(p.person) +
                        " · " +
                        h(p.stage) +
                        " · " +
                        date(p.date) +
                        "</p>")
                        .join("") +
                    "</section>"
                : "") +
            (c.demo
                ? '<p class="demo-note">' +
                    icon("file") +
                    "A fictional training dossier. All linked demo records were written for this edition.</p>"
                : "") +
            '<section class="case-section"><h2>Case brief</h2><dl class="summary"><dt>' +
            t.what +
            "</dt><dd>" +
            h(c.happened) +
            "</dd><dt>" +
            t.evidence +
            "</dt><dd>" +
            h(c.evidence) +
            "</dd><dt>" +
            t.unknowns +
            "</dt><dd>" +
            h(c.unknowns) +
            '</dd></dl></section><section class="case-section"><h2>Timeline</h2><p class="meta">' +
            h(c.court) +
            " · " +
            h(c.docket) +
            '</p><ol class="timeline">' +
            c.events
                .map((e) => '<li><div class="kicker-row"><time>' +
                date(e.date) +
                '</time><span class="stage">' +
                h(e.stage) +
                "</span></div><h3>" +
                h(e.title) +
                "</h3>" +
                (e.person ? '<p class="meta">' + h(e.person) + "</p>" : "") +
                "<p>" +
                h(e.detail) +
                '</p><ul class="sources">' +
                e.sources
                    .map((s) => '<li><a href="' +
                    h(s.url) +
                    '" target="_blank" rel="noopener noreferrer">' +
                    icon("link") +
                    h(s.title) +
                    "</a><small>" +
                    h(s.publisher) +
                    (s.published_at ? " · " + date(s.published_at, true) : "") +
                    "</small></li>")
                    .join("") +
                "</ul></li>")
                .join("") +
            "</ol></section>" +
            (c.corrections.length
                ? '<section class="case-section"><h2>Corrections & changes</h2>' +
                    c.corrections
                        .map((x) => "<p><time>" + date(x.date) + "</time> · " + h(x.note) + "</p>")
                        .join("") +
                    "</section>"
                : "") +
            workbookLink("case") + "</div>";
    bindSaves();
}
export function brief(d) {
    title(t.brief);
    const i = d.issue;
    main.innerHTML =
        '<div class="reading-wrap"><div class="page-intro"><p class="eyebrow">' +
            icon("news") +
            " " +
            (i
                ? "ISSUE Nº " + h(i.id) + " / " + date(i.date).toUpperCase()
                : "THE NEWS DESK") +
            "</p><h1>Weekly Brief</h1><p>" +
            h(i
                ? (i.demo ? "Demo issue · " : "") + i.title
                : "The next dispatch is in preparation.") +
            "</p></div>" +
            (i?.entries.length
                ? i.entries
                    .map((e) => '<article class="brief-entry"><div class="kicker-row">' +
                    tag(label(e), "blue") +
                    '<span class="meta">' +
                    date(e.date, true) +
                    " · " +
                    h(e.stage) +
                    '</span></div><h2><a href="' +
                    pathFor("case", e.case_id) +
                    '">' +
                    h(e.caseTitle) +
                    '</a></h2><dl class="summary"><dt>' +
                    t.what +
                    "</dt><dd>" +
                    h(e.summary) +
                    "</dd><dt>" +
                    t.evidence +
                    "</dt><dd>" +
                    h(e.evidence) +
                    "</dd><dt>" +
                    t.unknowns +
                    "</dt><dd>" +
                    h(e.unknowns) +
                    "</dd></dl>" +
                    sectionLink(pathFor("case", e.case_id), "Open dossier") +
                    ' · <a class="section-link" href="' +
                    h(e.source.url) +
                    '" target="_blank" rel="noopener noreferrer">Source record</a></article>')
                    .join("")
                : empty("No published updates", "Check back with the next edition.")) +
            workbookLink("brief") + "</div>";
}
export function saved(d) {
    title(t.saved);
    const stories = d.stories.filter((x) => has("stories", x.id)), cases = d.cases.filter((x) => has("cases", x.id)), follow = d.cases.filter((x) => has("follows", x.id));
    main.innerHTML =
        '<header class="page-intro"><h1>Reading list</h1><p>Saved on this device.</p></header><section class="private-shelf" id="private-sessions"></section>' +
            (stories.length
                ? '<section class="saved-section"><h2>Stories</h2>' +
                    stories.map(libraryRow).join("") +
                    "</section>"
                : "") +
            (cases.length
                ? '<section class="saved-section"><h2>Dossiers</h2>' +
                    caseList(cases) +
                    "</section>"
                : "") +
            (follow.length
                ? '<section class="saved-section"><h2>Following</h2>' +
                    caseList(follow) +
                    "</section>"
                : "") +
            (!stories.length && !cases.length && !follow.length
                ? '<section class="list-empty"><p>Save a story or follow a case to find it here.</p><div class="actions">' +
                    sectionLink("/fiction", "Browse fiction") +
                    sectionLink("/cases", "Explore case files") +
                    "</div></section>"
                : "");
    void showNightList(document.getElementById("private-sessions"));
    bindSaves(() => saved(d));
}
