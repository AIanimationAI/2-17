import { api, main, h, t, title, HttpError, icon, tag, label, opts, empty, date, } from "../../common.js";
let desk, notice = "", sequence = 0;
const val = (f) => Object.fromEntries(new FormData(f).entries());
function field(name, text, v = "", type = "text", required = true) {
    return ("<label>" +
        h(text) +
        '<input name="' +
        h(name) +
        '" type="' +
        type +
        '" value="' +
        h(v) +
        '" ' +
        (required ? "required" : "") +
        "></label>");
}
function area(name, text, v = "") {
    return ("<label>" +
        h(text) +
        '<textarea name="' +
        h(name) +
        '" rows="3" maxlength="1200" required>' +
        h(v) +
        "</textarea></label>");
}
const select = (name, text, values, v = "") => "<label>" +
    h(text) +
    '<select name="' +
    name +
    '">' +
    opts(values, v) +
    "</select></label>";
const button = (s) => '<button class="primary" type="submit">' + h(s) + "</button>";
function details(c) {
    return (field("title", "Dossier title", c.title) +
        '<div class="field-grid">' +
        field("court", "Court or jurisdiction", c.court) +
        field("docket", "Case number / file reference", c.docket) +
        select("topic", "Topic", desk.topics, c.topic) +
        select("stage", "Current legal status", desk.stages, c.stage) +
        "</div>" +
        area("happened", t.what, c.happened) +
        area("evidence", t.evidence, c.evidence) +
        area("unknowns", t.unknowns, c.unknowns));
}
function eventFields(e) {
    return ('<div class="field-grid">' +
        field("date", "Event date", e?.date || "", "date") +
        select("event_stage", "Event status", desk.stages, e?.stage) +
        "</div>" +
        field("person", "Participant (if applicable)", e?.person, "text", false) +
        field("reference", "Distinct event reference (if needed)", e?.reference, "text", false) +
        field("event_title", "Event title", e?.title) +
        area("detail", "Event description", e?.detail));
}
function eventBody(b) {
    return {
        person: b.person,
        reference: b.reference,
        date: b.date,
        title: b.event_title,
        stage: b.event_stage,
        detail: b.detail,
    };
}
function heading(heading) {
    return ('<div class="editor-heading"><div><h1>' +
        h(heading) +
        '</h1></div><button class="soft-button" id="logout">Sign out</button></div><div id="feedback" class="feedback" role="status">' +
        h(notice) +
        "</div>");
}
function message(s, error = false) {
    const out = document.getElementById("feedback");
    if (out) {
        out.className = "feedback" + (error ? " error" : "");
        out.textContent = s;
        if (error)
            out.scrollIntoView({ block: "center" });
    }
}
function route(path) {
    if (location.hash === "#" + path)
        void render();
    else
        location.hash = path;
}
function binding(what, fn) {
    const form = document.getElementById(what);
    if (!form)
        return;
    form.onsubmit = async (e) => {
        e.preventDefault();
        const b = val(form), btn = form.querySelector('button[type="submit"]');
        if (btn)
            btn.disabled = true;
        message("Saving…");
        try {
            await fn(b);
        }
        catch (err) {
            if (what !== "login" && err instanceof HttpError && err.status === 401)
                login();
            message(err.message, true);
        }
        finally {
            if (btn)
                btn.disabled = false;
        }
    };
}
function login() {
    main.innerHTML =
        '<section class="login"><h1>Editor desk</h1><p>Sign in to review sources and publish dossiers.</p><div id="feedback" class="feedback" role="alert"></div><form id="login">' +
            field("password", "Editor password", "", "password") +
            button("Sign in") +
            '</form><p class="login-help">On this computer, run <code>npm run admin:password</code> in the project folder to see the local password.</p></section>';
    main.querySelector("input").autocomplete = "current-password";
    binding("login", async (b) => {
        await api("/api/login", b);
        notice = "";
        await render();
    });
}
function dashboard() {
    const queued = desk.items.filter((s) => s.status === "queued");
    queueMicrotask(() => main.querySelectorAll("[data-photo]").forEach(b => b.onclick = async () => {
        try {
            await api("/api/admin/photo-review", { id: b.dataset.photo, decision: b.value });
            await render();
        }
        catch (err) {
            main.querySelector("#feedback").textContent = err.message;
        }
    }));
    main.innerHTML =
        heading("Editor desk") +
            (desk.photographs?.length ? `<details class="panel"><summary>Photo review (${desk.photographs.length})</summary><p>Check the original licence and the preview. Approve only all-ages, non-graphic context photographs.</p>${desk.photographs.map(p => `<article><strong>${h(p.title)}</strong> · ${h(p.creator)} · ${h(p.license)} <a href="${h(p.page)}" target="_blank" rel="noopener noreferrer">Original</a> · <a href="/api/admin/photo-preview/${p.id}" target="_blank" rel="noopener noreferrer">Inspect preview</a> <button class="soft-button" data-photo="${p.id}" value="approve">Approve photo</button> <button class="text-button" data-photo="${p.id}" value="reject">Reject</button></article>`).join("")}</details>` : "") +
            '<div class="admin-actions"><button class="soft-button" data-import="fixture">Import fixture feeds</button><button class="soft-button" data-import="live">Import official feeds</button><a class="soft-button" href="#manual">Add source link</a><a class="soft-button" href="#new">New draft</a></div><div class="admin-grid"><section class="panel"><h2>Source queue <small>' +
            queued.length +
            '</small></h2><label>Show sources<select id="source-filter"><option value="queued">Awaiting review</option><option value="linked">Linked to events</option><option value="all">All sources</option></select></label><div id="queue"></div></section><section class="panel"><h2>Dossiers</h2>' +
            desk.cases
                .map((c) => '<a class="desk-item" href="#case/' +
                h(c.id) +
                '"><strong>' +
                h(c.title) +
                "</strong><small>" +
                label(c) +
                " · " +
                h(c.state.replace("_", " ")) +
                (c.live && c.state !== "published"
                    ? " · earlier revision live"
                    : "") +
                "</small></a>")
                .join("") +
            "</section></div>" +
            '<details class="panel workbook-report"><summary>Workbook interest · last 7 days</summary><p>Page opens and PDF requests, including repeat visits. Counts reset from this view after seven UTC dates.</p>' +
            (desk.workbook.length ? '<table><thead><tr><th>Channel</th><th>Page opens</th><th>PDF requests</th></tr></thead><tbody>' +
                desk.workbook.map((r) => '<tr><td>' + h(r.channel) + '</td><td>' + r.offers + '</td><td>' + r.samples + '</td></tr>').join("") + "</tbody></table>" : "<p>No requests in this period.</p>") +
            "</details>";
    const filter = document.getElementById("source-filter");
    const list = () => {
        const items = desk.items.filter((s) => filter.value === "all" || s.status === filter.value);
        document.getElementById("queue").innerHTML =
            items
                .map((s) => '<a class="desk-item" href="#source/' +
                h(s.id) +
                '"><strong>' +
                h(s.title) +
                "</strong><small>" +
                h(s.publisher) +
                " · " +
                h(s.status) +
                "</small></a>")
                .join("") ||
                empty("Queue is clear", "Import a feed or add a source link.");
    };
    filter.onchange = list;
    list();
    const imports = Array.from(main.querySelectorAll("[data-import]"));
    imports.forEach((btn) => (btn.onclick = async () => {
        imports.forEach((b) => (b.disabled = true));
        message("Reading feeds…");
        try {
            const result = await api("/api/admin/import", { mode: btn.dataset.import });
            notice = result
                .map((r) => r.feed.toUpperCase() +
                " — " +
                (r.ok
                    ? r.added +
                        " new, " +
                        r.duplicate +
                        " duplicates, " +
                        r.skipped +
                        " outside scope"
                    : r.error))
                .join(" / ");
            await render();
        }
        catch (e) {
            message(e.message, true);
        }
        finally {
            imports.forEach((b) => (b.disabled = false));
        }
    }));
}
const deskBack = '<a href="#desk" class="back">' + icon("chevron") + "Source queue</a>";
function manual() {
    main.innerHTML =
        heading("Add source link") +
            deskBack +
            '<form id="manual" class="panel edit-form"><label>Publisher<select name="source_id"><option value="fbi">Federal Bureau of Investigation</option><option value="usao">U.S. Attorney’s Office, Southern District of New York</option><option value="courtlistener">CourtListener · public court records</option></select></label>' +
            field("url", "Primary source URL", "", "url") +
            field("title", "Source title") +
            field("published_at", "Publication date", "", "date") +
            '<div class="field-grid">' +
            field("court", "Court (if known)", "", "text", false) +
            field("docket", "Case number (if known)", "", "text", false) +
            "</div>" +
            button("Add to queue") +
            "</form>";
    binding("manual", async (b) => {
        const r = await api("/api/admin/source", b);
        notice = r.added
            ? "Source added to queue."
            : "This source is already in the archive.";
        route("desk");
    });
}
function sourceCard(s) {
    return ('<section class="panel source-preview"><div class="kicker-row">' +
        tag(s.demo ? t.demo : "PRIMARY SOURCE", "blue") +
        tag(s.status) +
        "</div><h2>" +
        h(s.title) +
        "</h2><p>" +
        h(s.publisher) +
        '</p><dl class="source-data"><dt>Published</dt><dd>' +
        h(s.published_at ? date(s.published_at) : "Date unavailable") +
        "</dd><dt>Imported</dt><dd>" +
        h(s.imported_at) +
        "</dd><dt>Original ID</dt><dd>" +
        h(s.external_id) +
        "</dd><dt>Reference</dt><dd>" +
        h([s.court, s.docket].filter(Boolean).join(" · ") || "Unspecified") +
        "</dd></dl>" +
        (s.fixture_text ? "<p>" + h(s.fixture_text) + "</p>" : "") +
        '<a class="section-link" target="_blank" rel="noopener noreferrer" href="' +
        h(s.url) +
        '">Open source record ' +
        icon("link") +
        "</a></section>");
}
async function sourceView(id, token) {
    const { item: s, matches } = await api("/api/admin/source/" + encodeURIComponent(id));
    if (token !== sequence)
        return;
    const available = desk.cases.filter((c) => c.demo === s.demo);
    main.innerHTML =
        heading("Review source") +
            deskBack +
            sourceCard(s) +
            '<div class="panel edit-form"><h2>Link to a dossier</h2><p>' +
            h(matches.length
                ? "Matching court and case number: " +
                    matches.map((c) => c.title).join(", ") +
                    ". Confirm the connection before linking."
                : "No exact court and case-number match. Select a dossier after checking the record.") +
            "</p>" +
            (available.length
                ? '<form id="choose"><label>Dossier<select name="case_id" required><option value="">Choose dossier</option>' +
                    available
                        .map((c) => '<option value="' + h(c.id) + '">' + h(c.title) + "</option>")
                        .join("") +
                    "</select></label>" +
                    button("Choose event") +
                    "</form>"
                : "") +
            '<p><a class="section-link" href="#new/' +
            h(s.id) +
            '">Create a draft from this source</a></p></div>';
    main
        .querySelector(".source-preview")
        .insertAdjacentHTML("beforeend", '<details><summary>Record court and case number</summary><form id="reference">' +
        field("court", "Court or jurisdiction", s.court, "text", false) +
        field("docket", "Case number", s.docket, "text", false) +
        button("Update match suggestions") +
        "</form></details>");
    binding("reference", async (b) => {
        await api("/api/admin/source/" + encodeURIComponent(id), b);
        notice = "Source reference updated.";
        await render();
    });
    binding("choose", async (b) => route("attach/" + b.case_id + "/" + s.id));
}
function create(s) {
    main.innerHTML =
        heading("New dossier") +
            deskBack +
            '<form id="create" class="panel edit-form">' +
            (s
                ? "<p>" + tag(label(s), "blue") + " Source · " + h(s.title) + "</p>"
                : '<label>Classification<select name="classification"><option value="demo">DEMO / FICTIONAL</option><option value="real">REAL CASE</option></select></label>') +
            details({ court: s?.court, docket: s?.docket }) +
            (s ? "<h2>First timeline event</h2>" + eventFields() : "") +
            button("Create draft") +
            "</form>";
    binding("create", async (b) => {
        const c = await api("/api/admin/case", {
            ...b,
            demo: b.classification === "demo",
            item_id: s?.id,
            event: s ? eventBody(b) : undefined,
        });
        notice = "Draft saved.";
        route("case/" + c.id);
    });
}
async function caseView(id, itemId, token) {
    const c = await api("/api/admin/case/" + encodeURIComponent(id));
    if (token !== sequence)
        return;
    const s = desk.items.find((i) => i.id === itemId);
    const edit = async (action, b = {}) => {
        await api("/api/admin/case/" + encodeURIComponent(id), {
            ...b,
            action,
            revision: c.revision,
        });
        notice =
            {
                publish: "Dossier is public.",
                withdraw: "Dossier withdrawn.",
                review: "Draft is ready for manual review.",
            }[action] || "Draft updated.";
        route("case/" + id);
    };
    if (s) {
        main.innerHTML =
            heading("Attach source") +
                deskBack +
                sourceCard(s) +
                '<section class="panel edit-form"><h2>' +
                h(c.title) +
                "</h2>" +
                (c.events.length
                    ? '<form id="attach"><label>Corroborate an existing event<select name="event_id">' +
                        c.events
                            .map((e) => '<option value="' + h(e.id) + '">' + h(e.title) + "</option>")
                            .join("") +
                        "</select></label>" +
                        button("Link source to event") +
                        "</form>"
                    : "") +
                '<form id="event"><h3>Add a new event</h3>' +
                eventFields() +
                button("Add sourced event") +
                "</form></section>";
        binding("attach", (b) => edit("attach", { event_id: b.event_id, item_id: s.id }));
        binding("event", (b) => edit("event", { ...eventBody(b), item_id: s.id }));
        return;
    }
    main.innerHTML =
        heading(c.title) +
            deskBack +
            '<div class="kicker-row">' +
            tag(label(c), "blue") +
            tag(c.state.replace("_", " ")) +
            (c.live
                ? '<a class="section-link" href="/case/' +
                    h(id) +
                    '">Open published revision</a>'
                : "") +
            '</div><div class="admin-grid"><section class="panel"><h2>Editorial copy</h2><form id="edit">' +
            details(c) +
            button("Save draft changes") +
            '</form></section><section class="panel"><h2>Event sources</h2>' +
            (c.events
                .map((e) => '<div class="review-event"><span class="meta">' +
                date(e.date, true) +
                " · " +
                h(e.stage) +
                (e.person ? " · " + h(e.person) : "") +
                "</span><h3>" +
                h(e.title) +
                "</h3><p>" +
                h(e.detail) +
                "</p>" +
                e.sources
                    .map((s) => '<a class="desk-item" target="_blank" rel="noopener noreferrer" href="' +
                    h(s.url) +
                    '">' +
                    h(s.title) +
                    " " +
                    icon("link") +
                    "</a>")
                    .join("") +
                "</div>")
                .join("") || "<p>No events linked yet.</p>") +
            '<form id="pick"><label>Attach a source<select name="item" required><option value="">Choose source</option>' +
            desk.items
                .filter((s) => s.demo === c.demo)
                .map((s) => '<option value="' + h(s.id) + '">' + h(s.title) + "</option>")
                .join("") +
            "</select></label>" +
            button("Choose event") +
            '</form></section></div><section class="panel edit-form"><h2>Publication</h2>' +
            (c.state === "draft"
                ? '<p>Check the timeline and evidence, then send this revision for manual approval.</p><form id="review">' +
                    button("Send for review") +
                    "</form>"
                : "") +
            (c.state === "in_review"
                ? '<form id="publish"><label class="checkbox"><input name="approved" type="checkbox" required><span>I checked every source and legal status, and removed addresses, identifying details about minors, graphic content and unverified claims. I approve this revision for publication.</span></label>' +
                    (c.live || c.corrections.length
                        ? area("note", "Public change note")
                        : "") +
                    (c.demo
                        ? ""
                        : '<label>Weekly Brief<select name="brief_event"><option value="">Dossier only</option>' +
                            c.events
                                .filter((e) => {
                                const age = Date.parse(new Date().toISOString().slice(0, 10)) -
                                    Date.parse(e.date);
                                return age >= 0 && age < 7 * 86400000;
                            })
                                .map((e) => '<option value="' + h(e.id) + '">' + h(e.title) + "</option>")
                                .join("") +
                            "</select></label>") +
                    button("Approve and publish") +
                    "</form>"
                : "") +
            (c.live
                ? '<details><summary>Withdraw publication</summary><form id="withdraw">' +
                    area("note", "Reason for withdrawal") +
                    button("Withdraw dossier") +
                    "</form></details>"
                : "") +
            "</section>" +
            (c.corrections.length
                ? '<section class="panel"><h2>Change log</h2>' +
                    c.corrections
                        .map((x) => "<p>" +
                        date(x.date) +
                        " · " +
                        h(x.action) +
                        " · " +
                        h(x.note) +
                        "</p>")
                        .join("") +
                    "</section>"
                : "");
    binding("edit", (b) => edit("edit", b));
    binding("pick", async (b) => route("attach/" + id + "/" + b.item));
    binding("review", () => edit("review"));
    binding("publish", (b) => edit("publish", {
        approved: b.approved === "on",
        note: b.note,
        brief_event: b.brief_event,
    }));
    binding("withdraw", (b) => edit("withdraw", { note: b.note }));
    main.querySelectorAll(".review-event").forEach((el, i) => {
        const event = c.events[i];
        el.insertAdjacentHTML("beforeend", '<details><summary>Revise event</summary><form id="edit-event-' +
            i +
            '">' +
            eventFields(event) +
            button("Save event changes") +
            "</form>" +
            (event.sources.length
                ? '<form id="unlink-' +
                    i +
                    '"><label>Source to unlink<select name="item_id">' +
                    event.sources
                        .map((s) => '<option value="' + h(s.id) + '">' + h(s.title) + "</option>")
                        .join("") +
                    "</select></label>" +
                    button("Unlink from draft") +
                    "</form>"
                : "") +
            '<form id="remove-' +
            i +
            '"><label class="checkbox"><input type="checkbox" required>Remove this event from the working draft</label>' +
            button("Remove event") +
            "</form></details>");
        binding("edit-event-" + i, (b) => edit("edit_event", { ...eventBody(b), event_id: event.id }));
        binding("unlink-" + i, (b) => edit("detach", { event_id: event.id, item_id: b.item_id }));
        binding("remove-" + i, () => edit("remove_event", { event_id: event.id }));
    });
}
async function render() {
    const token = ++sequence;
    try {
        const result = await api("/api/admin/desk");
        if (token !== sequence)
            return;
        desk = result;
        const [view, id, sid] = location.hash.slice(1).split("/");
        if (view === "manual")
            manual();
        else if (view === "source")
            await sourceView(id, token);
        else if (view === "new")
            create(desk.items.find((s) => s.id === id));
        else if (view === "case" || view === "attach")
            await caseView(id, sid, token);
        else
            dashboard();
        if (token !== sequence)
            return;
        notice = "";
        const logout = document.getElementById("logout");
        if (logout)
            logout.onclick = async () => {
                try {
                    await api("/api/admin/logout", {});
                    history.replaceState(null, "", "/admin");
                    login();
                }
                catch (e) {
                    message(e.message, true);
                }
            };
        window.scrollTo(0, 0);
    }
    catch (e) {
        if (e instanceof HttpError && e.status === 401) {
            login();
            return;
        }
        main.innerHTML =
            heading("Editor desk") +
                deskBack +
                '<p role="alert">' +
                h(e.message) +
                '</p><button class="soft-button" id="again">Try again</button>';
        document.getElementById("again").onclick = () => void render();
    }
}
export async function admin() {
    title(t.desk);
    window.addEventListener("hashchange", () => void render());
    await render();
}
