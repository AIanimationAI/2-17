// Unroll a short, straight section of the photographed wool at its native scale.
// Every span uses this same repeat, irrespective of its length or orientation.
async function yarnTexture() {
    const image = new Image();
    image.src = "/art/scarlet-yarn.webp";
    await image.decode();
    const tile = document.createElement("canvas");
    tile.width = 144;
    tile.height = 30;
    const input = document.createElement("canvas");
    input.width = tile.width;
    input.height = image.naturalHeight;
    const raw = input.getContext("2d");
    raw.drawImage(image, 146, 0, tile.width, input.height, 0, 0, tile.width, input.height);
    const pixels = raw.getImageData(0, 0, tile.width, input.height).data;
    const ctx = tile.getContext("2d");
    for (let x = 0; x < tile.width; x++) {
        let min = input.height, max = -1;
        for (let y = 0; y < input.height; y++) {
            if (pixels[(tile.width * y + x) * 4 + 3] > 100) {
                min = Math.min(min, y);
                max = y;
            }
        }
        if (max >= min) {
            const top = Math.round((min + max - tile.height) / 2);
            ctx.drawImage(input, x, top, 1, tile.height, x, 0, 1, tile.height);
        }
    }
    return tile;
}
export function mountCord(board, anchors, invalidate) {
    const canvas = document.createElement("canvas");
    canvas.className = "cord-layer";
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    board.append(canvas);
    const heads = Array.from({ length: 6 }, () => {
        const nail = document.createElement("i");
        nail.className = "board-nail";
        nail.setAttribute("aria-hidden", "true");
        board.append(nail);
        return nail;
    });
    let tile;
    yarnTexture().then(image => { tile = image; invalidate(); }).catch(invalidate);
    return function render(tension) {
        const r = board.getBoundingClientRect();
        const points = anchors.map(anchor => {
            const p = anchor.getBoundingClientRect();
            return { x: p.left + p.width / 2 - r.left, y: p.top + p.height / 2 - r.top };
        });
        points.push({ x: r.width * .553, y: r.height * .095 }, { x: r.width * .472, y: r.height * .673 });
        points.forEach((p, i) => { heads[i].style.left = p.x + "px"; heads[i].style.top = p.y + "px"; });
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, r.width, r.height);
        const yarnHeight = r.width < 440 ? 4.45 : 5.8;
        const pitch = yarnHeight * 144 / 30;
        let phase = 0;
        function strand(p, q) {
            const dx = q.x - p.x, dy = q.y - p.y;
            const length = Math.hypot(dx, dy);
            if (length < .01)
                return;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(Math.atan2(dy, dx));
            let covered = 0;
            while (covered < length - .001) {
                const step = Math.min(pitch - phase, length - covered);
                if (tile) {
                    ctx.drawImage(tile, phase / pitch * tile.width, 0, step / pitch * tile.width, tile.height, covered, -yarnHeight / 2, step + .25, yarnHeight);
                }
                else {
                    ctx.fillStyle = "#912e32";
                    ctx.fillRect(covered, -yarnHeight * .28, step + .25, yarnHeight * .56);
                }
                covered += step;
                phase += step;
                if (pitch - phase < .001)
                    phase = 0;
            }
            ctx.restore();
        }
        function trace(steps, at) {
            let p = at(0);
            for (let i = 1; i <= steps; i++) {
                const q = at(i / steps);
                strand(p, q);
                p = q;
            }
        }
        function span(a, b, bowX = 0) {
            const dx = b.x - a.x, dy = b.y - a.y;
            const slack = 1 - .72 * tension;
            const sag = Math.min(14, Math.abs(dx) * .055);
            trace(Math.max(3, Math.ceil(Math.hypot(dx, dy) / 21)), t => {
                const curve = 4 * slack * t * (1 - t);
                return { x: a.x + dx * t + bowX * curve, y: a.y + dy * t + sag * curve };
            });
        }
        // A doubled-back length of wool runs through the bare felt between the prints.
        const knot = points[5];
        span(points[4], knot, -r.width * .024);
        const loop = Math.min(38, r.width * .052) * (1 - .27 * tension);
        trace(34, t => {
            const angle = t * Math.PI * 2;
            return {
                x: knot.x + loop * (.44 * (1 - Math.cos(angle)) + .45 * Math.sin(angle)),
                y: knot.y + loop * (-.48 * (1 - Math.cos(angle)) + .49 * Math.sin(angle)),
            };
        });
        // Lay the main run over the return so the crossing reads as two strands.
        const route = [0, 4, 1, 2, 5, 3];
        for (let edge = 1; edge < route.length; edge++) {
            span(points[route[edge - 1]], points[route[edge]]);
        }
    };
}
