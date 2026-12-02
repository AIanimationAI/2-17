import { itemUrl } from "../../public-edition.js";
import { art, back, h, main, title } from "../../common.js";
import { nights } from "../../night-store.js";
import { isPodcast } from "./podcast-board.js";
import { boothPortrait, listenerProfile, playbackSpeeds, saveProfile, validRate } from "../../profile-settings.js";
async function resizePortrait(file) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
        throw new Error("Choose a JPG, PNG or WebP under 8 MB.");
    }
    const img = await createImageBitmap(file);
    try {
        const crop = Math.min(img.width, img.height);
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = Math.min(crop, 384);
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#e7ddc8";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, (img.width - crop) / 2, (img.height - crop) / 2, crop, crop, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/jpeg", .86);
    }
    finally {
        img.close();
    }
}
async function showBoards(slot) {
    slot.textContent = "Opening your boards…";
    try {
        const items = (await nights()).filter(isPodcast);
        slot.innerHTML = items.length ? `<ul class="profile-board-list">${items.map(e => {
            const photo = e.photos?.[0]?.src || e.board?.pins.episode?.image || art(e.art);
            return `<li><a href="${itemUrl("listen", e.id)}#episode-board"><img loading="lazy" src="${h(photo)}" alt=""><span>
        <small>${h(e.label)} · ${h(new Date(e.created).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }))}</small>
        <strong>${h(e.title)}</strong></span><span aria-hidden="true">↗</span></a></li>`;
        }).join("")}</ul>` : '<p>Your first board will appear here when you make a podcast.</p><a class="section-link" href="/studio/podcast">Make a podcast</a>';
    }
    catch {
        slot.innerHTML = '<p>Your boards could not be loaded.</p><button class="soft-button" type="button">Try again</button>';
        slot.querySelector("button").onclick = () => void showBoards(slot);
    }
}
export function profile() {
    title("My profile");
    main.className = "profile-page";
    main.innerHTML = `<article class="profile-sheet">${back("/", "Back to the board")}
    <header><h1>My profile</h1><p>Your portrait and listening preferences stay in this browser.</p></header>
    <section class="profile-boards" id="boards"><h2>My boards</h2><p>Each podcast keeps its case board in this browser.</p><div data-profile-boards aria-live="polite"></div></section>
    <form id="listener-settings">
      <section class="identity-fields" aria-label="Profile details">
        <div class="profile-print"><img id="profile-portrait" alt="Current profile portrait" width="160" height="160"></div>
        <div class="identity-inputs">
          <label for="listener-name">Display name</label>
          <input id="listener-name" type="text" maxlength="48" autocomplete="nickname" placeholder="Your name">
          <div class="portrait-actions">
            <button type="button" class="section-link" id="choose-portrait">Choose photo</button>
            <input id="portrait-file" type="file" accept="image/jpeg,image/png,image/webp" hidden>
            <button type="button" class="section-link" id="remove-portrait" hidden>Use original</button>
          </div>
        </div>
      </section>
      <fieldset class="profile-listening"><legend>Listening preferences</legend>
        <label>Default narrator<select id="preferred-voice"><option value="warm">Warm voice</option><option value="low">Low voice</option></select></label>
        <label>Playback speed<select id="preferred-rate">${playbackSpeeds.map(rate => `<option value="${rate}">${rate}×</option>`).join("")}</select></label>
        <label class="profile-check"><input type="checkbox" id="preferred-dim">Dim the screen when I open an episode</label>
      </fieldset>
      <div class="profile-save"><button type="submit" class="ink-action">Save changes</button><span role="status" id="profile-status"></span></div>
    </form></article>`;
    const slot = main.querySelector("[data-profile-boards]");
    void showBoards(slot).then(() => { if (location.hash === "#boards")
        slot.parentElement?.scrollIntoView({ block: "start" }); });
    window.addEventListener("pageshow", event => { if (event.persisted)
        void showBoards(slot); });
    const form = main.querySelector("#listener-settings");
    const name = form.querySelector("#listener-name");
    const voice = form.querySelector("#preferred-voice");
    const rate = form.querySelector("#preferred-rate");
    const dim = form.querySelector("#preferred-dim");
    const file = form.querySelector("#portrait-file");
    const chooser = form.querySelector("#choose-portrait");
    const restore = form.querySelector("#remove-portrait");
    const submit = form.querySelector("[type=submit]");
    const status = form.querySelector("#profile-status");
    const image = form.querySelector("#profile-portrait");
    const saved = listenerProfile();
    let photo = saved.photo;
    name.value = saved.name;
    voice.value = saved.voice;
    rate.value = saved.rate;
    dim.checked = saved.dim;
    function showPhoto() {
        image.src = photo || boothPortrait;
        restore.hidden = !photo;
    }
    showPhoto();
    form.oninput = () => { status.textContent = ""; };
    chooser.onclick = () => file.click();
    restore.onclick = () => { photo = ""; showPhoto(); status.textContent = ""; chooser.focus(); };
    file.onchange = async () => {
        const selected = file.files?.[0];
        if (!selected)
            return;
        file.value = "";
        chooser.disabled = restore.disabled = submit.disabled = true;
        try {
            photo = await resizePortrait(selected);
            showPhoto();
            status.textContent = "Photo ready. Save to pin it to your board.";
        }
        catch (error) {
            status.textContent = error instanceof Error && error.message.startsWith("Choose a JPG") ? error.message : "This photo could not be opened. Try another image.";
        }
        finally {
            chooser.disabled = restore.disabled = submit.disabled = false;
            chooser.focus();
        }
    };
    form.onsubmit = event => {
        event.preventDefault();
        if (submit.disabled)
            return;
        name.value = name.value.trim();
        const ok = saveProfile({ name: name.value, photo, voice: voice.value === "low" ? "low" : "warm", rate: validRate(rate.value), dim: dim.checked });
        status.textContent = ok ? "Profile saved on this device." : "Your browser could not save these changes.";
    };
}
