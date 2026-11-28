// Spin the photographed reel faces in the plane of the deck. The spindles, tape
// path and metal housing stay in the underlying exposure.
export function recorderArt(id: string) {
  const reels = [
    { x: 981, y: 170, radius: 151, height: 106, slope: -8 },
    { x: 1306, y: 256, radius: 159, height: 115, slope: 5 },
  ];
  const faces = reels.map(({x,y,radius,height,slope}) => `
    <g transform="translate(${x} ${y}) rotate(${slope}) scale(${radius} ${height})" clip-path="url(#${id}-ring)">
      <g class="reel-face"><use href="#${id}-photo" transform="scale(${1/radius} ${1/height}) rotate(${-slope}) translate(${-x} ${-y})"/></g>
    </g>`).join("");
  return `<svg class="recorder-art" viewBox="0 0 1520 608" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">
    <defs><image id="${id}-photo" href="/art/night-recorder.webp" width="1520" height="608"/>
      <clipPath id="${id}-ring"><path clip-rule="evenodd" d="M .96 0 a .96 .96 0 1 0 -1.92 0 a .96 .96 0 1 0 1.92 0 Z M .2 0 a .2 .2 0 1 0 -.4 0 a .2 .2 0 1 0 .4 0 Z"/></clipPath>
    </defs><use href="#${id}-photo"/>${faces}</svg>`;
}
export function syncRecorder(audio: HTMLAudioElement, surface: HTMLElement) {
  audio.addEventListener("playing", () => { surface.dataset.rolling = "true"; });
  for (const event of ["pause", "ended", "waiting", "seeking", "emptied", "error"]) {
    audio.addEventListener(event, () => { surface.dataset.rolling = "false"; });
  }
}
