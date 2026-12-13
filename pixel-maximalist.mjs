import {
  mkdirSync, readFileSync, writeFileSync, existsSync, copyFileSync, constants
} from "node:fs";
import { inflateRawSync } from "node:zlib";
import { join } from "node:path";

const root = import.meta.dirname;
const htmlPath = join(root, "public", "index.html");
const serverPath = join(root, "server.mjs");
const fontDir = join(root, "public", "fonts");

const fonts = [
  ["nohemi-font-family.zip", "Nohemi-Regular-BF6a4e01a26b011.ttf", "nohemi-regular.ttf", "font/ttf"],
  ["nohemi-font-family.zip", "Nohemi-Medium-BF6a4e01a26b011.ttf", "nohemi-medium.ttf", "font/ttf"],
  ["Working.zip", "working.otf", "working.otf", "font/otf"],
  ["Inter.zip", "static/Inter_18pt-SemiBold.ttf", "inter-semibold.ttf", "font/ttf"]
];

function getZipEntry(zip, name) {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error("Invalid ZIP archive.");
  let row = zip.readUInt32LE(end + 16);

  for (let i = 0; i < zip.readUInt16LE(end + 10); i++) {
    const nameLength = zip.readUInt16LE(row + 28);
    const nameStart = row + 46;

    if (zip.toString("utf8", nameStart, nameStart + nameLength) === name) {
      const header = zip.readUInt32LE(row + 42);
      const start = header + 30 + zip.readUInt16LE(header + 26) + zip.readUInt16LE(header + 28);
      const bytes = zip.subarray(start, start + zip.readUInt32LE(row + 20));
      const compression = zip.readUInt16LE(row + 10);
      if (compression === 0) return bytes;
      if (compression === 8) return inflateRawSync(bytes);
      throw new Error("Unsupported ZIP compression for " + name);
    }

    row = nameStart + nameLength + zip.readUInt16LE(row + 30) + zip.readUInt16LE(row + 32);
  }

  throw new Error("Font file not found in the archive: " + name);
}

