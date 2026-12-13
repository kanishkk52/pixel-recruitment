(function runStickers() {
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
})();
