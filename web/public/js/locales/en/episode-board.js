import { timecode } from "./listening-controls.js";
import { mysteryFiles } from "./mystery-files.js";
const file = mysteryFiles.find(item => item.id === "rendlesham-lights");
export const rendleshamSource = file.sources[0].url;
export const rendleshamNotes = {
    place: { heading: "Rendlesham Forest, Suffolk", text: "The forest is where service personnel went to investigate in December 1980. The photograph shows the location years later.", at: 0 },
    investigation: { heading: "Why the forest and the lights are connected", text: "After lights were reported near the rear gate of RAF Woodbridge, personnel went into the forest on two nights. The location links the accounts; the cause of the lights remains open.", at: 14.8 },
    lights: { heading: "Lights near the rear gate", text: "Charles Halt reported lights near RAF Woodbridge. The photograph shows a later sign on the trail. The account of the lights comes from the written record.", at: 14.8 },
    record: { heading: "How the report documents the sighting", text: "Halt put the observations in writing. The National Archives identifies a single sheet about the event in its holdings. Most of the other papers it describes are later enquiries.", at: 24.4 },
    archive: { heading: "The archive file", text: "Look for “Unexplained Lights” under DEFE 24/1948/1. The Ministry of Defence concluded the incident presented no threat to national security. The origin of the lights remains unresolved.", at: 24.4 },
};
const notes = rendleshamNotes;
export function episodeBoard(open = false) {
    const connection = (key, label) => `<button class="file-thread" data-note="${key}" type="button" aria-label="${label}" aria-pressed="false"><i aria-hidden="true"></i></button>`;
    return `<details class="episode-board" ${open ? "open" : ""}>
    <summary>Episode board</summary>
    <div class="file-felt"><p>Pick a photograph or a red thread to explore the connection.</p>
      <div class="file-chain">
        <button class="file-pin" type="button" data-note="place" aria-pressed="true"><img loading="lazy" src="/art/press/woods.webp" alt="Forest path in Suffolk"><span><small>Later photograph</small><strong>Rendlesham Forest</strong></span></button>
        ${connection("investigation", "Explore the connection between the forest and the reported lights")}
        <button class="file-pin" type="button" data-note="lights" aria-pressed="false"><img loading="lazy" src="/art/press/replica.webp" alt="A local sign depicting a flying saucer"><span><small>Later trail sign</small><strong>Reported lights</strong></span></button>
        ${connection("record", "Explore how the sighting was documented")}
        <button class="file-pin file-reference" type="button" data-note="archive" aria-pressed="false"><span class="catalog-slip" aria-hidden="true">DEFE<br>24/1948/1</span><span><small>Archive reference</small><strong>Halt’s report</strong></span></button>
      </div>
    </div>
    <div class="file-explanation"><div aria-live="polite" aria-atomic="true"><h3>${notes.place.heading}</h3><p>${notes.place.text}</p></div>
      <div class="file-actions"><button type="button" data-play-cue hidden></button><a href="${rendleshamSource}" target="_blank" rel="noopener noreferrer">Open archive source</a></div>
      <span class="sr" role="status" data-board-status></span>
    </div><a class="file-credits" href="/mysteries#credits">Photograph credits</a></details>`;
}
// Cue points refer only to the released recording. Personal edits may use a different script or pace.
export function bindEpisodeBoard(root, releasedAudio) {
    const buttons = [...root.querySelectorAll("[data-note]")];
    const hear = root.querySelector("[data-play-cue]");
    const status = root.querySelector("[data-board-status]");
    const heading = root.querySelector(".file-explanation h3");
    const text = root.querySelector(".file-explanation p");
    let chosen = "place";
    function select(key) {
        chosen = key;
        const note = notes[key];
        heading.textContent = note.heading;
        text.textContent = note.text;
        for (const button of buttons)
            button.setAttribute("aria-pressed", String(button.dataset.note === key));
        hear.textContent = "Hear this passage · " + timecode(note.at);
        status.textContent = "";
    }
    for (const button of buttons)
        button.onclick = () => select(button.dataset.note);
    select("place");
    if (!releasedAudio)
        return;
    const audio = releasedAudio;
    hear.hidden = false;
    hear.onclick = async () => {
        try {
            audio.currentTime = notes[chosen].at;
            await audio.play();
        }
        catch {
            status.textContent = "Playback could not start. Use the episode player to try again.";
        }
    };
    function markPassage() {
        const key = audio.currentTime >= notes.archive.at ? "archive" : audio.currentTime >= notes.lights.at ? "lights" : "place";
        const link = key === "archive" ? "record" : key === "lights" ? "investigation" : "";
        for (const button of buttons) {
            if (!audio.paused && button.dataset.note === key)
                button.setAttribute("aria-current", "step");
            else
                button.removeAttribute("aria-current");
            button.toggleAttribute("data-playing-link", !audio.paused && !!link && button.dataset.note === link);
        }
    }
    for (const event of ["play", "timeupdate", "pause", "ended", "seeked"])
        audio.addEventListener(event, markPassage);
    markPassage();
}
