import { existsSync, copyFileSync } from "node:fs";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { createRequire } from "node:module";

const sharp = createRequire(import.meta.url)("sharp");
const root = import.meta.dirname;
const art = join(root, "public", "art");
const web = join(art, "web");
const htmlPath = join(root, "public", "index.html");
const serverPath = join(root, "server.mjs");

let html = await readFile(htmlPath, "utf8");
let server = await readFile(serverPath, "utf8");

function replace(source, pattern, value, label) {
  if (!pattern.test(source)) {
    throw new Error("Missing " + label + ". No code files changed.");
  }
  return source.replace(pattern, () => value);
}

const fields = `<form id="application" method="post" aria-describedby="form-preview-note">
    <h2>Apply to Pixel Club</h2>
    <p id="preferences" aria-live="polite">Primary: Required · Secondary: Optional</p>
    <p id="form-preview-note">Application preview. Responses are not saved.</p>

    <label>Name <input name="name" autocomplete="name" maxlength="100" required></label>
    <label>Email Address <input name="email" type="email" autocomplete="email" maxlength="254" required></label>

    <label>Institution
      <select name="institution" required>
        <option value="">Choose your institution</option>
        <option>Sri Aurobindo Institute of Technology (SAIT)</option>
        <option>Sri Aurobindo Institute of Pharmacy (SAIP)</option>
        <option>Sri Aurobindo Institute of Management and Science (SAIMS)</option>
        <option>Arena Animation</option>
        <option>Centre of Design Studies (CDS)</option>
      </select>
    </label>

    <label>Course / Branch <input name="course" maxlength="120" required></label>

    <label>Current Year
      <select name="year" required>
        <option value="">Choose your year</option>
        <option>1st Year</option>
        <option>2nd Year</option>
        <option>3rd Year</option>
        <option>4th Year</option>
        <option>Other</option>
      </select>
    </label>

    <label>WhatsApp Number <input name="whatsapp" type="tel" autocomplete="tel" maxlength="30" required></label>
    <button id="submit" type="submit" disabled>Check application</button>
    <p id="status" role="status"></p>
  </form>`;

const css = `
  #application select {
    display: block;
    width: 100%;
    min-height: 48px;
    margin-top: .35rem;
    padding: .55rem;
    border: 2px solid var(--pixel-edge, var(--line));
    border-radius: 0;
    background: var(--pixel-field, var(--panel));
    color: var(--pixel-text, var(--ink));
    box-shadow: 2px 2px 0 var(--pixel-shadow, var(--accent));
    font: inherit;
  }

  #application select:focus-visible {
    outline: 3px solid var(--pixel-focus, var(--accent));
    outline-offset: 4px;
  }

  #form-preview-note { color: var(--muted); }
`;

const loader = `  let artPass = 0;

  function loadCardImage(card, mode) {
    const image = card.querySelector("img");
    image.loading = mode === "grid" ? "lazy" : "eager";
    image.fetchPriority = mode === "front" ? "high" : "low";

    if (!image.hasAttribute("src")) {
      const stem = image.dataset.stem;
      image.sizes = "(max-width: 480px) calc(100vw - 36px), 448px";
      image.srcset = "/art/web/" + stem + "-640.webp 640w, /art/web/" + stem + "-1280.webp 1280w";
      image.src = "/art/web/" + stem + "-640.webp";
    }

    return image;
  }

  function loadVisibleArt() {
    const pass = ++artPass;
    const cards = Array.from(deck.children);

    if (grid) {
      cards.forEach(card => loadCardImage(card, "grid"));
      return;
    }

    const front = loadCardImage(cards[current], "front");
    const backs = cards.filter(card =>
      card.dataset.depth === "1" || card.dataset.depth === "2"
    );

    void front.decode().catch(() => {}).then(() => {
      if (pass === artPass) backs.forEach(card => loadCardImage(card, "back"));
    });
  }

  function renderStack(`;

if (!html.includes('id="form-preview-note"')) {
  html = replace(
    html, /<form\b[^>]*\bid=["']application["'][^>]*>[\s\S]*?<\/form>/,
    fields, "the application form"
  );
  html = replace(html, /<\/style>/, css + "\n</style>", "the main stylesheet");
  html = replace(
    html, /url\(["']\/art\/pixel-pattern\.png["']\)/,
    'url("/art/web/pixel-pattern.webp")', "the background pattern"
  );
  html = replace(
    html, /src=["']\/art\/logo\.png["']/,
    'src="/art/web/logo.webp" decoding="async"', "the logo"
  );
  html = replace(
    html, /    image\.addEventListener\("error",[\s\S]*?image\.src = "\/art\/" \+ file;/,
    `    image.decoding = "async";
    image.dataset.stem = "card" + number;

    image.addEventListener("error", () => {
      if (!image.dataset.original) {
        image.dataset.original = "true";
        image.removeAttribute("srcset");
        image.src = "/art/" + file;
      } else {
        image.hidden = true;
        fallback.hidden = false;
      }
    });`,
    "the original card image loader"
  );
  html = replace(html, /  function renderStack\(/, loader, "the card stack");
  html = replace(
    html, /byId\("current-role"\)\.textContent = titles\[current\];/,
    'byId("current-role").textContent = titles[current];\n    loadVisibleArt();',
    "the current-role label"
  );
  html = replace(
    html,
    /  form\.addEventListener\("submit",[\s\S]*?(?=\n  try\s*\{\s*const response = await fetch\("\/roles\.json")/,
    `  form.addEventListener("submit", event => {
    event.preventDefault();
    if (primary !== null && form.reportValidity()) {
      status.textContent = "All required fields are filled. Responses are not saved in this preview.";
    }
  });
`,
    "the old submission handler"
  );

  html = html.replace(/^[ \t]*let sending = false;\r?\n/m, "")
    .replace("sending || (!mainChoice && role === primary)", "!mainChoice && role === primary")
    .replace("sending || primary === null", "primary === null");
}

const variants = [
  ...Array.from({ length: 8 }, (_, index) =>
    [640, 1280].map(width => [
      "card" + (index + 1),
      width,
      "card" + (index + 1) + "-" + width + ".webp"
    ])
  ).flat(),
  ["logo", 640, "logo.webp"],
  ["pixel-pattern", 900, "pixel-pattern.webp"]
];

if (
  !server.includes('"/art/web/logo.webp"') &&
  !/express\.static\s*\(\s*publicDir\s*\)/.test(server)
) {
  const entries = variants.map(([, , file]) =>
    JSON.stringify(["/art/web/" + file, ["art/web/" + file, "image/webp"]])
  ).join(",\n    ");

  server = replace(
    server, /const files\s*=\s*new Map\(\s*\[/,
    "const files = new Map([\n    " + entries + ",", "the local server file list"
  );
}

await mkdir(web, { recursive: true });

for (const [stem, width, file] of variants) {
  await sharp(join(art, stem + ".png"))
    .resize({ width })
    .toColourspace("srgb")
    .webp({ lossless: true, effort: 4 })
    .toFile(join(web, file));
}

for (const [path, contents] of [[htmlPath, html], [serverPath, server]]) {
  const backup = join(
    root,
    path === htmlPath ? "index.html.before-frontend" : "server.mjs.before-frontend"
  );

  if (!existsSync(backup)) copyFileSync(path, backup);
  await writeFile(path, contents);
}

console.log("Form preview and optimized display copies created.");