const css = `
@font-face { font-family: Nohemi; src: url("/fonts/nohemi-regular.ttf"); font-weight: 400; font-display: swap; }
@font-face { font-family: Nohemi; src: url("/fonts/nohemi-medium.ttf"); font-weight: 500; font-display: swap; }
@font-face { font-family: Working; src: url("/fonts/working.otf"); font-display: swap; }
@font-face { font-family: Inter; src: url("/fonts/inter-semibold.ttf"); font-weight: 600; font-display: swap; }

:root {
  font-family: Working, system-ui, sans-serif;
  --tape: #ffe238;
  --grid-ink: #91adff24;
  --grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}
:root[data-theme="light"] { --grid-ink: #204bc41c; }

body {
  position: relative;
  background:
    radial-gradient(circle at 15% 18%, #5782ff36, transparent 31rem),
    repeating-linear-gradient(0deg, transparent 0 23px, var(--grid-ink) 24px 25px),
    repeating-linear-gradient(90deg, transparent 0 23px, var(--grid-ink) 24px 25px),
    var(--bg);
}

h1, h2, h3, .club, .intro-copy { font-family: Nohemi, system-ui, sans-serif; font-weight: 500; }
button { font-family: Inter, system-ui, sans-serif; font-weight: 600; }

header {
  position: relative;
  z-index: 4;
  padding-bottom: .55rem;
  border-bottom: 2px dashed var(--line);
}

.club { font-size: 1.35rem; }
.headline-row { display: block; }

#headline {
  margin-block: 1rem 1.5rem;
  font-size: clamp(2.8rem, 10.5vw, 7.8rem);
  letter-spacing: -.065em;
  line-height: .87;
}

#headline em {
  font-style: normal;
  display: inline-block;
  color: #0b1537;
  background: var(--tape);
  padding: .07em .14em .09em;
  transform: rotate(-4deg);
  box-shadow: .045em .06em #5479ff;
}

.intro-copy span { animation-name: type-slam; line-height: 1; }
.intro-copy span:first-child { transform-origin: left; }
.intro-copy span:nth-child(2) { transform-origin: right; }
.intro-copy span:nth-child(3) {
  background: var(--tape);
  color: #102048;
  padding: .08em .18em;
  box-shadow: .06em .06em #436bff;
  text-shadow: none;
}

@keyframes type-slam {
  0% {
    clip-path: inset(0 0 100%);
    transform: translateY(.38em) skewX(-22deg) scale(.88);
    opacity: 0;
  }
  72% {
    clip-path: inset(0);
    transform: translateY(-.04em) skewX(6deg) scale(1.04);
    opacity: 1;
  }
  100% { clip-path: inset(0); transform: none; opacity: 1; }
}

#theme {
  display: grid;
  place-items: center;
  width: 44px;
  padding: 0;
  font-size: 1.45rem;
  line-height: 1;
}
#theme[aria-pressed="true"] { color: var(--text); background: var(--panel); }
.desk-tools { display: flex; gap: .45rem; align-items: center; }
#theme [data-icon] { display: none; }
:root[data-theme="dark"] #theme [data-icon="sun"],
:root[data-theme="light"] #theme [data-icon="moon"] { display: block; }
#sticker-tip { margin: .65rem 0 1.5rem; color: var(--muted); }

#deck article {
  border: 0;
  border-radius: 0;
  padding: 0;
  box-shadow: none;
  background: transparent;
}
#deck .art { background: transparent; border-radius: 0; }
#deck .art::before, #deck .art::after { content: none; }
#deck [data-depth="1"] .art, #deck [data-depth="2"] .art { visibility: visible; }
#deck [data-depth="1"] .art { opacity: .68; }
#deck [data-depth="2"] .art { opacity: .42; }
#deck .missing { background: var(--panel); color: var(--text); }
#deck .choices { margin-top: .15rem; }
.deck.grid { gap: 1.5rem 1rem; }

#sticker-layer {
  position: absolute;
  inset: 0 0 auto;
  height: 0;
  z-index: 3;
  pointer-events: none;
}

.collage-piece {
  position: absolute;
  width: var(--w);
  height: var(--h);
  transform: translate3d(var(--left), var(--top), 0);
  pointer-events: none;
}
.collage-piece[data-held] { z-index: 9; }

.collage-piece .face {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: var(--tape);
  transform: rotate(var(--tilt));
  color: #101738;
  font: 600 .66rem/1 Inter, sans-serif;
  letter-spacing: .07em;
  white-space: nowrap;
  transition: transform .18s ease, filter .18s ease;
}

.collage-piece[data-held] .face {
  transform: perspective(170px) rotate(var(--tilt)) rotateY(-24deg) scale(1.12);
  filter: drop-shadow(3px 8px 5px #0a13346c);
}

.collage-piece.tape .face {
  padding-left: 16px;
  transform-origin: right center;
  clip-path: polygon(0 0, 98% 4%, 97% 22%, 100% 33%, 98% 59%, 100% 72%, 98% 98%, 0 100%, 3% 73%, 0 56%, 2% 36%);
  background: linear-gradient(110deg, #ab820e 0, #fff6a1 12%, #ffe238 22%, #ffd020);
}

.collage-piece.holo .face {
  overflow: hidden;
  isolation: isolate;
  border: 1px solid #fff;
  border-radius: 53% 47% 48% 52% / 56% 44% 56% 44%;
  font-size: 1.8rem;
  background: linear-gradient(130deg, #76a4ff, #f3b5ff, #f5ffbb, #98efff, #7f8aff);
  background-size: 230% 230%;
  animation: sticker-foil 5s ease-in-out infinite alternate;
}

.collage-piece.holo .face::after {
  content: "";
  position: absolute;
  inset: 0;
  background: var(--grain);
  opacity: .48;
  mix-blend-mode: soft-light;
}

@keyframes sticker-foil { to { background-position: 100% 100%; } }

.collage-piece button {
  position: absolute;
  top: 50%;
  left: 0;
  transform: translateY(-50%);
  width: 44px;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #111936;
  pointer-events: auto;
  touch-action: none;
  cursor: grab;
}

.collage-piece button:focus-visible { outline: 3px solid #446dff; box-shadow: 0 0 0 6px #fff; }
.collage-piece[data-held] button { cursor: grabbing; }
.collage-piece.holo button { width: 100%; height: 100%; }
.collage-piece.tape button::after { content: "↖"; font-size: .8rem; }
`;

