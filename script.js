const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");

async function playIntro() {
  const gsap = window.gsap;
  const pending = document.documentElement.classList;
  if (!gsap || !motion.matches) {
    pending.remove("intro-pending");
    return;
  }

  if (!pending.contains("intro-pending")) return;

  const intro = document.querySelector(".intro");
  const curtain = intro.querySelector(".intro-curtain");
  const mark = intro.querySelector(".intro-mark");
  const logo = document.querySelector(".logo");
  const pieces = [
    [".intro-emblem", { x: -64 }],
    [".intro-buzzy", { y: 40 }],
    [".intro-bee", { y: -40 }],
    [".intro-bakery", { x: 52 }],
  ];

  try {
    await logo.decode();
    if (!motion.matches || !pending.contains("intro-pending")) return;

    intro.hidden = false;
    pending.remove("intro-pending");
    const assembly = gsap.timeline({ defaults: { duration: 0.86, ease: "power3.out" } });
    pieces.forEach(([selector, offset], index) => {
      assembly.fromTo(intro.querySelector(selector), { ...offset, opacity: 0 }, { x: 0, y: 0, opacity: 1 }, 0.12 + index * 0.24);
    });

    assembly.to(curtain, { yPercent: -100, duration: 0.82, ease: "power3.inOut" }, "+=0.28");
    await assembly.then();

    const start = mark.getBoundingClientRect();
    const target = logo.getBoundingClientRect();
    await gsap.to(mark, {
      x: target.left - start.left,
      y: target.top - start.top,
      scale: target.width / start.width,
      duration: 1.0,
      ease: "power3.inOut",
    }).then();
  } finally {
    pending.remove("intro-pending");
    intro.hidden = true;
  }

  const reveal = gsap.timeline({ defaults: { duration: 0.62, ease: "power3.out" } });
  reveal.from(".announcement-text", { opacity: 0, yPercent: -100 }, 0);
  reveal.from(".icon-button", { opacity: 0, y: -14, stagger: 0.08 }, 0.08);
  reveal.from([".hero h1", ".hero-actions .cta-area"], { opacity: 0, y: 20, stagger: 0.1 }, 0.08);
  reveal.from(countdown, { yPercent: 105, duration: 0.62 }, 0.24);
}

// The December 20 order window closes at midnight in the UK (GMT).
const cutoff = Date.parse("2026-12-21T00:00:00Z");
const countdown = document.querySelector(".countdown");
const units = [
  { label: "d", name: "days", seconds: 86400 },
  { label: "h", name: "hours", seconds: 3600 },
  { label: "m", name: "minutes", seconds: 60 },
  { label: "s", name: "seconds", seconds: 1 },
];

for (const unit of units) {
  const group = document.createElement("span");
  group.className = "countdown-unit";
  group.setAttribute("aria-hidden", "true");
  unit.digits = Array.from({ length: 2 }, () => {
    const slot = document.createElement("span");
    slot.className = "countdown-digit";
    group.append(slot);
    return slot;
  });
  group.append(unit.label);
  countdown.append(group);
}

function showDigit(slot, value) {
  if (slot.dataset.value === value) return;
  slot.dataset.value = value;

  const previous = slot.lastElementChild;
  const next = document.createElement("span");
  next.textContent = value;
  if (!previous || !window.gsap || !motion.matches) {
    slot.replaceChildren(next);
    return;
  }

  window.gsap.killTweensOf([...slot.children]);
  slot.replaceChildren(previous, next);
  window.gsap.timeline({ defaults: { duration: 0.36, ease: "power2.inOut" } })
    .fromTo(previous, { yPercent: 0 }, { yPercent: 100, onComplete: () => previous.remove() }, 0)
    .fromTo(next, { yPercent: -100 }, { yPercent: 0 }, 0);
}

function updateCountdown() {
  const millisecondsLeft = cutoff - Date.now();
  let remaining = Math.max(0, Math.ceil(millisecondsLeft / 1000));
  if (remaining === 0) {
    countdown.textContent = "Orders closed";
    countdown.setAttribute("aria-label", "Postal orders closed");
    countdown.hidden = false;
    return;
  }

  const description = units.map((unit) => {
    const value = Math.floor(remaining / unit.seconds);
    remaining %= unit.seconds;
    const digits = String(value).slice(-2).padStart(2, "0");
    unit.digits.forEach((slot, index) => showDigit(slot, digits[index]));
    return `${value} ${unit.name}`;
  });

  countdown.setAttribute("aria-label", `Time left to order: ${description.join(", ")}`);
  countdown.hidden = false;
  setTimeout(updateCountdown, millisecondsLeft % 1000 || 1000);
}

