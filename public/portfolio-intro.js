const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function ease(start, end, time) {
  const u = clamp((time - start) / (end - start), 0, 1);
  return u * u * u * (10 + u * (-15 + 6 * u));
}

async function loadImage(url, priority = "auto") {
  const image = new Image();
  image.fetchPriority = priority;
  image.decoding = "async";
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

function fit(image, width, height, cover = false) {
  const scale = Math[cover ? "max" : "min"](
    width / image.naturalWidth, height / image.naturalHeight
  );
  return [image.naturalWidth * scale, image.naturalHeight * scale];
}

export async function playPortfolioIntro() {
  const root = document.documentElement;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const revealPage = () => root.classList.remove("intro-pending");

  if (motion.matches || !root.classList.contains("intro-pending")) {
    revealPage();
    return;
  }

  const intro = document.getElementById("portfolio-intro");
  const stage = document.getElementById("portfolio-stage");
  const canvas = document.getElementById("portfolio-canvas");
  const title = document.getElementById("portfolio-title");
  const mark = document.getElementById("portfolio-mark");
  const skip = document.getElementById("portfolio-skip");
  const main = document.getElementById("main");
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    revealPage();
    return;
  }

  // portfolio-zoom-images
  // compress-intro.mjs produces 1.webp through 15.webp, 13-hero.webp, and optional 16.webp.
  const folder = "/art/intro/web/";
  const heroNumber = 13;
  const belowHeroNumber = 16;
  const photos = new Map();
  const startup = new AbortController();
  let userInteracted;
  let detailedHero;

  const interrupted = new Promise(resolve => { userInteracted = resolve; });
  for (const type of ["pointerdown", "keydown", "scroll"]) {
    window.addEventListener(type, () => userInteracted("visitor"), {
      once: true, passive: true, signal: startup.signal
    });
  }

  const highResolution = loadImage(folder + heroNumber + "-hero.webp", "high").then(image => {
    detailedHero = image;
  });

  void (async () => {
    const logo = await loadImage("/art/logo.png", "low")
  ?? await loadImage("/art/web/logo.webp", "low");
    if (!logo) return;
    logo.alt = "Pixel Club";
    mark.replaceChildren(logo);
  })();

  const loading = Promise.all(Array.from({ length: belowHeroNumber }, async (_, index) => {
    const number = index + 1;
    const image = await loadImage(folder + number + ".webp", number === heroNumber ? "high" : "low");
    if (image) photos.set(number, image);
  }));

  const result = await Promise.race([Promise.all([loading, highResolution]), wait(3000), interrupted]);
  startup.abort();

  // Fail open if the assets are missing or the startup deadline already passed.
  if (result === "visitor" || motion.matches || !root.classList.contains("intro-pending") ||
      photos.size < 6 || !detailedHero || !stage.isConnected) {
    revealPage();
    return;
  }

  const gallery = [...photos.entries()]
    .filter(([number]) => number !== heroNumber)
    .map(([number, image]) => ({
      image,
      row: number === belowHeroNumber ? 3 : Math.floor((number - 1) / 5),
      column: number === belowHeroNumber ? 2 : (number - 1) % 5
    }));

  const slots = [
    { delay: .43, end: 1.46, direction: 1 },
    { delay: .22, end: 1.42, direction: -1 },
    { delay: 0, end: 1.38, direction: 1 },
    { delay: .22, end: 1.42, direction: -1 },
    { delay: .43, end: 1.46, direction: 1 }
  ];

  let pendingFrame = 0;
  let skipTime;
  let width;
  let height;
  let metrics;
  const playback = new AbortController();

  function measure() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (!width || !height) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4_500_000 / (width * height)));
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));

    const tall = width / height < 1;
    const tileWidth = Math.min(width * (tall ? .30 : .23), 420);
    const tileHeight = tall ? Math.min(tileWidth * 1.5, height * .245) : Math.min(tileWidth * .68, height * .28);
    const gapX = clamp(width * .011, 7, 20);
    const gapY = clamp(height * .066, 18, 78);
    const rowStride = tileHeight + gapY;
    const columnStride = tileWidth + gapX;
    const rowStart = (height - 2 * rowStride) / 2;
    const [heroWidth, heroHeight] = fit(detailedHero, tileWidth, tileHeight);
    const [endWidth, endHeight] = fit(detailedHero, width * .98, height * .96);
    metrics = {
      tileWidth, tileHeight, rowStride, columnStride, rowStart, heroWidth, heroHeight,
      endScale: endWidth / heroWidth,
      gallery: gallery.map(item => {
        const [drawWidth, drawHeight] = fit(item.image, tileWidth, tileHeight, true);
        return { ...item, drawWidth, drawHeight };
      })
    };
  }

  function finish() {
    cancelAnimationFrame(pendingFrame);
    playback.abort();
    const focused = intro.contains(document.activeElement);
    intro.hidden = true;
    main.inert = false;
    root.classList.remove("intro-active");
    revealPage();
    canvas.width = 1;
    canvas.height = 1;
    if (focused) document.getElementById("headline").focus({ preventScroll: true });
  }

  function requestSkip() {
    skipTime ??= performance.now();
  }

  skip.addEventListener("click", requestSkip, { signal: playback.signal });
  intro.addEventListener("keydown", event => {
    if (event.key === "Escape") requestSkip();
  }, { signal: playback.signal });
  window.addEventListener("resize", measure, { passive: true, signal: playback.signal });

  intro.style.opacity = "1";
  root.classList.add("intro-active");
  intro.hidden = false;
  main.inert = true;
  measure();

  if (!metrics) {
    finish();
    return;
  }

  skip.focus({ preventScroll: true });
  const started = performance.now();
  const duration = 6.55;
  const centerAt = 1.46;
  const zoomEnd = 2.87;

  function render(now) {
    const time = Math.max(0, (now - started) / 1000);
    const skipped = skipTime == null ? 0 : ease(skipTime, skipTime + 220, now);
    if (time >= duration || skipped >= 1 || motion.matches) {
      finish();
      return;
    }

    const { tileWidth, tileHeight, rowStride, columnStride, rowStart, heroWidth, heroHeight, endScale } = metrics;
    const offsets = slots.map((slot, index) =>
      slot.direction * height * (1 - ease(slot.delay, slot.end, time)) -
      height * (index % 2 ? -.035 : .045) * ease(1.06, zoomEnd, time)
    );

    const centerX = width / 2;
    const centerY = height / 2;

    // The whole middle column scrolls until the third row reaches center.
    offsets[2] = -rowStride + height * .62 * (1 - ease(0, centerAt, time));
    const heroY = rowStart + 2 * rowStride + offsets[2];

    // Keep the camera at 1x during the scroll, then zoom around the fixed center.
    const push = ease(centerAt, zoomEnd, time);
    const scale = Math.exp(Math.log(endScale) * push);
    const art = 1 - ease(2.96, 3.43, time);

    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    context.globalAlpha = 1;
    context.fillStyle = "#000";
    context.fillRect(0, 0, width, height);

    if (art > 0) {
      context.save();
      context.translate(centerX, centerY);
      context.scale(scale, scale);
      context.translate(-centerX, -centerY);
      context.imageSmoothingQuality = "medium";
      context.globalAlpha = art * (1 - ease(1.77, 2.75, time));

      if (context.globalAlpha > 0) {
        for (const item of metrics.gallery) {
          const x = width / 2 + (item.column - 2) * columnStride;
          const y = rowStart + item.row * rowStride + offsets[item.column] +
            (item.column % 2 ? tileHeight * .13 : 0);
          context.save();
          context.beginPath();
          context.rect(x - tileWidth / 2, y - tileHeight / 2, tileWidth, tileHeight);
          context.clip();
          context.drawImage(item.image, x - item.drawWidth / 2, y - item.drawHeight / 2, item.drawWidth, item.drawHeight);
          context.restore();
        }
      }

      context.globalAlpha = art;
      context.imageSmoothingQuality = "high";
      context.drawImage(detailedHero, centerX - heroWidth / 2, heroY - heroHeight / 2, heroWidth, heroHeight);
      context.restore();
    }

    const logoProgress = ease(3.87, 4.85, time);
const logoRotation = -360 * (1 - logoProgress);
const logoScale = .48 + .52 * logoProgress;

title.style.opacity = String(
  ease(2.47, 2.83, time) * (1 - ease(3.68, 4.00, time))
);
mark.style.opacity = String(ease(3.87, 4.28, time));
mark.style.transform = `rotate(${logoRotation}deg) scale(${logoScale})`;

const pageFade = ease(4.98, duration, time);
intro.style.opacity = String((1 - pageFade) * (1 - skipped));
    pendingFrame = requestAnimationFrame(render);
  }

  render(started);
  // Swap the black boot screen for the already-painted, opaque scene.
  revealPage();
}