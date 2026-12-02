import { api, h, main, title } from "../../common.js";
import { hosted, itemUrl } from "../../public-edition.js";
import { episode, nights } from "../../night-store.js";
let conn;
function database() {
    return conn ||= new Promise((resolve, reject) => {
        const req = indexedDB.open("217-case-desk", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("files", { keyPath: "id" });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}
export async function personalCase(id) {
    const db = await database();
    return new Promise((ok, fail) => { const r = db.transaction("files").objectStore("files").get(id); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
}
export async function allCases() {
    const db = await database();
    return new Promise((ok, fail) => { const r = db.transaction("files").objectStore("files").getAll(); r.onsuccess = () => ok(r.result.sort((a, b) => b.updated - a.updated)); r.onerror = () => fail(r.error); });
}
async function change(id, edit) {
    const db = await database();
    return new Promise((ok, fail) => {
        const tx = db.transaction("files", "readwrite"), store = tx.objectStore("files"), get = store.get(id);
        get.onsuccess = () => { try {
            const f = edit(get.result);
            f.updated = Date.now();
            store.put(f);
        }
        catch (e) {
            tx.abort();
            fail(e);
        } };
        tx.oncomplete = () => ok();
        tx.onabort = tx.onerror = () => fail(tx.error);
    });
}
async function readCover(file) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)
        throw Error("Choose a JPEG, PNG or WebP up to 5 MB.");
    const image = await createImageBitmap(file);
    try {
        const factor = Math.min(1, 1400 / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * factor));
        canvas.height = Math.max(1, Math.round(image.height * factor));
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#e7dfca";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/jpeg", .86);
    }
    finally {
        image.close();
    }
}
export function fileEpisode(id, recording) {
    return change(id, f => {
        if (!f)
            throw Error("This case is unavailable.");
        if (!f.episodes.includes(recording))
            f.episodes.push(recording);
        return f;
    });
}
export async function caseDesk(id = "") {
    title("My desk");
    main.className = "studio-page";
    const params = new URLSearchParams(location.search);
    const attach = params.get("episode") || "";
    const item = attach ? await episode(attach) : undefined;
    const err = (e) => { main.querySelector("[role=status]").textContent = e.message; };
    if (!id) {
        const cases = await allCases();
        main.innerHTML = `<section class="studio-wrap desk-sheet"><h1>My desk</h1>
    <p>${item ? "Choose a case for “" + h(item.title) + "”." : "Keep your investigation notes, story ideas and recordings together on this device."}</p>
    ${cases.map(f => `<a class="desk-row" href="${itemUrl("desk", f.id, item ? { episode: attach } : {})}"><small>${f.kind === "fiction" ? "Horror project" : "Personal investigation"}</small><strong>${h(f.title)}</strong><span>${f.episodes.length} recordings</span></a>`).join("")}
    <form id="new-case"><h2>Open a case</h2><label>Case name<input name="title" required maxlength="100" placeholder="Give your case a name" value="${h((params.get("name") || "").slice(0, 100))}"></label>
    <label>Case type<select name="kind"><option value="investigation">Personal investigation</option><option value="fiction">Horror project</option></select></label><button class="ink-action">Create case</button></form>
    <div class="actions"><a href="/saved">Reading list</a>${hosted ? "" : '<a href="/studio/minutes">Studio minutes</a>'}<a href="/desk/profile">My profile</a></div><p role="status"></p></section>`;
        const form = main.querySelector("form");
        form.onsubmit = async (e) => {
            e.preventDefault();
            const d = new FormData(form), name = String(d.get("title")).trim();
            if (!name)
                return err(Error("Enter a case name."));
            const key = crypto.randomUUID();
            const button = form.querySelector("button");
            button.disabled = true;
            try {
                await change(key, () => ({ id: key, title: name, kind: d.get("kind") === "fiction" ? "fiction" : "investigation", notes: "", sources: [], episodes: item ? [attach] : [], updated: 0 }));
                location.assign(itemUrl("desk", key));
            }
            catch (e) {
                err(e);
                button.disabled = false;
            }
        };
        return;
    }
    const f = await personalCase(id);
    if (!f) {
        main.innerHTML = '<section class="studio-wrap"><h1>Case unavailable</h1><a href="/desk">Open my desk</a></section>';
        return;
    }
    title(f.title);
    const saved = await nights();
    const attached = saved.filter(e => f.episodes.includes(e.id)), available = saved.filter(e => !f.episodes.includes(e.id));
    main.innerHTML = `<section class="studio-wrap desk-sheet"><a href="/desk" class="back">My desk</a><small>${f.kind === "fiction" ? "Fiction · horror project" : "Personal investigation · unverified notes"}</small><h1>${h(f.title)}</h1>
    ${item && !f.episodes.includes(attach) ? `<button id="attach-now" class="ink-action">File “${h(item.title)}” here</button>` : ""}
    ${f.cover ? `<img class="desk-cover" src="${h(f.cover)}" alt="Personal case artwork">` : ""}
    <details class="export-box"><summary>Find an archive photograph</summary><form id="photo-search"><label>Photo subject<input name="q" placeholder="Place, building or subject" required minlength="2" maxlength="120"></label><button class="soft-button">${hosted ? "Search reviewed photos" : "Search Openverse"}</button></form><div class="photo-enclosures" id="photo-results" aria-live="polite"></div></details>
    ${f.photo ? `<figure class="photo-enclosures"><img class="desk-cover" src="${h(f.photo.src)}" alt="${h(f.photo.caption)}"><figcaption>${h(f.photo.caption)} · <a href="${h(f.photo.page)}">${h(f.photo.creator)}</a> · <a href="${h(f.photo.licenseUrl)}">${h(f.photo.license)}</a></figcaption></figure>` : ""}
    <form id="case-notes"><label>Case name<input name="title" required maxlength="100" value="${h(f.title)}"></label>
    <label>Field notes<textarea name="notes" rows="5" maxlength="6500" placeholder="${f.kind === "fiction" ? "Where does your story begin?" : "What do you know? What remains open?"}">${h(f.notes)}</textarea></label>
    <details><summary>Cover artwork</summary><label>Add your own image<input name="cover" type="file" accept="image/jpeg,image/png,image/webp"></label>${f.cover ? '<label><input type="checkbox" name="remove-cover"> Remove current cover</label>' : ""}</details>
    <label>Source links <small>One https:// link per line</small><textarea name="sources" rows="2">${h(f.sources.map(s => s.url).join("\n"))}</textarea></label>
    <div class="actions"><button class="soft-button" value="save">Save notes</button><button class="ink-action" value="record">Make an episode</button></div></form>
    ${f.sources.length ? `<h2>Sources</h2>${f.sources.map(s => `<a class="section-link" target="_blank" rel="noopener noreferrer" href="${h(s.url)}">${h(s.title)}</a>`).join(" ")}` : ""}
    <h2>Recordings</h2>${attached.length ? attached.map(e => `<div class="desk-record"><a href="${itemUrl("listen", e.id, { case: id })}">${h(e.title)}</a><button class="text-button" data-remove="${h(e.id)}" aria-label="Unfile ${h(e.title)}">Unfile</button></div>`).join("") : "<p>Your filed episodes will appear here.</p>"}
    ${available.length ? `<form id="existing-record"><label>File a recording<select name="record">${available.map(e => `<option value="${h(e.id)}">${h(e.title)}</option>`).join("")}</select></label><button class="soft-button">Add recording</button></form>` : ""}
    <p role="status"></p></section>`;
    const searchForm = main.querySelector("#photo-search");
    searchForm.onsubmit = async (ev) => {
        ev.preventDefault();
        const submit = searchForm.querySelector("button"), slot = main.querySelector("#photo-results");
        submit.disabled = true;
        slot.textContent = "Searching licensed photographs…";
        try {
            const result = await api("/api/photos/search", { q: new FormData(searchForm).get("q"), live: true });
            const notice = result.status === "offline" ? "Photo service unavailable. Showing reviewed matches saved here." : result.status === "restricted" ? "Choose an all-ages place or subject." : "";
            slot.innerHTML = h(notice) + (result.photos.length ? result.photos.map((p, i) => `<figure><img src="${h(p.src)}" alt="${h(p.caption)}"><figcaption>${h(p.caption)} · <a href="${h(p.page)}">${h(p.creator)}</a> · <a href="${h(p.licenseUrl)}">${h(p.license)}</a></figcaption><button data-pick="${i}" class="soft-button">Use this photograph</button></figure>`).join("") : "<p>No reviewed photographs for this search yet.</p>");
            slot.querySelectorAll("[data-pick]").forEach(b => b.onclick = async () => { try {
                await change(id, c => ({ ...c, photo: result.photos[Number(b.dataset.pick)] }));
                b.textContent = "Filed";
                b.disabled = true;
            }
            catch (e) {
                err(e);
            } });
        }
        catch (e) {
            slot.textContent = e.message;
        }
        finally {
            submit.disabled = false;
        }
    };
    const notes = main.querySelector("#case-notes");
    notes.onsubmit = async (event) => {
        event.preventDefault();
        try {
            const record = event.submitter?.value === "record", data = new FormData(notes);
            const name = String(data.get("title")).trim(), copy = String(data.get("notes")).trim();
            if (!name || record && !copy)
                throw Error(record ? "Add notes to narrate and give the case a name." : "Enter a case name.");
            const links = [...new Set(String(data.get("sources")).split(/\r?\n/).map(s => s.trim()).filter(Boolean))];
            const sources = links.map(s => { let u; try {
                u = new URL(s);
            }
            catch {
                throw Error("Use a full https:// source link.");
            } if (u.protocol !== "https:" || u.username || u.password)
                throw Error("Use a public https:// source link."); return { title: u.hostname + " · " + u.pathname, url: u.href }; });
            const file = data.get("cover");
            const cover = file instanceof File && file.size ? await readCover(file) : undefined;
            await change(id, current => ({ ...current, title: name, notes: copy, sources, cover: cover ?? (data.has("remove-cover") ? undefined : current?.cover) }));
            if (record)
                location.assign("/studio/podcast?project=" + id);
            else {
                await caseDesk(id);
                main.querySelector("[role=status]").textContent = "Notes saved.";
            }
        }
        catch (e) {
            err(e);
        }
    };
    const file = async (rec) => { try {
        await fileEpisode(id, rec);
        location.assign(itemUrl("desk", id));
    }
    catch (e) {
        err(e);
    } };
    const action = main.querySelector("#attach-now");
    if (action)
        action.onclick = () => void file(attach);
    const add = main.querySelector("#existing-record");
    if (add)
        add.onsubmit = e => { e.preventDefault(); void file(String(new FormData(add).get("record"))); };
    main.querySelectorAll("[data-remove]").forEach(b => b.onclick = async () => { try {
        await change(id, c => ({ ...c, episodes: c.episodes.filter(key => key !== b.dataset.remove) }));
        await caseDesk(id);
    }
    catch (e) {
        err(e);
    } });
}
