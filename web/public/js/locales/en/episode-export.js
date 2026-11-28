import { art, h } from "../../common.js";
import { allCases } from "./case-desk.js";
function asData(blob) {
    return new Promise((ok, fail) => { const reader = new FileReader(); reader.onload = () => ok(String(reader.result)); reader.onerror = () => fail(reader.error); reader.readAsDataURL(blob); });
}
async function picture(path) {
    const response = await fetch(path);
    if (!response.ok)
        throw Error("The cover image could not load. Please retry.");
    return asData(await response.blob());
}
const paragraphs = (s) => s.split(/\n+/).filter(Boolean).map(p => "<p>" + h(p) + "</p>").join("");
async function sourceMarkup(ref) {
    if (/^https?:\/\//i.test(ref.url)) {
        const u = new URL(ref.url);
        return `<li><a href="${h(u.href)}" target="_blank" rel="noopener noreferrer">${h(ref.title)}</a><small>${h(u.hostname)}</small></li>`;
    }
    let excerpt = "";
    if (/^\/story\/[\w-]+$/.test(ref.url)) {
        const reply = await fetch("/api" + ref.url);
        if (reply.ok) {
            const story = await reply.json();
            excerpt = story.deck + "\n" + story.paragraphs.join("\n");
        }
    }
    else if (/^\/demo-records\/[\w-]+$/.test(ref.url)) {
        const reply = await fetch(ref.url);
        if (reply.ok)
            excerpt = new DOMParser().parseFromString(await reply.text(), "text/html").querySelector("main")?.textContent || "";
    }
    return `<li><strong>${h(ref.title)}</strong><small>2:17 local archive</small>${excerpt ? `<details><summary>Read enclosed source</summary>${paragraphs(excerpt)}</details>` : ""}</li>`;
}
async function exportFile(e, audio, project) {
    const refs = [...new Map([...e.sources, ...(project?.sources || [])].map(s => [s.url, s])).values()];
    const photos = [...new Map([...(e.photos || []), ...(project?.photo ? [project.photo] : [])].map(p => [p.id, p])).values()];
    const enclosures = await Promise.all(photos.map(async (p) => ({ p, src: await picture(p.src) })));
    const [cover, deck, sound, sources] = await Promise.all([project?.cover || (enclosures[0]?.src || picture(art(e.art))), picture("/art/night-recorder.webp"), asData(audio), Promise.all(refs.map(sourceMarkup))]);
    const parts = e.text.split(/\n\s*\n/);
    const opening = e.turns?.find(t => t.role === "partner")?.text || (parts.length > 1 && parts[0].length < 135 ? parts[1] : parts[0]);
    const description = e.description || (opening.length > 450 ? opening.slice(0, 445).replace(/\s+\S*$/, "") + "…" : opening);
    const doc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${h(e.title)} · 2:17</title>
  <style>*{box-sizing:border-box}body{margin:0;background:#17262a;color:#232d30;font:17px/1.6 system-ui,sans-serif}main{max-width:850px;margin:clamp(0px,4vw,58px) auto;background:#f3e9d2;box-shadow:0 8px 35px #101719}.cover{width:100%;height:clamp(155px,32vw,310px);display:block;object-fit:cover}.page{padding:clamp(20px,6vw,68px)}.brand,small,.kind{font:600 .77rem/1.55 ui-monospace,monospace;letter-spacing:.07em}.brand{color:#73532b}.kind{margin:1rem 0 0;color:#713b32}h1{font-size:clamp(2.2rem,6vw,4.3rem);line-height:1.03;letter-spacing:-.05em;margin:.38em 0}h2{font-size:1.4em;margin-top:2em}figure{margin:0}figcaption{font-size:.8rem;color:#635749}article,.lead{max-width:62ch}.lead{font-size:1.13rem}audio{width:100%;margin:.5em 0}.band{margin-top:1.7rem;background:#1c2a30;color:#f2e6c8;padding:1rem}.band img{width:100%;max-height:110px;object-fit:cover;object-position:70% 48%}a{color:#784735;overflow-wrap:anywhere}li{margin:.65em 0}small{display:block}summary{cursor:pointer}footer{margin-top:3rem;border-top:1px solid #ad9972;padding-top:.6rem}button:focus-visible,a:focus-visible,summary:focus-visible{outline:3px solid #946321}@media print{main{box-shadow:none;margin:0}.band{display:none}a{color:inherit}}</style></head>
  <body><main><figure><img class="cover" alt="" src="${cover}"></figure><div class="page"><div class="brand">2:17 / AUDIO DOSSIER</div><p class="kind">${h(e.label)}</p><h1>${h(e.title)}</h1><p class="lead">${h(description)}</p>
  <section class="band"><img src="${deck}" alt=""><small>Listen to the enclosed recording</small><audio controls preload="metadata" src="${sound}"></audio></section>
  ${project ? `<section><h2>Field notes · ${h(project.title)}</h2><small>Personal notes supplied by the case owner</small>${paragraphs(project.notes)}</section>` : ""}
  ${enclosures.length ? `<section><h2>Photographic record</h2>${enclosures.map(({ p, src }) => `<figure><img style="max-width:100%;max-height:360px" src="${src}" alt="${h(p.caption)}"><figcaption>${h(p.caption)} · <a href="${h(p.page)}">${h(p.title)} — ${h(p.creator)}</a> · <a href="${h(p.licenseUrl)}">${h(p.license)}</a> · Resized for this edition.</figcaption></figure>`).join("")}</section>` : ""}
  <article><h2>Transcript</h2>${e.turns ? e.turns.map(t => `<p><small>${t.role === "host" ? "Host" : "Researcher"}</small>${h(t.text)}</p>`).join("") : paragraphs(e.text)}</article>${sources.length ? `<section><h2>Sources</h2><ol>${sources.join("")}</ol></section>` : ""}
  <footer><small>2:17 / ${h(e.origin)}</small><span>${project?.cover ? "Cover image supplied by the case owner. The recorder is a studio illustration." : enclosures.length ? "Cover photograph credited in the photographic record. The recorder is a studio illustration." : "Cover and recorder images are editorial illustrations."}</span></footer></div></main></body></html>`;
    const link = document.createElement("a"), url = URL.createObjectURL(new Blob([doc], { type: "text/html;charset=utf-8" }));
    link.href = url;
    link.download = "217-" + (e.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 70).replace(/-$/, "") || "episode") + "-dossier.html";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export function bindDossierExport(slot, e) {
    let recording;
    slot.innerHTML = `<details class="export-box"><summary>Download audio dossier</summary><p>Share one HTML file with the recording, artwork, full transcript and cited sources. Separate field notes are optional.</p><div class="export-notes"></div><button class="soft-button" disabled>Download dossier</button><p role="status">Prepare the audio first.</p></details>`;
    const button = slot.querySelector("button"), status = slot.querySelector("[role=status]");
    let cases = [];
    void allCases().then(list => {
        cases = list.filter(c => c.episodes.includes(e.id));
        if (!cases.length)
            return;
        slot.querySelector(".export-notes").innerHTML = `<label>Include case notes and artwork<select><option value="">Episode only</option>${cases.map(c => `<option value="${h(c.id)}">${h(c.title)}</option>`).join("")}</select></label>`;
    }).catch(() => { });
    button.onclick = async () => {
        if (!recording)
            return;
        button.disabled = true;
        status.textContent = "Assembling dossier…";
        try {
            await exportFile(e, recording, cases.find(c => c.id === slot.querySelector("select")?.value));
            status.textContent = "Dossier ready.";
        }
        catch (err) {
            status.textContent = err.message;
        }
        finally {
            button.disabled = false;
        }
    };
    return (blob) => { recording = blob; button.disabled = false; status.textContent = ""; };
}
