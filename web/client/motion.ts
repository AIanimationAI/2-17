// Animate completed UI updates. Rendering and navigation never wait for motion.
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const active = new Set<Animation>();
const easeOut = "cubic-bezier(.2,.75,.25,1)";

function animate(
  node: Element | null,
  frames: Keyframe[],
  duration: number,
  delay = 0,
) {
  if (!node || reduced.matches || !node.animate) return;
  for (const previous of node.getAnimations()) {
    if (active.has(previous)) previous.cancel();
  }
  const animation = node.animate(frames, {
    duration,
    delay,
    fill: "backwards",
    easing: easeOut,
  });
  active.add(animation);
  const done = () => active.delete(animation);
  animation.addEventListener("finish", done, { once: true });
  animation.addEventListener("cancel", done, { once: true });
}

export function reveal(node: Element | null, lift = false) {
  animate(
    node,
    [
      { opacity: 0.55, transform: lift ? "translateY(4px)" : "none" },
      { opacity: 1, transform: "none" },
    ],
    lift ? 220 : 150,
  );
}

export function confirmAction(button: HTMLElement) {
  animate(
    button.querySelector("svg"),
    [
      { opacity: 0.6, transform: "scale(.84)" },
      { opacity: 1, transform: "scale(1)" },
    ],
    190,
  );
}

export function revealHeading(node: Element | null) {
  animate(
    node,
    [
      { clipPath: "inset(0 0 75% 0)", transform: "translateY(8px)" },
      { clipPath: "inset(0 0 -5% 0)", transform: "none" },
    ],
    360,
  );
}

let observer: IntersectionObserver | undefined;
export function revealCovers(root: Element) {
  observer?.disconnect();
  if (reduced.matches || !("IntersectionObserver" in window)) return;
  observer = new IntersectionObserver(
    (entries, current) => {
      let order = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        current.unobserve(entry.target);
        const delay = Math.min(order++, 2) * 45;
        animate(
          entry.target,
          [
            { clipPath: "inset(0 0 62% 0)", opacity: 0.45 },
            { clipPath: "inset(0 0 0% 0)", opacity: 1 },
          ],
          470,
          delay,
        );
      }
    },
    { threshold: 0.08 },
  );
  root
    .querySelectorAll(".archive-frame, .preview-frame, .case-photo, .door-image")
    .forEach((node) => observer!.observe(node));
}

reduced.addEventListener("change", () => {
  if (reduced.matches) {
    observer?.disconnect();
    for (const animation of active) animation.cancel();
  }
});