function installCollage() {
  const theme = document.getElementById("theme");

  function updateThemeIcon() {
    const dark = document.documentElement.dataset.theme === "dark";
    const label = dark ? "Switch to light theme" : "Switch to dark theme";
    theme.removeAttribute("aria-pressed");
    theme.setAttribute("aria-label", label);
    theme.title = label;
  }

  new MutationObserver(updateThemeIcon).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"]
  });
  updateThemeIcon();

  const layer = document.getElementById("sticker-layer");
  const live = document.getElementById("sticker-status");
  const headline = document.getElementById("headline");

  const items = [
    { kind: "tape", text: "PIXEL CLUB", name: "Pixel Club tape", width: 128, height: 32, angle: -11, edge: "right", anchor: 0.14 },
    { kind: "holo", text: "✦", name: "Holographic star sticker", width: 56, height: 56, angle: 17, edge: "right", anchor: 0.66 },
    { kind: "tape", text: "JOIN US", name: "Join Us tape", width: 108, height: 29, angle: 10, edge: "left", anchor: 1.14 }
  ];

  function place(item, x, y) {
    const width = document.documentElement.clientWidth;
    const height = document.querySelector("main").scrollHeight;
    item.x = Math.max(3, Math.min(x, width - item.width - 3));
    item.y = Math.max(3, Math.min(y, height - item.height - 3));
    item.node.style.setProperty("--left", item.x + "px");
    item.node.style.setProperty("--top", item.y + "px");
  }

  function defaultPosition(item) {
    const box = headline.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const right = Math.min(width - item.width - 8, box.right - item.width);
    const top = box.top + window.scrollY + box.height * item.anchor;
    return [item.edge === "left" ? box.left : right, top];
  }

  function lift(item) {
    item.origin = [item.x, item.y];
    item.node.dataset.held = "";
  }

  function putDown(item, undo = false) {
    if (undo) place(item, ...item.origin);
    delete item.node.dataset.held;
    item.origin = null;
    live.textContent = item.name + (undo ? " returned." : " placed.");
  }

  for (const item of items) {
    const node = document.createElement("div");
    item.node = node;
    node.className = "collage-piece " + item.kind;
    node.style.setProperty("--w", item.width + "px");
    node.style.setProperty("--h", item.height + "px");
    node.style.setProperty("--tilt", item.angle + "deg");

    const face = document.createElement("span");
    face.className = "face";
    face.setAttribute("aria-hidden", "true");
    face.textContent = item.text;

    const handle = document.createElement("button");
    handle.type = "button";
    handle.setAttribute("aria-label", "Peel " + item.name);
    handle.setAttribute("aria-describedby", "sticker-tip");
    node.append(face, handle);
    layer.append(node);
    place(item, ...defaultPosition(item));

    let pointer;

    handle.addEventListener("pointerdown", event => {
      if (event.button !== 0 || pointer) return;
      lift(item);
      pointer = { id: event.pointerId, x: event.pageX - item.x, y: event.pageY - item.y };
      handle.setPointerCapture(event.pointerId);
    });

    handle.addEventListener("pointermove", event => {
      if (pointer?.id !== event.pointerId) return;
      place(item, event.pageX - pointer.x, event.pageY - pointer.y);
    });

    function finish(event, undo) {
      if (pointer?.id !== event.pointerId) return;
      pointer = null;
      item.moved = !undo || item.moved;
      putDown(item, undo);
    }

    handle.addEventListener("pointerup", event => finish(event, false));
    handle.addEventListener("pointercancel", event => finish(event, true));
    handle.addEventListener("lostpointercapture", event => finish(event, true));

    handle.addEventListener("click", event => {
      if (event.detail !== 0 || pointer) return;

      if (item.origin) {
        item.moved = true;
        putDown(item);
      } else {
        lift(item);
        live.textContent = item.name + " lifted. Move with arrow keys. Press Enter to place.";
      }
    });

    handle.addEventListener("keydown", event => {
      if (!item.origin || pointer) return;
      const directions = {
        ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]
      };

      if (event.key === "Escape") {
        event.preventDefault();
        putDown(item, true);
      } else if (directions[event.key]) {
        event.preventDefault();
        const [x, y] = directions[event.key];
        place(item, item.x + x * 18, item.y + y * 18);
      }
    });

    handle.addEventListener("blur", () => {
      if (item.origin && !pointer) putDown(item, true);
    });
  }

  function layout() {
    for (const item of items) {
      if (item.origin) continue;
      place(item, ...(item.moved ? [item.x, item.y] : defaultPosition(item)));
    }
  }

  const observer = new ResizeObserver(layout);
  observer.observe(headline);

  document.getElementById("reset-stickers").addEventListener("click", () => {
    for (const item of items) {
      if (item.origin) putDown(item, true);
      item.moved = false;
    }
    layout();
    live.textContent = "Stickers and tape reset.";
  });
}

