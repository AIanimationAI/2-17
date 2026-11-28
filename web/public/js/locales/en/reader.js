import { main, h, icon, tag, back, art, read, write, title, announce, } from "../../common.js";
import { saveButton, bindSaves } from "./pages.js";
import { confirmAction } from "../../motion.js";
export async function reader(s) {
    main.className = "story-page";
    write("last-story", { id: s.id, title: s.title, art: s.art });
    title(s.title);
    const key = "progress." + s.id, mark = "mark." + s.id;
    const start = read(key, null);
    let size = Math.max(0, Math.min(3, read("type-size", 1)));
    const previousFace = read("reader-font", "inter");
    let face = ["sans", "dm"].includes(previousFace) ? "dm" : "inter";
    main.innerHTML =
        '<div class="reading-wrap story-reader">' +
            back("/fiction", "Fiction shelf") +
            '<header class="article-head story-opening"><div class="story-opening-copy"><div class="kicker-row">' +
            tag(s.label, "wine") +
            '<span class="micro">' +
            h(s.genre) +
            "</span></div><h1>" +
            h(s.title) +
            '</h1><p class="deck">' +
            h(s.deck) +
            '</p><div class="meta">By ' +
            h(s.byline) +
            " <span>·</span> " +
            Math.ceil(s.paragraphs.join(" ").split(/\s+/).length / 180) +
            ' min read</div><a class="section-link" href="/studio/podcast?source=story:' + encodeURIComponent(s.id) + '">Make a podcast from this story</a></div><img class="story-plate" src="' + art(s.art) + '" width="400" height="320" alt=""></header><div class="reader-tools"><details class="text-settings"><summary aria-label="Text settings" title="Text settings">Aa</summary><div class="type-panel"><div class="type-line"><span>Text size</span><div class="type-tools"><button id="smaller" aria-label="Decrease text size">A−</button><button id="larger" aria-label="Increase text size">A+</button></div></div><div class="font-choices" role="group" aria-label="Reading typeface"><button data-font="inter">Inter</button><button data-font="dm">DM Sans</button></div></div></details>' +
            saveButton("stories", s.id) +
            '<button id="mark" class="soft-button">' +
            icon("flag") +
            'Mark place</button><button id="jump" class="jump-mark" aria-label="Go to mark" title="Go to mark">' +
            icon("return") +
            "<span>Go to mark</span>" +
            '</button><output id="progress" aria-label="Reading progress" aria-live="off">0%</output><progress id="reading-bar" max="100" value="0" aria-hidden="true"></progress></div><article id="prose" class="prose size-' +
            size +
            '">' +
            s.paragraphs
                .map((p, i) => '<p id="p-' + i + '">' + h(p) + "</p>")
                .join("") +
            '</article><div class="end-mark">' +
            icon("star") +
            "</div>" +
            back("/fiction", "Back to the fiction shelf") +
            "</div>";
    bindSaves();
    const prose = document.getElementById("prose"), paras = Array.from(prose.querySelectorAll("p"));
    const small = document.getElementById("smaller"), big = document.getElementById("larger");
    const jump = document.getElementById("jump");
    const meter = document.getElementById("progress");
    const progressBar = document.getElementById("reading-bar");
    const settings = main.querySelector(".text-settings");
    const fontChoices = main.querySelectorAll("[data-font]");
    document.addEventListener("pointerdown", (e) => {
        if (settings.open && !settings.contains(e.target))
            settings.open = false;
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && settings.open) {
            settings.open = false;
            settings.querySelector("summary").focus();
        }
    });
    const refresh = () => {
        small.disabled = size === 0;
        big.disabled = size === 3;
        jump.hidden = !read(mark, null);
        prose.dataset.font = face;
        fontChoices.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.font === face)));
    };
    refresh();
    await document.fonts.ready;
    const line = () => Math.min(150, window.innerHeight * 0.23);
    function position() {
        const actual = paras.findIndex((p) => p.getBoundingClientRect().bottom >= line());
        const index = actual < 0 ? paras.length - 1 : actual;
        const rect = paras[index].getBoundingClientRect();
        const percent = prose.getBoundingClientRect().bottom <= innerHeight
            ? 100
            : Math.round((100 * Math.max(0, line() - prose.getBoundingClientRect().top)) /
                prose.offsetHeight);
        const introHeight = prose.getBoundingClientRect().top + scrollY - line();
        return {
            index,
            fraction: Math.min(1, Math.max(0, (line() - rect.top) / rect.height)),
            atTop: scrollY < 20,
            percent,
            introFraction: scrollY < introHeight ? scrollY / Math.max(1, introHeight) : undefined,
        };
    }
    function restore(p) {
        if (p.atTop) {
            window.scrollTo(0, 0);
            return;
        }
        if (p.introFraction !== undefined) {
            window.scrollTo(0, p.introFraction *
                (prose.getBoundingClientRect().top + scrollY - line()));
            return;
        }
        const para = paras[p.index];
        if (!para)
            return;
        const rect = para.getBoundingClientRect();
        window.scrollTo(0, Math.max(0, scrollY + rect.top + rect.height * p.fraction - line()));
    }
    if (start && !location.hash)
        restore(start);
    function storePlace() {
        const p = position();
        write(key, p);
        meter.textContent = p.percent + "%";
        progressBar.value = p.percent;
    }
    let pending = 0;
    window.addEventListener("scroll", () => {
        if (!pending)
            pending = requestAnimationFrame(() => {
                pending = 0;
                storePlace();
            });
    }, { passive: true });
    window.addEventListener("pagehide", storePlace);
    storePlace();
    function resize(by) {
        const p = position();
        size = Math.max(0, Math.min(3, size + by));
        write("type-size", size);
        prose.className = "prose size-" + size;
        restore(p);
        refresh();
        storePlace();
    }
    small.onclick = () => resize(-1);
    big.onclick = () => resize(1);
    fontChoices.forEach((b) => (b.onclick = () => {
        const next = b.dataset.font;
        if (next === face)
            return;
        const p = position();
        face = next;
        write("reader-font", face);
        refresh();
        restore(p);
        storePlace();
    }));
    const markBtn = document.getElementById("mark");
    markBtn.onclick = () => {
        write(mark, position());
        confirmAction(markBtn);
        refresh();
        announce("Reading place marked.");
    };
    jump.onclick = () => {
        const p = read(mark, null);
        if (p)
            restore(p);
    };
}
