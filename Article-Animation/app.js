// Edit titles, descriptions and photos here.
const projects = [
  { title: "Peakr",           desc: "Trail running companion that maps every climb and rest day",   img: "images/project-1.jpg" },
  { title: "Spatial Canvas",  desc: "A floating workspace for arranging references in open space",  img: "images/project-2.jpg" },
  { title: "Tasting Nights",  desc: "Poster and ticket system for a purple-led whisky event series", img: "images/project-3.jpg" },
  { title: "Playroom Shop",   desc: "Storefront for handmade wooden toys with an oversized wordmark", img: "images/project-4.jpg" },
  { title: "Sunset Coins",    desc: "Typographic tickets that record the exact minute the sun sets", img: "images/project-5.jpg" },
  { title: "Pocket Stereo",   desc: "Archive study of portable audio hardware and its colour details", img: "images/project-6.jpg" },
  { title: "Hey Joe",         desc: "Voice-first assistant that greets you by name every morning",  img: "images/project-7.jpg" },
];

const list = document.getElementById("list");
const stage = document.getElementById("stage");
const frame = document.getElementById("frame");

projects.forEach((p, i) => {
  const li = document.createElement("li");
  li.innerHTML = `
    <a class="row" href="#" data-index="${i}">
      <span class="title">${p.title}</span>
      <span class="desc">${p.desc}</span>
    </a>`;
  list.appendChild(li);

  // Eager so every photo is ready before its first hover
  frame.insertAdjacentHTML("beforeend", `<img src="${p.img}" alt="" decoding="async" />`);
});

const imgs = [...frame.querySelectorAll("img")];
let current = -1;

// --active on the stage moves the highlight and the frame; classes fade the photos
function setActive(index) {
  if (index === current) return;
  stage.style.setProperty("--active", index);
  imgs.forEach((img) => img.classList.remove("is-leaving"));
  if (current >= 0) {
    imgs[current].classList.remove("is-active");
    imgs[current].classList.add("is-leaving");
  }
  imgs[index].classList.add("is-active");
  current = index;
}

list.addEventListener("pointerover", (e) => {
  const row = e.target.closest(".row");
  if (row) setActive(Number(row.dataset.index));
});
list.addEventListener("focusin", (e) => {
  const row = e.target.closest(".row");
  if (row) setActive(Number(row.dataset.index));
});
list.addEventListener("click", (e) => {
  if (e.target.closest(".row")) e.preventDefault();
});

// ---------- Mouse-follow parallax ----------
// The pointer's place across the stage (−1 to 1 each way) is the target; the
// shown value eases towards it with a time constant, so the photo glides
// instead of sticking to the mouse. Leaving the stage eases it back to 0.
const PARALLAX_TAU = 0.12; // seconds to cover ~63% of the way to the target

function follow(current, target, dt) {
  return target + (current - target) * Math.exp(-dt / PARALLAX_TAU);
}

function pointerTarget(rect, x, y) {
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  return {
    x: clamp((x - (rect.left + rect.width / 2)) / (rect.width / 2)),
    y: clamp((y - (rect.top + rect.height / 2)) / (rect.height / 2)),
  };
}

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const plx = { x: 0, y: 0, tx: 0, ty: 0, last: 0, running: false };

function plxTick(now) {
  const dt = Math.min(0.1, (now - plx.last) / 1000);
  plx.last = now;
  plx.x = follow(plx.x, plx.tx, dt);
  plx.y = follow(plx.y, plx.ty, dt);
  if (Math.abs(plx.x - plx.tx) < 0.001 && Math.abs(plx.y - plx.ty) < 0.001) {
    plx.x = plx.tx;
    plx.y = plx.ty;
    plx.running = false;
  }
  stage.style.setProperty("--px", plx.x.toFixed(4));
  stage.style.setProperty("--py", plx.y.toFixed(4));
  if (plx.running) requestAnimationFrame(plxTick);
}

function setParallaxTarget(tx, ty) {
  if (reduceMotion.matches) tx = ty = 0;
  plx.tx = tx;
  plx.ty = ty;
  if (!plx.running) {
    plx.running = true;
    plx.last = performance.now();
    requestAnimationFrame(plxTick);
  }
}

stage.addEventListener("pointermove", (e) => {
  if (stage.dataset.motion !== "parallax") return;
  const t = pointerTarget(stage.getBoundingClientRect(), e.clientX, e.clientY);
  setParallaxTarget(t.x, t.y);
});
stage.addEventListener("pointerleave", () => setParallaxTarget(0, 0));

// Motion toggle: switches the photo between plain move and parallax
const toggle = document.querySelector(".motion-toggle");
function setMotion(mode) {
  stage.dataset.motion = mode;
  toggle.querySelectorAll("button").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.motion === mode))
  );
  localStorage.setItem("photo-motion", mode);
  if (mode !== "parallax") setParallaxTarget(0, 0);
}
toggle.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (btn) setMotion(btn.dataset.motion);
});
setMotion(localStorage.getItem("photo-motion") === "parallax" ? "parallax" : "default");

setActive(0);

// Shared with the film (film/), so it moves with exactly the same values
window.ArticleAnimation = { projects, follow, pointerTarget, PARALLAX_TAU };