let html = readFileSync(htmlPath, "utf8");
let server = readFileSync(serverPath, "utf8");

const oldTheme = /<button id="theme"[^>]*>[^<]*<\/button>/;
const oldHeadline = /<h1 id="headline"[^>]*>We Are Expanding Our Family\.<\/h1>/;
const logoRoute = '["/art/logo.png", ["art/logo.png", "image/png"]]';

if (!html.includes('id="sticker-layer"')) {
  if (!oldTheme.test(html) || !oldHeadline.test(html) || !server.includes(logoRoute)) {
    throw new Error("Use this updater with the complete three-file Pixel Club version from the previous reply.");
  }

  const copies = fonts.map(([archive, name, output]) => {
    const path = join(fontDir, output);
    return [path, existsSync(path) ? null : getZipEntry(readFileSync(join(root, archive)), name)];
  });

  mkdirSync(fontDir, { recursive: true });
  for (const [path, bytes] of copies) {
    if (bytes) writeFileSync(path, bytes);
  }

  for (const path of [htmlPath, serverPath]) {
    const backup = path + ".before-maximalist";
    if (!existsSync(backup)) copyFileSync(path, backup, constants.COPYFILE_EXCL);
  }

  html = html.replace("</head>", "<style>\n" + css + "\n</style>\n</head>");

  html = html.replace(oldTheme, `<div class="desk-tools">
    <button type="button" id="reset-stickers">Reset stickers</button>
    <button type="button" id="theme" aria-label="Switch theme">
      <span data-icon="sun" aria-hidden="true">☀</span>
      <span data-icon="moon" aria-hidden="true">☾</span>
    </button>
  </div>`);

  html = html.replace(oldHeadline, `<h1 id="headline" tabindex="-1">We Are <span class="headline-row">Expanding <em>Our Family.</em></span></h1>
  <p id="sticker-tip">Grab a folded tape end or a holo sticker to peel and move it. With a keyboard, press Enter to lift or place and use the arrow keys to move.</p>
  <span id="sticker-status" role="status" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></span>`);

  html = html.replace("</body>", '<div id="sticker-layer"></div>\n<script type="module">(' +
    installCollage.toString() + ")();</script>\n</body>");

  const fontRoutes = fonts.map(([, , output, type]) => JSON.stringify([
    "/fonts/" + output, ["fonts/" + output, type]
  ])).join(",\n    ");

  server = server.replace(logoRoute, logoRoute + ",\n    " + fontRoutes);
  writeFileSync(serverPath, server);
  writeFileSync(htmlPath, html);
}

console.log("Maximalist update ready. Restart with: node server.mjs");