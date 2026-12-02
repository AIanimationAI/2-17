export const hosted = document.documentElement.dataset.edition === "public";
export function itemUrl(section, id, params = {}) {
    const search = new URLSearchParams(params);
    if (hosted)
        search.set("id", id);
    const path = hosted ? "/" + section : "/" + section + "/" + encodeURIComponent(id);
    return search.size ? path + "?" + search.toString() : path;
}
let pending;
function files() {
    return pending ??= fetch("/edition/catalog.json").then(async (response) => {
        if (!response.ok)
            throw Error("The public edition could not load. Please try again.");
        return await response.json();
    }).catch(e => { pending = undefined; throw e; });
}
export async function publicData(url, input) {
    const data = await files();
    if (url === "/api/photos/credits")
        return data.photos;
    if (url === "/api/night/abilities")
        return { model: false, voice: false, narrator: "device" };
    if (url === "/api/photos/search") {
        const q = String(input?.q || "").trim().toLowerCase();
        const words = q.split(/\s+/).filter(Boolean);
        const photos = data.matches[q] || (words.length ? data.photos.filter(p => words.every(w => [p.title, p.caption, p.creator].join(" ").toLowerCase().includes(w))) : []);
        return { status: "cached", photos: photos.slice(0, 8) };
    }
    if (Object.hasOwn(data.routes, url))
        return data.routes[url];
    throw Error("This item is unavailable in the public edition.");
}
export async function publicAudio(e) {
    const key = JSON.stringify([e.voice, e.studioStyle || "", e.text]);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
    const hash = [...digest].map(byte => byte.toString(16).padStart(2, "0")).join("");
    const response = await fetch("/edition/audio.json");
    if (!response.ok)
        throw Error("The recording list could not load.");
    const path = (await response.json())[hash];
    if (!path)
        return;
    const sound = await fetch(path);
    if (!sound.ok || !sound.headers.get("content-type")?.startsWith("audio/"))
        throw Error("The recording could not load. Check your connection.");
    return sound.blob();
}
