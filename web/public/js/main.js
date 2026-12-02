import { api, main, shell, title, t, icon, h, } from "./common.js";
import { tonight, fiction, cases, brief, saved, dossier, } from "./locales/en/pages.js";
import { profile } from "./locales/en/profile.js";
import { listenerProfile } from "./profile-settings.js";
import { hosted, itemUrl } from "./public-edition.js";
import { mysteries } from "./locales/en/mysteries.js";
import { minuteDesk } from "./locales/en/studio-minutes.js";
import { caseDesk } from "./locales/en/case-desk.js";
import { archive } from "./locales/en/archive.js";
import { studio, listen } from "./locales/en/night-studio.js";
import { reader } from "./locales/en/reader.js";
import { workbook } from "./locales/en/workbook.js";
import { collection } from "./locales/en/collection.js";
import { admin } from "./locales/en/admin.js";
import { revealHeading } from "./motion.js";
history.scrollRestoration = "manual";
const oldItem = hosted && location.pathname.match(/^\/(listen|desk)\/([\w-]+)\/?$/);
if (oldItem && oldItem[2] !== "profile") {
    const params = Object.fromEntries(new URLSearchParams(location.search));
    history.replaceState(null, "", itemUrl(oldItem[1] === "listen" ? "listen" : "desk", oldItem[2], params) + location.hash);
}
shell();
function useSavedSpeed(audio) {
    const rate = Number(listenerProfile().rate);
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
}
document.addEventListener("loadedmetadata", event => {
    if (event.target instanceof HTMLAudioElement)
        useSavedSpeed(event.target);
}, true);
window.addEventListener("pageshow", event => {
    if (event.persisted)
        document.querySelectorAll("audio").forEach(useSavedSpeed);
});
async function openPage() {
    const p = location.pathname.replace(/\/+$/, "") || "/";
    const personalId = hosted ? new URLSearchParams(location.search).get("id") || "" : "";
    if (p === "/")
        return tonight();
    if (p === "/desk/profile")
        return profile();
    if (p === "/mysteries")
        return mysteries();
    if (hosted && (p === "/admin" || p === "/studio/minutes")) {
        const heading = p === "/admin" ? "Editor desk" : "Studio minutes";
        title(heading);
        main.innerHTML = `<section class="studio-wrap"><h1>${heading}</h1><p>${p === "/admin" ? "The editorial desk runs in the local studio." : "The public listening room is free."}</p><a class="section-link" href="/studio/podcast">Open the podcast studio</a></section>`;
        return;
    }
    if (p === "/studio/minutes")
        return minuteDesk();
    if (p === "/desk" || p.startsWith("/desk/"))
        return caseDesk(personalId || p.slice(6));
    if (p === "/studio/horror")
        return studio("horror");
    if (p === "/studio/podcast")
        return studio("podcast");
    if (hosted && p === "/listen")
        return listen(personalId);
    if (p.startsWith("/listen/"))
        return listen(p.slice(8));
    if (p === "/admin")
        return admin();
    if (p === "/workbook")
        return workbook();
    if (p === "/collection")
        return collection();
    if (p.startsWith("/story/"))
        return reader(await api("/api" + p));
    if (p.startsWith("/case/"))
        return dossier(await api("/api" + p));
    const section = ({
        "/archive": archive,
        "/fiction": fiction,
        "/cases": cases,
        "/brief": brief,
        "/saved": saved,
    })[p];
    if (section)
        return section(await api("/api/edition"));
    title("Page not found");
    main.innerHTML = '<section class="empty"><h1>Page not found</h1><p>This link may have changed.</p><a class="soft-button" href="/">Back to the listening room</a></section>';
}
openPage()
    .then(() => {
    revealHeading(main.querySelector("h1"));
})
    .catch((e) => {
    title("Edition unavailable");
    main.innerHTML =
        '<section class="empty">' +
            icon("book") +
            "<h1>" +
            t.error +
            "</h1><p>" +
            h(e.message) +
            '</p><a href="' +
            h(location.pathname) +
            '" class="soft-button">' +
            t.retry +
            "</a></section>";
});