updateCountdown();

playIntro().catch(() => {});


const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");

for (const area of document.querySelectorAll(".cta-area")) {
  const button = area.querySelector(".cta");

  function resetHover() {
    area.classList.remove("is-hovered");
    button.style.removeProperty("--magnet-x");
    button.style.removeProperty("--magnet-y");
  }

  function trackHover(event) {
    if (!canHover.matches || !motion.matches || event.pointerType !== "mouse") return;
    const { left, top, width, height } = area.getBoundingClientRect();
    const x = event.clientX - left;
    const y = event.clientY - top;

    if (x < 0 || x > width || y < 0 || y > height) {
      resetHover();
      return;
    }

    area.classList.add("is-hovered");
    button.style.setProperty("--magnet-x", `${(x / width - 0.5) * 16}px`);
    button.style.setProperty("--magnet-y", `${(y / height - 0.5) * 10}px`);
  }

  area.addEventListener("pointerenter", trackHover);
  area.addEventListener("pointermove", trackHover);
  area.addEventListener("pointerleave", resetHover);
  area.addEventListener("pointercancel", resetHover);
  canHover.addEventListener("change", resetHover);
  motion.addEventListener("change", resetHover);
}

const drawerAnimations = new WeakMap();

for (const trigger of document.querySelectorAll("[data-drawer]")) {
  const drawer = document.getElementById(trigger.dataset.drawer);
  const opensLeft = drawer.dataset.side === "left";
  const outside = opensLeft ? "translateX(-100%)" : "translateX(100%)";

  async function closeDrawer(focusTarget = trigger) {
    if (!drawer.open || drawer.dataset.closing) return;
    drawer.dataset.closing = "true";

    if (motion.matches) {
      const currentTransform = getComputedStyle(drawer).transform;
      drawerAnimations.get(drawer)?.cancel();
      const animation = drawer.animate(
        [{ transform: currentTransform }, { transform: outside }],
        { duration: opensLeft ? 460 : 420, easing: "cubic-bezier(.45, 0, .65, 1)", fill: "forwards" },
      );
      await animation.finished.catch(() => {});
      drawer.close();
      animation.cancel();
    } else {
      drawer.close();
    }

    delete drawer.dataset.closing;
    focusTarget.focus();
  }

  trigger.addEventListener("click", () => {
    drawer.showModal();
    if (motion.matches) {
      drawerAnimations.set(drawer, drawer.animate(
        [{ transform: outside }, { transform: "none" }],
        { duration: opensLeft ? 570 : 500, easing: "cubic-bezier(.25, .7, .25, 1)" },
      ));

      if (opensLeft && window.gsap) {
        window.gsap.fromTo(drawer.querySelectorAll(".menu-list > li"),
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.36, delay: 0.13, stagger: 0.035, ease: "power2.out", clearProps: "opacity,transform", overwrite: true },
        );
      }
    }
  });

  drawer.querySelector("[data-close-drawer]").addEventListener("click", () => closeDrawer());
  drawer.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    closeDrawer();
  });
  drawer.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeDrawer();
  });
  drawer.addEventListener("click", (event) => {
    if (event.target === drawer) closeDrawer();
  });
  drawer.querySelector(".drawer-shop")?.addEventListener("click", () => {
    closeDrawer(document.querySelector(".hero-actions .cta-primary"));
  });
}

const searchInput = document.querySelector("#bakery-search");
const suggestions = document.querySelector(".search-suggestions");
const searchEmpty = document.querySelector(".search-empty");

function filterSuggestions() {
  const query = searchInput.value.trim().toLowerCase();
  let hasMatch = false;
  for (const item of suggestions.children) {
    item.hidden = !item.textContent.toLowerCase().includes(query);
    hasMatch ||= !item.hidden;
  }
  searchEmpty.hidden = hasMatch;
}

searchInput.addEventListener("input", filterSuggestions);
suggestions.addEventListener("click", (event) => {
  const suggestion = event.target.closest("button");
  if (!suggestion) return;
  searchInput.value = suggestion.textContent;
  filterSuggestions();
  searchInput.focus();
});
