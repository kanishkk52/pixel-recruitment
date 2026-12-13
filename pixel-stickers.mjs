import { readFileSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = import.meta.dirname;
const publicDir = join(root, "public");
const htmlFile = join(publicDir, "index.html");
const serverFile = join(root, "server.mjs");
const cssFile = join(publicDir, "pixel-polish.css");
const jsFile = join(publicDir, "pixel-polish.js");

const css = `
:root {
  --bg: #0e0e10;
  --panel: #1a1a1d;
  --pattern: #fff;
  --pattern-opacity: .085;
}

:root[data-theme="light"] {
  --bg: #fff;
  --panel: #fff;
  --pattern: #3573d0;
  --pattern-opacity: .19;
}

body {
  background: var(--bg);
  isolation: isolate;
  overflow-x: clip;
}

body::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: var(--pattern);
  opacity: var(--pattern-opacity);
  mask: url("/art/pixel-pattern.png") 0 0 / clamp(260px, 48vw, 580px) auto repeat;
}

main { overflow-x: visible; }
#application { background: var(--panel); }
#headline { line-height: 1; }
#headline em { margin-top: .07em; transform: rotate(-3deg); }

.lanyard {
  --band: clamp(33px, 5vw, 51px);
  width: 100vw;
  margin: 1rem calc(50% - 50vw);
  height: var(--band);
  border-block: 1px solid var(--line);
  background: #e6efff url("/art/pixel-lanyard.webp")
    repeat-x 0 50% / calc(var(--band) * 6) var(--band);
  box-shadow: 0 5px 18px #14287725;
  animation: pixel-band 16s linear infinite;
}

.lanyard.reverse { animation-direction: reverse; animation-duration: 19s; }
[data-lanyards-paused] .lanyard { animation-play-state: paused; }
@keyframes pixel-band { to { background-position: calc(var(--band) * 6) 50%; } }

.sticker-tools {
  display: flex;
  align-items: center;
  gap: .5rem 1rem;
  flex-wrap: wrap;
  margin: .55rem 0;
}

.sticker-tools p {
  flex: 1 1 15rem;
  margin: 0;
  color: var(--muted);
  line-height: 1.4;
}

.snap-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: center;
  gap: .4rem;
  min-height: clamp(94px, 13vw, 137px);
  margin: .2rem 0;
}

.snap-row[data-shift="1"] .snap-slot { justify-self: start; }
.snap-row[data-shift="2"] .snap-slot { justify-self: end; }

.snap-slot {
  display: grid;
  place-items: center;
  justify-self: center;
  position: relative;
  width: min(100%, clamp(70px, 12vw, 112px));
  aspect-ratio: 1;
  border-radius: 20%;
}

.snap-slot[data-candidate] {
  outline: 2px dashed var(--blue);
  background: color-mix(in srgb, var(--blue) 12%, transparent);
}

.sticker-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

@property --cut {
  syntax: "<percentage>";
  inherits: true;
  initial-value: 7%;
}

.pixel-sticker {
  position: relative;
  width: 91%;
  aspect-ratio: 1;
  min-height: 0;
  padding: 0;
  border: 0;
  border-radius: 18%;
  background: transparent;
  transform: rotate(var(--tilt));
  touch-action: none;
  user-select: none;
  cursor: grab;
  transition: --cut 120ms ease-out;
}

.pixel-sticker[data-lift] { cursor: grabbing; }
.pixel-sticker[data-carried] { opacity: 0; }

.pixel-sticker.sticker-ghost {
  position: fixed;
  z-index: 10;
  pointer-events: none;
  margin: 0;
}

.sticker-face, .sticker-curl {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.sticker-face {
  background: var(--print) center / contain no-repeat;
  clip-path: polygon(0 0, calc(100% - var(--cut)) 0, 100% var(--cut), 100% 100%, 0 100%);
}

.sticker-curl {
  clip-path: polygon(
    calc(100% - var(--cut)) 0,
    100% var(--cut),
    calc(100% - var(--cut) * .83) calc(var(--cut) * .82)
  );
  background: linear-gradient(135deg, #2c3e71 33%, #b7d2ec 47%, #fff 54%, #bfaff9 60%, #6473ad 73%);
  mask: var(--print) center / contain no-repeat;
  filter: drop-shadow(0 1px 2px #080e2866);
}

.sticker-face::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(115deg, transparent 33%, #e7fbff5c 50%, transparent 66%);
  mask: var(--print) center / contain no-repeat;
  mix-blend-mode: screen;
  opacity: .45;
}

.tape-sticker .sticker-face {
  inset: 28% 0;
  display: grid;
  place-items: center;
  color: #211900;
  background:
    linear-gradient(120deg, transparent 72%, #1d190d 73% 78%, transparent 79% 82%, #1d190d 83% 88%, transparent 89%),
    linear-gradient(#ffe35b, #e9b420);
  font: 600 .58rem Inter, sans-serif;
  padding-right: 22%;
}

.tape-sticker .sticker-curl {
  inset: 28% 0;
  mask: none;
  background: linear-gradient(135deg, #86621d, #fff0af, #916a20);
}

.intro { transition: opacity 440ms ease; }
.intro[data-leaving] { opacity: 0; pointer-events: none; }

.intro .logo { animation: logo-flow 2.2s cubic-bezier(.2, .75, .23, 1) both; }
.intro .logo::after { animation: logo-orbit 2.2s linear both; }
.intro::before { animation: logo-orbit 4.1s linear both; }

.intro .intro-copy span { animation: pixel-type 640ms cubic-bezier(.2, .75, .25, 1) both; }
.intro .intro-copy span:nth-child(1) { animation-delay: 1.5s; }
.intro .intro-copy span:nth-child(2) { animation-delay: 1.67s; }
.intro .intro-copy span:nth-child(3) { animation-delay: 1.84s; }

@keyframes logo-flow {
  0% { opacity: 0; transform: scale(.88) rotate(-9deg); filter: blur(7px); }
  24%, 60% { opacity: 1; transform: scale(1) rotate(0); filter: blur(0); }
  100% { opacity: 0; transform: scale(1.09) rotate(5deg); filter: blur(6px); }
}

@keyframes logo-orbit {
  from { transform: rotate(-55deg) scale(.88); opacity: .4; }
  52% { opacity: 1; }
  to { transform: rotate(108deg) scale(1.17); opacity: .5; }
}

@keyframes pixel-type {
  from { opacity: 0; transform: translateY(.25em); filter: blur(5px); }
  to { opacity: 1; transform: translateY(0); filter: blur(0); }
}
`;

function runStickers() {
  const byId = id => document.getElementById(id);
  const theme = byId("theme");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function labelTheme() {
    const dark = document.documentElement.dataset.theme === "dark";
    theme.removeAttribute("aria-pressed");
    theme.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  }

  new MutationObserver(labelTheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"]
  });
  labelTheme();

  const pause = byId("pause-lanyards");
  const showPause = () => { pause.hidden = reduced.matches; };
  reduced.addEventListener("change", showPause);
  showPause();

  pause.addEventListener("click", () => {
    const paused = document.documentElement.toggleAttribute("data-lanyards-paused");
    pause.textContent = paused ? "Play strips" : "Pause strips";
  });

  const slots = [];

  for (const row of document.querySelectorAll(".snap-row")) {
    for (let i = 0; i < 3; i++) {
      const slot = document.createElement("div");
      slot.className = "snap-slot";
      row.append(slot);
      slots.push(slot);
    }
  }

  const home = [0, 2, 3, 5, 7, 8, 9, 11, 4];
  const angles = [-13, 10, -8, 15, 9, -15, -8, 11, -10];
  const live = byId("sticker-live");
  const pieces = [];
  let active = null;
  let scrollFrame = 0;

  function mark(slot) {
    if (!active || active.target === slot) return;
    active.target?.removeAttribute("data-candidate");
    active.target = slot;
    slot?.setAttribute("data-candidate", "");
  }

  function free() {
    return slots.filter(slot => !slot.firstElementChild || slot === active.home);
  }

  function nearest(x, y) {
    let best = Infinity;
    let target = active.home;

    for (const slot of free()) {
      const box = slot.getBoundingClientRect();
      const distance = Math.hypot(x - box.x - box.width / 2, y - box.y - box.height / 2);

      if (distance < best) {
        best = distance;
        target = slot;
      }
    }

    return target;
  }

  function finish(destination) {
    if (!active) return;

    const drag = active;
    const from = (drag.ghost || drag.button).getBoundingClientRect();
    const keepFocus = document.activeElement === drag.button;
    mark(null);
    active = null;
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
    drag.ghost?.remove();

    drag.button.removeAttribute("data-carried");
    drag.button.removeAttribute("data-lift");
    drag.button.style.removeProperty("--cut");
    destination.append(drag.button);
    if (keepFocus) drag.button.focus({ preventScroll: true });

    if (!reduced.matches && drag.moved) {
      const to = drag.button.getBoundingClientRect();
      const tilt = drag.button.style.getPropertyValue("--tilt");
      drag.button.animate([
        {
          transform: "translate(" + (from.x - to.x) + "px," + (from.y - to.y) +
            "px) rotate(" + tilt + ") scale(1.07)"
        },
        { transform: "rotate(" + tilt + ") scale(.96)", offset: .8 },
        { transform: "rotate(" + tilt + ")" }
      ], { duration: 280, easing: "cubic-bezier(.2,.72,.24,1)" });
    }

    live.textContent = drag.button.getAttribute("aria-label") +
      " placed at spot " + (slots.indexOf(destination) + 1) + ".";
  }

  function track() {
    if (!active?.ghost) return;

    const x = active.x - active.grabX;
    const y = active.y - active.grabY;
    active.ghost.style.left = x + "px";
    active.ghost.style.top = y + "px";
    mark(nearest(x + active.width / 2, y + active.height / 2));
  }

  function scrollNearEdge() {
    if (!active?.ghost) return;

    const edge = 65;
    const y = active.y;
    const speed = y < edge
      ? -Math.min(15, (edge - y) / 4)
      : y > innerHeight - edge
        ? Math.min(15, (y - innerHeight + edge) / 4)
        : 0;

    if (speed) window.scrollBy(0, speed);
    track();
    scrollFrame = requestAnimationFrame(scrollNearEdge);
  }

  function attach(button) {
    button.addEventListener("pointerdown", event => {
      if (active || event.button !== 0) return;

      const rect = button.getBoundingClientRect();
      active = {
        button,
        home: button.parentElement,
        id: event.pointerId,
        target: null,
        x: event.clientX,
        y: event.clientY,
        startX: event.clientX,
        startY: event.clientY,
        grabX: event.clientX - rect.left,
        grabY: event.clientY - rect.top,
        width: button.offsetWidth,
        height: button.offsetHeight,
        moved: false
      };

      button.dataset.lift = "";
      button.style.setProperty("--cut", "18%");
      button.setPointerCapture(event.pointerId);
    });

    button.addEventListener("pointermove", event => {
      if (active?.button !== button || active.id !== event.pointerId) return;

      active.x = event.clientX;
      active.y = event.clientY;
      const distance = Math.hypot(active.x - active.startX, active.y - active.startY);
      button.style.setProperty("--cut", Math.min(58, 18 + distance * 1.28) + "%");

      if (!active.ghost && distance >= 29) {
        const ghost = button.cloneNode(true);
        ghost.classList.add("sticker-ghost");
        ghost.setAttribute("aria-hidden", "true");
        ghost.tabIndex = -1;
        ghost.style.width = active.width + "px";
        ghost.style.height = active.height + "px";
        active.ghost = ghost;
        active.moved = true;
        document.body.append(ghost);
        button.dataset.carried = "";
        scrollFrame = requestAnimationFrame(scrollNearEdge);
      }

      track();
    });

    button.addEventListener("pointerup", event => {
      if (active?.button === button && active.id === event.pointerId) {
        finish(active.target || active.home);
      }
    });

    for (const type of ["pointercancel", "lostpointercapture"]) {
      button.addEventListener(type, event => {
        if (active?.button === button && active.id === event.pointerId) finish(active.home);
      });
    }

    button.addEventListener("click", event => {
      if (event.detail !== 0) return;

      if (!active) {
        active = { button, home: button.parentElement, target: null, moved: false };
        mark(active.home);
        button.dataset.lift = "";
        button.style.setProperty("--cut", "53%");
        live.textContent = "Lifted. Use the arrow keys to choose a spot.";
      } else if (active.button === button && active.id == null) {
        finish(active.target);
      }
    });

    button.addEventListener("keydown", event => {
      if (active?.button !== button || active.id != null) return;
      if (event.key === "Escape") return finish(active.home);
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;

      event.preventDefault();
      const available = free();
      const direction = ["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 1;
      const index = available.indexOf(active.target);
      const target = available[(index + direction + available.length) % available.length];
      mark(target);
      target.scrollIntoView({ block: "nearest" });
      live.textContent = "Spot " + (slots.indexOf(target) + 1) + " of " + slots.length + ".";
    });

    button.addEventListener("blur", () => {
      if (active?.button === button && active.id == null) finish(active.home);
    });
  }

  for (let i = 0; i < home.length; i++) {
    const tape = i === 8;
    const button = document.createElement("button");

    button.type = "button";
    button.className = "pixel-sticker" + (tape ? " tape-sticker" : "");
    button.setAttribute("aria-label", tape ? "Yellow Pixel tape" : "Sticker " + (i + 1));
    button.setAttribute("aria-describedby", "sticker-hint");
    button.style.setProperty("--tilt", angles[i] + "deg");
    button.innerHTML =
      '<span class="sticker-face" aria-hidden="true"></span>' +
      '<span class="sticker-curl" aria-hidden="true"></span>';

    if (tape) {
      button.firstElementChild.textContent = "PIXEL CLUB";
    } else {
      const url = "/art/stick" + (i + 1) + ".png";
      button.style.setProperty("--print", 'url("' + url + '")');
      button.hidden = true;
      const check = new Image();
      check.onload = () => { button.hidden = false; };
      check.src = url;
    }

    pieces.push(button);
    slots[home[i]].append(button);
    attach(button);
  }

  byId("reset-stickers").addEventListener("click", () => {
    if (active) finish(active.home);
    pieces.forEach((button, i) => slots[home[i]].append(button));
    live.textContent = "Stickers reset.";
  });
}

const introCode = `if (!motion.matches) {
    const intro = byId("intro");
    const main = byId("main");
    const skip = byId("skip");
    intro.hidden = false;
    main.inert = true;
    let leaving = false;
    const timer = setTimeout(dismiss, 3420);

    function dismiss() {
      if (leaving) return;
      leaving = true;
      clearTimeout(timer);
      const focusWasInside = intro.contains(document.activeElement);
      intro.dataset.leaving = "";

      function complete() {
        intro.hidden = true;
        main.inert = false;
        if (focusWasInside) byId("headline").focus({ preventScroll: true });
      }

      setTimeout(complete, motion.matches ? 0 : 440);
    }

    skip.addEventListener("click", dismiss);
    intro.addEventListener("keydown", event => {
      if (event.key === "Escape") dismiss();
    });
    skip.focus({ preventScroll: true });
  }

  const deck = byId("deck");`;

const controls = `
<div class="sticker-tools">
  <p id="sticker-hint">Peel a sticker and drop it near an open spot. With a keyboard, press Enter to lift or place and use the arrows to pick a spot.</p>
  <button type="button" id="reset-stickers">Reset stickers</button>
  <button type="button" id="pause-lanyards">Pause strips</button>
  <span class="sticker-sr" id="sticker-live" role="status"></span>
</div>`;

const row = shift => '<div class="snap-row" data-shift="' + shift + '"></div>';
const band = '<div class="lanyard reverse" aria-hidden="true"></div>';

let html = readFileSync(htmlFile, "utf8");
let server = readFileSync(serverFile, "utf8");

function edit(source, pattern, value, name) {
  if (!pattern.test(source)) {
    throw new Error("Could not find " + name + ". No project files changed.");
  }
  return source.replace(pattern, typeof value === "function" ? value : () => value);
}

if (!/id=["']sticker-hint["']/.test(html)) {
  html = html
    .replace(/<section\b[^>]*\bclass=["'][^"']*\bpeel-area\b[^"']*["'][^>]*>[\s\S]*?<\/section>/gi, "")
    .replace(/<div\b[^>]*\bid=["']sticker-layer["'][^>]*>\s*<\/div>\s*<script\b[^>]*>\s*\(function installCollage\b[\s\S]*?<\/script>/gi, "")
    .replace(/<(p|span|button)\b[^>]*\bid=["'](?:sticker-tip|sticker-status|reset-stickers|pause-lanyards)["'][^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<div\b[^>]*\bclass=["'][^"']*\blanyard\b[^"']*["'][^>]*>\s*<\/div>/gi, "");

  html = edit(
    html, /<h1\b[^>]*\bid=["']headline["'][^>]*>[\s\S]*?<\/h1>/i,
    heading => heading + controls + row(0) + '<div class="lanyard" aria-hidden="true"></div>',
    "the heading with id=headline"
  );
  html = edit(
    html, /<form\b[^>]*\bid=["']application["'][^>]*>/i,
    form => row(1) + band + row(2) + form,
    "the form with id=application"
  );
  html = edit(
    html, /<\/form>\s*<\/main>/i,
    "</form>" + band + row(1) + "</main>",
    "the end of the application form"
  );

  html = html.replace(
    /(<button\b[^>]*\bid=["']theme["'][^>]*>)[^<]*(<\/button>)/i,
    '$1<span data-icon="sun" aria-hidden="true">☀</span><span data-icon="moon" aria-hidden="true">☾</span>$2'
  );

  const intro = typeof introCode === "string" ? introCode : introducer;
  html = edit(
    html, /if\s*\(\s*!motion\.matches\s*\)\s*\{[\s\S]*?const deck\s*=\s*byId\(["']deck["']\);/,
    intro, "the original logo intro"
  );

  if (/function renderStack\(behind = current \+ 1\)/.test(html)) {
    html = edit(
      html, /function renderStack\(behind = current \+ 1\)\s*\{\s*const third = [^;]+;/,
      "const wrap = index => (index + titles.length) % titles.length;\n" +
      "  function renderStack(behind = wrap(current + 1)) {\n" +
      "    const third = wrap(behind === wrap(current - 1) ? current + 1 : behind + 1);",
      "the original card stack"
    );
    html = edit(
      html, /async function move\(direction, offset = 0\)\s*\{[\s\S]*?(?=moving = true;)/,
      "async function move(direction, offset = 0, exit = -direction) {\n" +
      "    if (moving || grid || !titles.length) return;\n" +
      "    const target = wrap(current + direction);\n    ",
      "the original swipe function"
    );
    html = edit(
      html, /const target = current \+ \(delta < 0 \? 1 : -1\);[\s\S]*?(?=deck\.classList\.add\("dragging"\))/,
      "gesture.offset = Math.max(-125, Math.min(125, delta));\n    ",
      "the original drag handler"
    );
    html = html
      .replace(/^[ \t]*(?:back|next)\.setAttribute\("aria-disabled"[^\n]*\n/gm, "")
      .replace("transform(-direction * (deck.clientWidth + 50))", "transform(exit * (deck.clientWidth + 50))")
      .replace(", preview: current + 1", "")
      .replace("void move(delta < 0 ? 1 : -1, offset);", "void move(1, offset, Math.sign(delta));")
      .replaceAll("Swipe or use the arrows.", "Swipe either way for the next position.");
  }
}

if (!/href=["']\/pixel-polish\.css["']/.test(html)) {
  html = edit(html, /<\/head>/i, '<link rel="stylesheet" href="/pixel-polish.css">\n</head>', "</head>");
}
if (!/src=["']\/pixel-polish\.js["']/.test(html)) {
  html = edit(html, /<\/body>/i, '<script type="module" src="/pixel-polish.js"></script>\n</body>', "</body>");
}

const routes = [
  ["/pixel-polish.css", "text/css"],
  ["/pixel-polish.js", "text/javascript"],
  ["/art/pixel-pattern.png", "image/png"],
  ["/art/pixel-lanyard.webp", "image/webp"],
  ...Array.from({ length: 8 }, (_, i) => ["/art/stick" + (i + 1) + ".png", "image/png"])
];

const missing = routes.filter(([url]) =>
  !server.includes('"' + url + '"') &&
  !server.includes("'" + url + "'") &&
  !(url.startsWith("/art/stick") && server.includes('const sticker = "art/stick"'))
);

if (missing.length && !/express\.static\s*\(\s*publicDir\s*\)/.test(server)) {
  const entries = missing.map(([url, type]) =>
    JSON.stringify([url, [url.slice(1), type]])
  ).join(",\n    ");

  server = edit(
    server, /const files\s*=\s*new Map\(\s*\[/,
    opener => opener + "\n    " + entries + ",",
    "the server's static file list"
  );
}

const extra = `
#theme [data-icon] { display:none; }
:root[data-theme="dark"] #theme [data-icon="sun"],
:root[data-theme="light"] #theme [data-icon="moon"] { display:inline; }
#deck article { border:0; border-radius:0; padding:0; box-shadow:none; background:transparent; }
#deck .art { background:transparent; border-radius:0; }
#deck .art::before, #deck .art::after { content:none; }
#deck [data-depth="1"] .art, #deck [data-depth="2"] .art { visibility:visible; }
#deck [data-depth="1"] .art { opacity:.68; }
#deck [data-depth="2"] .art { opacity:.42; }
`;

for (const [path, contents] of [
  [htmlFile, html],
  [serverFile, server],
  [cssFile, css + extra],
  [jsFile, "(" + runStickers.toString() + ")();\n"]
]) {
  const backup = path + ".before-stickers";
  if (existsSync(path) && !existsSync(backup)) copyFileSync(path, backup);
  writeFileSync(path, contents);
}

for (const name of ["pixel-pattern.png", "pixel-lanyard.webp"]) {
  if (!existsSync(join(publicDir, "art", name))) {
    console.warn("Copy " + name + " from the previous ZIP into public/art.");
  }
}

console.log("Sticker update ready. Restart with node server.mjs.");