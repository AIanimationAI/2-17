import { language, tagFor } from "../../language.js";
import { label } from "../../common.js";
const fbi = {
    title: "FBI · Recovery and return of the ruby slippers",
    url: "https://www.fbi.gov/news/stories/stolen-ruby-slippers-recovered-090418/layout_view",
    boardNote: { subject: "The recovered slippers", detail: "The FBI describes the recovery and identification of the missing ruby slippers." },
};
const doj = {
    title: "U.S. Department of Justice · Sentencing, January 29, 2024",
    url: "https://www.justice.gov/usao-nd/pr/minnesota-man-sentenced-theft-ruby-slippers-classic-1939-film-wizard-oz",
    boardNote: { subject: "The 2024 sentence", detail: "The Justice Department records the sentence imposed on Terry Jon Martin." },
};
export function rubyEpisode(focus) {
    const evidence = focus === "sources";
    const intro = evidence
        ? "How do you recognise a particular pair of film shoes when more than one pair was used on screen? Tonight we follow two public records about the ruby slippers. Each answers a different question."
        : "A pair of red shoes disappeared from a Minnesota museum in 2005. They were the ruby slippers worn by Judy Garland in The Wizard of Oz. It took thirteen years to recover them. Finding them and accounting for the theft were two different moments in this story.";
    const middle = evidence
        ? "The FBI describes taking the recovered slippers to the Smithsonian. Conservators compared them with a pair already in the museum's collection. The physical comparison helped establish what investigators had found. It could not, by itself, establish who took the shoes."
        : "The FBI and Grand Rapids police recovered the shoes in July 2018. The FBI announced their recovery that September. To help identify them, the bureau took them to the Smithsonian, where conservators could compare the shoes with another surviving pair.";
    const close = evidence
        ? "The FBI later added a short update, dated March eighteenth, twenty twenty-four. The shoes had been returned to their rightful owner. An object's identity, the sentence imposed on one person, and the return of the object each rest on their own record. You can open both records in the notes."
        : "In March twenty twenty-four the FBI reported that the slippers had been returned to their rightful owner. For tonight, that is where these two records end. In the show notes you can follow the dates back to the people who documented them.";
    return {
        title: evidence
            ? "The ruby slippers: two records"
            : "The ruby slippers theft",
        label: "REAL CASE",
        origin: "Private episode · records through March 2024",
        art: "archive",
        sources: [fbi, doj],
        text: [
            intro,
            middle,
            "The sentencing record comes from the United States Department of Justice. It says that on January twenty-ninth, twenty twenty-four, Terry Jon Martin was sentenced to time served and one year of supervised release for the theft. The court also ordered him to pay twenty-three thousand five hundred dollars in restitution.",
            close,
        ].join("\n\n"),
    };
}
export function dossierEpisode(c, focus) {
    const events = c.events
        .filter((e) => e.sources.length)
        .sort((a, b) => a.date.localeCompare(b.date));
    if (!events.length)
        throw Error("This dossier has no sourced events to narrate.");
    const refs = new Map();
    const passages = events.map((e) => {
        for (const s of e.sources)
            refs.set(s.url, { title: s.publisher + " · " + s.title, url: s.url });
        return (new Intl.DateTimeFormat(tagFor(language), {
            year: "numeric",
            month: "long",
            day: "numeric",
            timeZone: "UTC",
        }).format(new Date(e.date)) +
            ". " +
            e.title +
            ". " +
            e.detail +
            (focus === "sources"
                ? " The linked record comes from " + e.sources[0].publisher +
                    "."
                : ""));
    });
    const prefix = c.demo
        ? "This is a fictional demonstration. The people and events in this episode are invented. "
        : "This episode uses the published 2:17 dossier. ";
    const text = [
        prefix + c.title + ". " + c.happened,
        ...passages,
        "What the sources establish. " + c.evidence,
        "What remains open. " +
            c.unknowns,
    ].join("\n\n");
    if (text.length > 16000)
        throw Error("This dossier is too long for a single local recording.");
    return {
        title: c.title,
        label: label(c),
        art: "archive",
        origin: c.demo
            ? "Private demonstration"
            : "Private episode · published dossier",
        sources: [...refs.values()],
        text,
    };
}
const places = {
    lighthouse: {
        name: "the lighthouse",
        room: "lamp room",
        sound: "a bell out on the water",
        object: "a pocket telescope",
        image: "blackwater",
        detail: "Salt had dried in little white commas on the window. I could see the whole bay, right out to the buoy. There was no boat to ring a bell.",
    },
    station: {
        name: "the last station",
        room: "waiting room",
        sound: "the click of a ticket punch",
        object: "an old return ticket",
        image: "platform",
        detail: "The track ended six feet beyond the window. A birch had grown through the sleepers. Whatever was checking tickets had come on foot.",
    },
    hotel: {
        name: "the hill hotel",
        room: "linen room",
        sound: "a key turning softly in a lock",
        object: "a brass luggage tag",
        image: "hotel",
        detail: "The register lay open on the hall table. All the names belonged to guests who had checked out. Beside my own there was a small, neat tick.",
    },
};
export const settings = Object.keys(places);
export function guidedStory(setting, tone, variant = crypto.getRandomValues(new Uint32Array(1))[0] % 3) {
    const p = places[setting];
    const titles = [
        "The Second Shift",
        "A Place Until Morning",
        "The Other Chair",
    ];
    const pick = variant;
    const opening = [
        "When I took the night shift at " +
            p.name +
            ", nobody mentioned the second chair. It was drawn up to the desk as if someone had just stood to let me pass.",
        "Halfway through my first night at " +
            p.name +
            ", I found a note tucked under the empty chair. In my own handwriting it said: Do let me sit down when I come back.",
        "There were two cups waiting on the desk at " +
            p.name +
            ". Mine was cold. The other was still steaming. I touched the back of the empty chair. It felt warm enough to have a pulse.",
    ][pick];
    const ending = tone === "quiet"
        ? "Near dawn I heard the chair scrape back. Whatever had kept me company had waited until I was no longer afraid to be alone. I washed both cups. When I came back that evening, somebody had dried them and left them side by side."
        : "Just before dawn the visitor stood. The cushion rose. From the other side of the desk I watched a hand exactly like mine finish my entry in the night book. Then the day clerk came in, greeted the empty chair by my name, and walked straight through me.";
    return {
        title: titles[pick],
        label: "FICTION",
        origin: "Private guided story",
        art: p.image,
        sources: [],
        text: [
            opening,
            "I carried " +
                p.object +
                " to the " +
                p.room +
                ". Behind me came " +
                p.sound +
                ". It stopped when I stopped. For a while I stood very still, embarrassed by the ordinary sound of my own breathing.",
            p.detail,
            "On my way back I noticed that the visitor's chair had moved. It was facing the door now. I understood with a small, sick certainty that whoever had pulled it round was expecting somebody worse than me.",
            "I shut the door. I put two cups on the desk and sat down without looking across. Outside, footsteps passed once, twice. On the third pass a palm pressed flat against the frosted glass. The chair beside mine creaked. The palm slid away.",
            ending,
        ].join("\n\n"),
    };
}
