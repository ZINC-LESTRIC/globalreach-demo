/* Globalreach Logistics — demo app */
(function () {
  "use strict";
  const CONFIG = window.GLOBALREACH_CONFIG || {};
  const WA = CONFIG.whatsappNumber || "923216101125";
  const FALLBACK_PATH = CONFIG.fallbackRatesPath || "rates.json";
  let rates = {};
  let perKg31 = 2850;
  let lastUpdated = CONFIG.savedLastUpdated || "12 October 2026";
  const DEFAULT_RATES = {
    1: 9720, 2: 12800, 3: 14233, 4: 16500, 5: 19000, 6: 22500, 7: 26800, 8: 27900, 9: 30700, 10: 33000,
    11: 34900, 12: 37000, 13: 41200, 14: 42900, 15: 45900, 16: 49200, 17: 52400, 18: 56300, 19: 58700, 20: 61300,
    21: 64500, 22: 66900, 23: 70200, 24: 74300, 25: 75700, 26: 78800, 27: 81000, 28: 84500, 29: 87600, 30: 90800
  };
  function applyRates(data) {
    rates = {};
    for (let i = 1; i <= 30; i++) {
      const v = Number(data[i] ?? data[String(i)]);
      rates[i] = Number.isFinite(v) && v > 0 ? v : DEFAULT_RATES[i];
    }
    const p = Number(data.per_kg_31_plus);
    perKg31 = Number.isFinite(p) && p > 0 ? p : 2850;
    if (data.last_updated) lastUpdated = String(data.last_updated);
    updateRatesUI();
  }
  function parseCsv(text) {
    const out = {};
    text.trim().split(/\r?\n/).forEach((line, idx) => {
      if (idx === 0 && /key/i.test(line)) return;
      const [k, v] = line.split(",").map((s) => s.trim());
      if (k) out[k] = v;
    });
    return out;
  }
  async function loadRates() {
    const note = document.getElementById("rates-source-note");
    try {
      if (CONFIG.ratesCsvUrl) {
        const res = await fetch(CONFIG.ratesCsvUrl, { cache: "no-store" });
        if (res.ok) {
          const text = await res.text();
          if (text && text.includes(",")) {
            applyRates(parseCsv(text));
            if (note) note.textContent = "Live rates from published sheet · confirm on WhatsApp";
            return;
          }
        }
      }
    } catch (_) {}
    try {
      const res = await fetch(FALLBACK_PATH, { cache: "no-store" });
      if (res.ok) {
        applyRates(await res.json());
        if (note) note.textContent = "Saved rates, confirm on WhatsApp";
        return;
      }
    } catch (_) {}
    applyRates({ ...DEFAULT_RATES, per_kg_31_plus: 2850, last_updated: lastUpdated });
    if (note) note.textContent = "Saved rates, confirm on WhatsApp";
  }
  function updateRatesUI() {
    const el = document.getElementById("last-updated");
    if (el) el.textContent = lastUpdated;
    const pk = document.getElementById("per-kg-rate");
    if (pk) pk.textContent = perKg31.toLocaleString("en-PK");
    const tbody = document.querySelector("#rate-table tbody");
    if (!tbody) return;
    tbody.innerHTML = "";
    for (let row = 0; row < 10; row++) {
      const tr = document.createElement("tr");
      let html = "";
      for (let col = 0; col < 3; col++) {
        const kg = row + 1 + col * 10;
        html += `<td data-kg="${kg}">${kg}</td><td data-kg="${kg}">${(rates[kg] || 0).toLocaleString("en-PK")}</td>`;
      }
      tr.innerHTML = html;
      tbody.appendChild(tr);
    }
  }
  function chargeableWeight(actual, L, W, H) {
    return Math.ceil(Math.max(actual, (L * W * H) / 5000));
  }
  function priceForKg(kg) {
    if (kg <= 0) return 0;
    if (kg <= 30) return rates[kg] || DEFAULT_RATES[kg] || 0;
    return kg * perKg31;
  }
  function validateInputs(w, L, W, H, boxes) {
    if (![w, L, W, H, boxes].every((n) => Number.isFinite(n))) return "Enter valid numbers.";
    if (w <= 0 || L <= 0 || W <= 0 || H <= 0) return "Values must be greater than zero.";
    if (!Number.isInteger(boxes) || boxes < 1) return "Boxes must be a whole number ≥ 1.";
    return null;
  }
  function formatPKR(n) { return "PKR " + Math.round(n).toLocaleString("en-PK"); }
  function clearFieldErrors() {
    document.querySelectorAll("#calc-form input").forEach((inp) => inp.classList.remove("is-invalid"));
    const errEl = document.getElementById("calc-error");
    if (errEl) { errEl.hidden = true; errEl.textContent = ""; }
  }
  function showCalcError(msg, fieldIds) {
    const errEl = document.getElementById("calc-error");
    if (errEl) { errEl.hidden = false; errEl.textContent = msg; }
    (fieldIds || []).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add("is-invalid");
    });
  }
  function runCalculator(e) {
    if (e) e.preventDefault();
    clearFieldErrors();
    const wRaw = document.getElementById("weight").value;
    const LRaw = document.getElementById("length").value;
    const WRaw = document.getElementById("width").value;
    const HRaw = document.getElementById("height").value;
    const boxesRaw = document.getElementById("boxes").value;
    const empty = [];
    if (wRaw === "") empty.push("weight");
    if (LRaw === "") empty.push("length");
    if (WRaw === "") empty.push("width");
    if (HRaw === "") empty.push("height");
    if (boxesRaw === "") empty.push("boxes");
    if (empty.length) {
      showCalcError("Please fill in all fields before calculating.", empty);
      return;
    }
    const w = parseFloat(wRaw), L = parseFloat(LRaw), W = parseFloat(WRaw), H = parseFloat(HRaw);
    const boxes = parseInt(boxesRaw, 10);
    const err = validateInputs(w, L, W, H, boxes);
    if (err) { showCalcError(err, ["weight", "length", "width", "height", "boxes"]); return; }
    const vol = (L * W * H) / 5000;
    const charge = chargeableWeight(w, L, W, H);
    const priceBox = priceForKg(charge);
    const total = priceBox * boxes;
    const boxEl = document.getElementById("box-3d");
    if (boxEl) {
      const scale = Math.min(1.8, Math.max(0.6, Math.cbrt(L * W * H) / 40));
      boxEl.style.width = 80 * scale + "px";
      boxEl.style.height = 60 * scale + "px";
    }
    const needle = document.getElementById("scale-needle");
    if (needle) needle.style.left = Math.min(95, Math.max(5, (vol / (w + vol || 1)) * 100)) + "%";
    document.getElementById("res-actual").textContent = w.toFixed(2) + " kg";
    document.getElementById("res-vol").textContent = vol.toFixed(2) + " kg";
    document.getElementById("res-charge").textContent = charge + " kg";
    document.getElementById("res-price-box").textContent = formatPKR(priceBox);
    const totalEl = document.getElementById("res-total");
    document.getElementById("result-panel").hidden = false;
    animateCount(totalEl, 0, total, 900, formatPKR);
    const plane = document.getElementById("result-plane");
    if (plane) {
      plane.classList.remove("is-flying");
      void plane.offsetWidth;
      plane.classList.add("is-flying");
    }
    const visual = document.getElementById("calc-visual");
    if (visual && window.matchMedia("(max-width: 899px)").matches) {
      setTimeout(() => visual.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "nearest"
      }), 100);
    }
    const msg = encodeURIComponent(
      `Hi Globalreach, I'd like to book a shipment to the USA.\nActual: ${w} kg | L×W×H: ${L}×${W}×${H} cm | Boxes: ${boxes}\nChargeable: ${charge} kg/box | Price/box: ${formatPKR(priceBox)} | Total: ${formatPKR(total)}\n(Demo calculator — please confirm final rate)`
    );
    document.getElementById("wa-book").href = `https://wa.me/${WA}?text=${msg}`;
    const glowKg = Math.min(charge, 30);
    document.querySelectorAll("#rate-table tbody tr").forEach((tr) => {
      tr.classList.remove("is-glow");
      let match = false;
      tr.querySelectorAll("[data-kg]").forEach((c) => { if (Number(c.dataset.kg) === glowKg) match = true; });
      if (match) tr.classList.add("is-glow");
    });
  }
  function animateCount(el, from, to, ms, fmt) {
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = fmt(to); return; }
    const start = performance.now();
    function frame(t) {
      const p = Math.min(1, (t - start) / ms);
      el.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function bindDimListeners() {
    ["length", "width", "height"].forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener("input", () => {
        const L = parseFloat(document.getElementById("length").value) || 40;
        const W = parseFloat(document.getElementById("width").value) || 30;
        const H = parseFloat(document.getElementById("height").value) || 20;
        const boxEl = document.getElementById("box-3d");
        if (boxEl) {
          const scale = Math.min(1.8, Math.max(0.55, Math.cbrt(L * W * H) / 40));
          boxEl.style.width = 80 * scale + "px";
          boxEl.style.height = 60 * scale + "px";
        }
      });
    });
  }
  function runIntro() {
    const canvas = document.getElementById("intro-canvas");
    const intro = document.getElementById("intro");
    if (!canvas || !intro) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = window.innerWidth + "px";
      canvas.style.height = window.innerHeight + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      intro.style.display = "none";
      return;
    }
    const points = [];
    const startX = window.innerWidth * 0.12, startY = window.innerHeight * 0.55;
    const endX = window.innerWidth * 0.88, endY = window.innerHeight * 0.32;
    const duration = 1800, t0 = performance.now();
    function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function draw(now) {
      const t = Math.min(1, (now - t0) / duration);
      const e = ease(t);
      const x = startX + (endX - startX) * e;
      const y = startY + (endY - startY) * e + Math.sin(e * Math.PI) * -50;
      points.push({ x, y });
      if (points.length > 100) points.shift();
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (points.length > 1) {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
        ctx.strokeStyle = "#d4af37";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.shadowColor = "#d4af37";
        ctx.shadowBlur = 14;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(endY - startY, endX - startX) - 0.1);
      ctx.fillStyle = "#c5ccd4";
      ctx.beginPath();
      ctx.moveTo(16, 0); ctx.lineTo(-10, -5); ctx.lineTo(-5, 0); ctx.lineTo(-10, 5);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#d4af37";
      ctx.fillRect(-4, -1, 8, 2);
      ctx.restore();
      if (t < 1) requestAnimationFrame(draw);
      else {
        const brand = intro.querySelector(".intro__brand");
        if (window.gsap) {
          gsap.to(brand, { opacity: 1, duration: 0.5 });
          gsap.to(intro, { opacity: 0, duration: 0.55, delay: 0.5, onComplete: () => { intro.style.display = "none"; } });
        } else {
          brand.style.opacity = "1";
          setTimeout(() => { intro.style.display = "none"; }, 1000);
        }
      }
    }
    requestAnimationFrame(draw);
  }
  function initHeroMap() {
    const svg = document.getElementById("hero-map");
    const plane = document.getElementById("hero-plane");
    const path = document.getElementById("flight-path");
    const contrail = document.getElementById("contrail");
    const dotsG = svg && svg.querySelector(".map-dots");
    if (!svg || !plane || !path) return;
    if (dotsG && !dotsG.childElementCount) {
      const n = window.matchMedia("(max-width: 768px)").matches ? 36 : 100;
      let html = "";
      for (let i = 0; i < n; i++) {
        const x = 50 + Math.random() * 1100, y = 50 + Math.random() * 540, r = 0.6 + Math.random() * 1.8;
        html += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" opacity="${(0.15 + Math.random() * 0.45).toFixed(2)}"/>`;
      }
      dotsG.innerHTML = html;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      try {
        const len = path.getTotalLength();
        const pt = path.getPointAtLength(len * 0.42);
        plane.setAttribute("transform", `translate(${pt.x},${pt.y}) scale(1.05)`);
      } catch (_) {}
      return;
    }
    let running = true, t0 = performance.now(), prevAng = 0;
    const duration = 14000;
    function frame(now) {
      if (!running) return;
      const p = ((now - t0) % duration) / duration;
      try {
        const len = path.getTotalLength();
        const dist = len * p;
        const pt = path.getPointAtLength(dist);
        const look = path.getPointAtLength(Math.min(len, dist + 8));
        let ang = Math.atan2(look.y - pt.y, look.x - pt.x) * (180 / Math.PI);
        const diff = ang - prevAng;
        const wrapped = ((diff + 180) % 360) - 180;
        prevAng += wrapped * 0.12;
        const bank = Math.max(-18, Math.min(18, wrapped * 2.5));
        plane.setAttribute("transform", `translate(${pt.x},${pt.y}) rotate(${prevAng}) rotate(${bank} 48 18) scale(1.08)`);
        if (contrail) {
          contrail.setAttribute("stroke-dasharray", `${Math.max(0, dist - 20)} ${len}`);
          contrail.setAttribute("stroke-dashoffset", "0");
        }
      } catch (_) {}
      requestAnimationFrame(frame);
    }
    const io = new IntersectionObserver((entries) => {
      running = entries[0].isIntersecting;
      if (running) requestAnimationFrame(frame);
    }, { threshold: 0.05 });
    io.observe(svg);
    requestAnimationFrame(frame);
  }
  function initTicker() {
    const track = document.getElementById("ticker-track");
    if (!track) return;
    const icons = [
      `<svg viewBox="0 0 100 36"><use href="#cargo-jet"/></svg>`,
      `<svg viewBox="0 0 72 32" fill="currentColor"><rect x="2" y="6" width="40" height="16" rx="2"/><path d="M42 10h14l8 8v6H42V10z"/><circle cx="14" cy="24" r="5" fill="#070d18"/><circle cx="52" cy="24" r="5" fill="#070d18"/></svg>`,
      `<svg viewBox="0 0 48 36" fill="currentColor"><rect x="4" y="8" width="40" height="22" rx="2"/><rect x="8" y="4" width="32" height="6" rx="1" opacity="0.7"/></svg>`,
      `<svg viewBox="0 0 40 36" fill="currentColor"><path d="M8 28V12l12-8 12 8v16H8z"/></svg>`
    ];
    let html = "";
    for (let i = 0; i < 16; i++) html += `<span class="ticker__item">${icons[i % icons.length]}</span>`;
    track.innerHTML = html + html;
  }
  function initRateToggle() {
    const btn = document.getElementById("rate-toggle");
    const panel = document.getElementById("rate-table-panel");
    if (!btn || !panel) return;
    if (window.matchMedia("(min-width: 768px)").matches) {
      panel.classList.add("is-open");
      btn.setAttribute("aria-expanded", "true");
    }
    btn.addEventListener("click", () => {
      const open = panel.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.querySelector("span").textContent = open ? "Hide rate table" : "Show rate table";
    });
  }
  function initStory() {
    const steps = document.querySelectorAll(".story-step");
    const parcel = document.getElementById("story-parcel");
    const line = document.querySelector(".story__line");
    if (!steps.length || !parcel) return;
    const vehicles = ["bike", "truck", "plane", "van", "van"];
    function setVehicle(name) {
      parcel.querySelectorAll(".vehicle").forEach((v) => {
        v.style.display = v.classList.contains("vehicle--" + name) ? "block" : "none";
      });
    }
    setVehicle("bike");
    if (window.gsap && window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.create({
        trigger: document.getElementById("story-track"),
        start: "top 60%",
        end: "bottom 40%",
        onUpdate: (self) => {
          const p = self.progress;
          if (line) line.style.height = p * 100 + "%";
          parcel.style.top = p * 100 + "%";
          const idx = Math.min(vehicles.length - 1, Math.floor(p * vehicles.length));
          setVehicle(vehicles[idx]);
          steps.forEach((s, i) => s.classList.toggle("is-active", i === idx));
        }
      });
    } else {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            const idx = [...steps].indexOf(en.target);
            setVehicle(vehicles[idx] || "van");
            steps.forEach((s, i) => s.classList.toggle("is-active", i === idx));
          }
        });
      }, { threshold: 0.5 });
      steps.forEach((s) => io.observe(s));
    }
  }
  function initScrollProgress() {
    const bar = document.querySelector(".scroll-progress__bar");
    const plane = document.querySelector(".scroll-progress__plane");
    if (!bar) return;
    function update() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      bar.style.width = p * 100 + "%";
      if (plane) plane.style.left = p * 100 + "%";
    }
    window.addEventListener("scroll", update, { passive: true });
    update();
  }
  function initMagnetic() {
    if (window.matchMedia("(hover: none)").matches) return;
    document.querySelectorAll(".magnetic").forEach((btn) => {
      btn.addEventListener("mousemove", (e) => {
        const r = btn.getBoundingClientRect();
        btn.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.15}px, ${(e.clientY - r.top - r.height / 2) * 0.15}px)`;
      });
      btn.addEventListener("mouseleave", () => { btn.style.transform = ""; });
    });
  }
  function initTilt() {
    if (window.matchMedia("(hover: none)").matches) return;
    document.querySelectorAll(".glass").forEach((card) => {
      if (card.closest(".rate-table-wrap")) return;
      card.addEventListener("mousemove", (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(800px) rotateY(${x * 5}deg) rotateX(${-y * 5}deg)`;
      });
      card.addEventListener("mouseleave", () => { card.style.transform = ""; });
    });
  }
  document.addEventListener("DOMContentLoaded", () => {
    runIntro();
    loadRates();
    initHeroMap();
    initTicker();
    initRateToggle();
    initStory();
    initScrollProgress();
    initMagnetic();
    initTilt();
    bindDimListeners();
    const form = document.getElementById("calc-form");
    if (form) form.addEventListener("submit", runCalculator);
  });
  window.GlobalreachCalc = {
    chargeableWeight, priceForKg, validateInputs,
    getRates: () => ({ ...rates, per_kg_31_plus: perKg31 })
  };
})();
