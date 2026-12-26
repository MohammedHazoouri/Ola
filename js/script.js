const CONFIG = {
  birthdayDate: "27.Des",  
  signature: "OLA"           
};
/* ========================================================== */

(() => {
  "use strict";
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("js");

  $$(".date-slot").forEach(el => (el.textContent = CONFIG.birthdayDate));
  $("#signature").textContent = CONFIG.signature;

  /* ---------- Sparkles ---------- */
  $$(".sparkfield").forEach(field => {
    const n = field.classList.contains("dense") ? 70 : 26;
    for (let i = 0; i < n; i++) {
      const s = document.createElement("i");
      s.textContent = Math.random() > .55 ? "✦" : "·";
      s.style.cssText = `left:${Math.random() * 98}%;top:${Math.random() * 98}%;font-size:${6 + Math.random() * 14}px;--t:${3 + Math.random() * 4}s;--d:${-Math.random() * 6}s`;
      field.append(s);
    }
  });

  /* ---------- Music (element is created early so it can be preloaded) ---------- */
  const AUDIO_SRC = "assets/audio/a-little-birthday-melody.mp3";
  const audio = new Audio();
  audio.loop = true;
  audio.preload = "auto";
  let audioFailed = false;

  /* ---------- Real preloader ---------- */
  // A promise that always settles, so one bad file can never trap the visitor.
  const withTimeout = (promise, ms) => new Promise(resolve => {
    const timer = setTimeout(() => resolve(false), ms);
    promise.then(ok => { clearTimeout(timer); resolve(ok); }, () => { clearTimeout(timer); resolve(false); });
  });

  function loadImage(img) {
    const src = img.dataset.src;
    const picture = document.createElement("div");
    picture.className = "pic";
    img.before(picture);
    picture.append(img);
    const fail = () => {
      const fb = document.createElement("div");
      fb.className = "fallback";
      fb.style.setProperty("--ar", `${img.getAttribute("width")}/${img.getAttribute("height")}`);
      fb.setAttribute("role", "img");
      fb.setAttribute("aria-label", img.alt);
      fb.textContent = "✦";
      picture.replaceChildren(fb);
    };
    return new Promise((resolve, reject) => {
      img.onload = () => resolve(true);
      img.onerror = () => { fail(); reject(); };
      img.src = src;
    });
  }

  function loadAudioElement(src) {
    return new Promise((resolve, reject) => {
      audio.addEventListener("canplaythrough", () => resolve(true), { once: true });
      audio.addEventListener("error", () => reject(), { once: true });
      audio.src = src;
      audio.load();
    });
  }

  function loadAudio() {
    // Over http(s) we download the whole file first. From file:// that is not
    // allowed, so we rely on the audio element's own loading events.
    if (location.protocol.startsWith("http")) {
      return fetch(AUDIO_SRC)
        .then(r => { if (!r.ok) throw new Error("audio missing"); return r.blob(); })
        .then(blob => { audio.src = URL.createObjectURL(blob); return true; })
        .catch(err => { audioUnavailable(); throw err; });
    }
    return loadAudioElement(AUDIO_SRC);
  }

  function preload() {
    const fontList = ['1em "Playfair Display"', 'italic 1em "Playfair Display"', '500 1em "Cormorant Garamond"',
      'italic 1em "Cormorant Garamond"', '1em "DM Sans"', '500 1em "Caveat"', '700 1em "Caveat"'];
    const tasks = [
      ...$$("img[data-src]").map(img => withTimeout(loadImage(img), 15000)),
      ...(document.fonts ? fontList.map(f => withTimeout(document.fonts.load(f).then(() => true), 6000)) : []),
      withTimeout(loadAudio(), location.protocol === "file:" ? 6000 : 30000)
    ];
    let done = 0, shown = 0;
    tasks.forEach(t => t.then(() => done++));

    const bar = $(".progress span"), num = $("#percent"), meter = $(".progress");
    const notes = ["wrapping things carefully…", "untangling ribbons…", "tuning a very small piano…", "almost. don't overthink it."];
    // The number eases towards the real share of finished files and never passes it.
    const timer = setInterval(() => {
      const target = done / tasks.length * 100;
      shown = Math.min(target, shown + Math.max(1, (target - shown) * .15));
      const value = Math.floor(shown);
      num.textContent = value;
      bar.style.transform = `scaleX(${shown / 100})`;
      meter.setAttribute("aria-valuenow", value);
      $("#loadNote").textContent = notes[Math.min(3, Math.floor(value / 26))];
      if (value >= 100) { clearInterval(timer); setTimeout(showGate, 450); }
    }, 30);
  }

  function showGate() {
    const gate = $("#gate");
    gate.hidden = false;
    $("#loader").classList.add("done");
    $("#site").inert = true;
    $(".nav").inert = true;
    $("#enterBtn").focus({ preventScroll: true });
  }

  $("#enterBtn").addEventListener("click", () => {
    $("#site").inert = false;
    $(".nav").inert = false;
    $("#gate").classList.add("done");
    document.body.classList.remove("locked");
    scrollTo(0, 0);
    $("#player").hidden = false;
    play(); // inside the click handler, so browsers allow it
    observe();
    setTimeout(() => { $("#gate").remove(); $("#loader").remove(); }, 900);
  });

  /* ---------- Player ---------- */
  const player = $("#player"), playBtn = $("#playBtn"), muteBtn = $("#muteBtn"), volume = $("#volume");
  audio.volume = +volume.value;
  // iPhones ignore page volume (hardware buttons only), so hide the slider there.
  if (Math.abs(audio.volume - +volume.value) > .01 || /iP(hone|ad|od)/.test(navigator.userAgent)) $(".vol").hidden = true;

  function audioUnavailable() {
    audioFailed = true;
    player.classList.remove("playing");
    $("#trackState").textContent = "music unavailable — enjoy the quiet";
    playBtn.disabled = muteBtn.disabled = volume.disabled = true;
  }
  function play() {
    if (audioFailed) return;
    if (!audio.src) audio.src = AUDIO_SRC;
    audio.play().catch(() => { $("#trackState").textContent = "tap ▶ to play"; });
  }
  function syncPlayer() {
    const on = !audio.paused;
    player.classList.toggle("playing", on && !audio.muted);
    playBtn.textContent = on ? "❚❚" : "▶";
    playBtn.setAttribute("aria-label", on ? "Pause music" : "Play music");
    if (on) $("#trackState").textContent = audio.muted ? "muted" : "solo piano";
  }
  ["play", "pause", "volumechange"].forEach(e => audio.addEventListener(e, syncPlayer));
  audio.addEventListener("error", audioUnavailable);
  playBtn.addEventListener("click", () => (audio.paused ? play() : audio.pause()));
  muteBtn.addEventListener("click", () => {
    audio.muted = !audio.muted;
    muteBtn.setAttribute("aria-pressed", audio.muted);
    muteBtn.textContent = audio.muted ? "Unmute" : "Mute";
  });
  volume.addEventListener("input", () => (audio.volume = +volume.value));

  const panel = $("#playerPanel"), toggle = $("#playerToggle");
  function setPanel(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", open);
    toggle.setAttribute("aria-label", open ? "Hide music controls" : "Show music controls");
  }
  toggle.addEventListener("click", () => setPanel(panel.hidden));
  setPanel(innerWidth > 1500); // open only where there is a free margin for it

  /* ---------- Contents menu ---------- */
  const navBtn = $("#navToggle"), navList = $("#navList");
  const setNav = open => { navList.hidden = !open; navBtn.setAttribute("aria-expanded", open); };
  navBtn.addEventListener("click", () => setNav(navList.hidden));
  navList.addEventListener("click", e => { if (e.target.closest("a")) setNav(false); });
  document.addEventListener("click", e => { if (!e.target.closest(".nav")) setNav(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !navList.hidden) { setNav(false); navBtn.focus(); } });

  /* ---------- Scroll reveals & parallax ---------- */
  function observe() {
    const items = $$(".reveal");
    if (!("IntersectionObserver" in window)) return items.forEach(el => el.classList.add("in"));
    const io = new IntersectionObserver(entries => {
      entries.filter(e => e.isIntersecting).forEach((e, i) => {
        e.target.style.setProperty("--delay", `${i * .12}s`);
        e.target.classList.add("in");
        setTimeout(() => e.target.style.setProperty("--delay", "0s"), 1500);
        io.unobserve(e.target);
      });
    }, { threshold: .12 });
    items.forEach(el => io.observe(el));
  }

  if (!reduced) {
    let ticking = false;
    addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        if (scrollY < innerHeight * 1.5)
          $$("[data-parallax]").forEach(el => (el.style.transform = `translateY(${scrollY * el.dataset.parallax}px)`));
        ticking = false;
      });
    }, { passive: true });
  }

  /* ---------- Candles ---------- */
  $("#blowBtn").addEventListener("click", e => {
    const out = $(".cake").classList.toggle("blown");
    e.currentTarget.setAttribute("aria-pressed", out);
    e.currentTarget.textContent = out ? "wish noted. tap to relight" : "make a wish & blow out the candles";
  });

  preload();
})();
