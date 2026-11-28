import { art, icon } from "../../common.js";
const choices = [
    { mode: "horror", cover: "sleeper", title: "Create a horror story", description: "Dream up a premise. Hear it narrated.", alt: "A silhouette behind a turquoise window on the last train" },
    { mode: "podcast", cover: "telephone", title: "Make a podcast", description: "Find a topic or bring your own story.", alt: "A coral receiver and coiled cord printed in amber and charcoal" },
];
export function photoBoard() {
    return `<section class="photo-board" aria-label="Choose a listening session">
    ${choices.map(({ mode, cover, title, description, alt }) => `
    <a class="photo-choice choice-${mode}" href="/studio/${mode}" aria-labelledby="choose-${mode}" aria-describedby="about-${mode}">
      <div class="photo-paper"><img class="scene-photo" src="${art(cover)}" width="1080" height="720" alt="${alt}" ${mode === "horror" ? 'fetchpriority="high"' : ""}><i class="thread-eyelet" aria-hidden="true"></i>
      <div class="photo-caption"><h2 id="choose-${mode}">${title} ${icon("arrow")}</h2><p id="about-${mode}">${description}</p></div></div>
    </a>`).join("")}
    <img class="joining-yarn" src="/art/scarlet-yarn.webp" alt="" aria-hidden="true" draggable="false">
  </section>`;
}
// Endpoints are the centres of the two knots in the photographic cutout.
const knots = { left: [0.080, 0.329], right: [0.914, 0.329] };
export function connectPrints(root) {
    const board = root.querySelector(".photo-board");
    if (!board)
        return;
    const yarn = board.querySelector(".joining-yarn");
    const pins = Array.from(board.querySelectorAll(".thread-eyelet"));
    const stacked = matchMedia("(max-width:640px)");
    const choices = Array.from(board.querySelectorAll(".photo-choice"));
    const papers = choices.map(choice => choice.querySelector(".photo-paper"));
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let pull = 0, velocity = 0, target = 0, frame = 0, previous = 0;
    let hover = 0, focus = 0, press = 0;
    function align() {
        if (!board || !yarn.naturalWidth || !board.clientWidth)
            return;
        const area = board.getBoundingClientRect();
        const [p, q] = pins.map(pin => {
            const r = pin.getBoundingClientRect();
            return { x: r.left - area.left + r.width / 2, y: r.top - area.top + r.height / 2 };
        });
        const w = yarn.naturalWidth, h = yarn.naturalHeight;
        const x1 = knots.left[0] * w, y1 = knots.left[1] * h;
        const dx = (knots.right[0] - knots.left[0]) * w, dy = (knots.right[1] - knots.left[1]) * h;
        const scale = Math.hypot(q.x - p.x, q.y - p.y) / Math.hypot(dx, dy);
        // On a phone the slack hangs towards the outer margin, clear of the captions.
        const flip = stacked.matches ? -1 : 1;
        const angle = Math.atan2(q.y - p.y, q.x - p.x) - Math.atan2(flip * dy, dx);
        const c = Math.cos(angle) * scale, s = Math.sin(angle) * scale;
        const slack = flip * (1 - .5 * Math.min(1, Math.abs(pull)));
        yarn.style.transform = `matrix(${c},${s},${-s * slack},${c * slack},${p.x - c * x1 + s * slack * y1},${p.y - s * x1 - c * slack * y1})`;
        yarn.classList.add("tied");
    }
    function paint() {
        papers.forEach((paper, i) => {
            // Both prints follow the pull, but the lighter far print swings farther.
            const held = i === (pull >= 0 ? 0 : 1);
            paper.style.setProperty("--pull-x", (-pull * (stacked.matches ? 1.5 : held ? 5 : 3)) + "px");
            paper.style.setProperty("--pull-y", (-pull * (stacked.matches ? held ? 5 : 3 : 1.5)) + "px");
            paper.style.setProperty("--tug-tilt", (pull * (held ? .65 : 2)) + "deg");
        });
        align();
    }
    function step(now) {
        const dt = Math.min(.032, (now - previous) / 1000 || .016);
        previous = now;
        velocity += ((target - pull) * 420 - velocity * 31) * dt;
        pull += velocity * dt;
        if (Math.abs(target - pull) < .001 && Math.abs(velocity) < .015) {
            pull = target;
            velocity = 0;
            frame = 0;
            paint();
            return;
        }
        paint();
        frame = requestAnimationFrame(step);
    }
    function respond() {
        target = press || focus * .65 || hover * .65;
        if (motion.matches) {
            cancelAnimationFrame(frame);
            frame = 0;
            target = pull = velocity = 0;
            paint();
            return;
        }
        if (!frame && target !== pull) {
            previous = performance.now();
            frame = requestAnimationFrame(step);
        }
    }
    choices.forEach((choice, i) => {
        const side = i === 0 ? 1 : -1;
        choice.addEventListener("pointerenter", e => { if (e.pointerType !== "touch") {
            hover = side;
            respond();
        } });
        choice.addEventListener("pointerleave", () => { if (hover === side)
            hover = 0; respond(); });
        choice.addEventListener("focus", () => { focus = choice.matches(":focus-visible") ? side : 0; respond(); });
        choice.addEventListener("blur", () => { focus = 0; respond(); });
        choice.addEventListener("pointerdown", e => {
            if (e.button !== 0 || !e.isPrimary)
                return;
            press = side;
            if (!motion.matches && e.pointerType === "touch") {
                pull += (side - pull) * .32;
                paint();
            }
            respond();
        });
    });
    function release() { press = 0; respond(); }
    function reset() { hover = focus = press = target = pull = velocity = 0; cancelAnimationFrame(frame); frame = 0; paint(); }
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", reset);
    motion.addEventListener("change", respond);
    const observer = new ResizeObserver(paint);
    observer.observe(board);
    for (const choice of board.querySelectorAll(".photo-choice"))
        observer.observe(choice);
    yarn.addEventListener("load", align, { once: true });
    stacked.addEventListener("change", align);
    document.fonts.ready.then(align);
    align();
    window.addEventListener("pagehide", event => {
        reset();
        if (!event.persisted) {
            observer.disconnect();
            stacked.removeEventListener("change", align);
            motion.removeEventListener("change", respond);
            window.removeEventListener("pointerup", release);
            window.removeEventListener("pointercancel", release);
            window.removeEventListener("blur", reset);
        }
    });
}
