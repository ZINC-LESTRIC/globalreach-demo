/* Globalreach Logistics — demo app */
(function () {
  "use strict";

  const CONFIG = window.GLOBALREACH_CONFIG || {};
  const WA = CONFIG.whatsappNumber || "923216101125";
  const FALLBACK_PATH = CONFIG.fallbackRatesPath || "rates.json";

  let rates = {};
  let perKg31 = 2850;
  let lastUpdated = CONFIG.savedLastUpdated || "12 October 2026";
  let ratesSource = "saved";

  const DEFAULT_RATES = {
    1: 9720, 2: 12800, 3: 14233, 4: 16500, 5: 19000,
    6: 22500, 7: 26800, 8: 27900, 9: 30700, 10: 33000,
    11: 34900, 12: 37000, 13: 41200, 14: 42900, 15: 45900,
    16: 49200, 17: 52400, 18: 56300, 19: 58700, 20: 61300,
    21: 64500, 22: 66900, 23: 70200, 24: 74300, 25: 75700,
    26: 78800, 27: 81000, 28: 84500, 29: 87600, 30: 90800
  };

  function applyRates(data, source) {
    rates = {};
    for (let i = 1; i <= 30; i++) {
      const v = Number(data[i] ?? data[String(i)]);
      if (Number.isFinite(v) && v > 0) rates[i] = v;
      else rates[i] = DEFAULT_RATES[i];
    }
    const p = Number(data.per_kg_31_plus);
    perKg31 = Number.isFinite(p) && p > 0 ? p : 2850;
    if (data.last_updated) lastUpdated = String(data.last_updated);
    ratesSource = source;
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
            applyRates(parseCsv(text), "live");
            if (note) note.textContent = "Live rates from published sheet · confirm on WhatsApp";
            return;
          }
        }
      }
    } catch (_) {}
    try {
      const res = await fetch(FALLBACK_PATH, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        applyRates(data, "saved");
        if (note) note.textContent = "Saved rates, confirm on WhatsApp";
        return;
      }
    } catch (_) {}
    applyRates({ ...DEFAULT_RATES, per_kg_31_plus: 2850, last_updated: lastUpdated }, "default");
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
        const price = (rates[kg] || 0).toLocaleString("en-PK");
        html += `<td data-kg="${kg}">${kg}</td><td data-kg="${kg}">${price}</td>`;
      }
      tr.innerHTML = html;
      tbody.appendChild(tr);
    }
  }

  function chargeableWeight(actual, L, W, H) {
    const vol = (L * W * H) / 5000;
    return Math.ceil(Math.max(actual, vol));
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

  function formatPKR(n) {
    return "PKR " + Math.round(n).toLocaleString("en-PK");
  }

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
    if (wRaw === "" || wRaw == null) empty.push("weight");
    if (LRaw === "" || LRaw == null) empty.push("length");
    if (WRaw === "" || WRaw == null) empty.push("width");
    if (HRaw === "" || HRaw == null) empty.push("height");
    if (boxesRaw === "" || boxesRaw == null) empty.push("boxes");
    if (empty.length) {
      showCalcError("Please fill in all fields before calculating.", empty);
      return;
    }

    const w = parseFloat(wRaw);
    const L = parseFloat(LRaw);
    const W = parseFloat(WRaw);
    const H = parseFloat(HRaw);
    const boxes = parseInt(boxesRaw, 10);

    const err = validateInputs(w, L, W, H, boxes);
    if (err) {
      showCalcError(err, ["weight", "length", "width", "height", "boxes"]);
      return;
    }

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
    if (needle) {
      const ratio = vol / (w + vol || 1);
      needle.style.left = Math.min(95, Math.max(5, ratio * 100)) + "%";
    }

    document.getElementById("res-actual").textContent = w.toFixed(2) + " kg";
    document.getElementById("res-vol").textContent = vol.toFixed(2) + " kg";
    document.getElementById("res-charge").textContent = charge + " kg";
    document.getElementById("res-price-box").textContent = formatPKR(priceBox);

    const totalEl = document.getElementById("res-total");
    const panel = document.getElementById("result-panel");
    panel.hidden = false;
    animateCount(totalEl, 0, total, 900, formatPKR);

    const plane = document.getElementById("result-plane");
    if (plane) {
      plane.classList.remove("is-flying");
      void plane.offsetWidth;
      plane.classList.add("is-flying");
      if (window.gsap) {
        gsap.fromTo(plane, { opacity: 0, y: 24, x: -20 }, { opacity: 1, y: 0, x: 0, duration: 0.7, ease: "power2.out" });
      } else {
        plane.style.opacity = "1";
      }
    }

    const visual = document.getElementById("calc-visual");
    if (visual && window.matchMedia("(max-width: 899px)").matches) {
      setTimeout(() => {
        visual.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "nearest"
        });
      }, 100);
    }

    const msg = encodeURIComponent(
      `Hi Globalreach, I'd like to book a shipment to the USA.\n` +
      `Actual: ${w} kg | L×W×H: ${L}×${W}×${H} cm | Boxes: ${boxes}\n` +
      `Chargeable: ${charge} kg/box | Price/box: ${formatPKR(priceBox)} | Total: ${formatPKR(total)}\n` +
      `(Demo calculator — please confirm final rate)`
    );
    document.getElementById("wa-book").href = `https://wa.me/${WA}?text=${msg}`;

    const glowKg = Math.min(charge, 30);
    document.querySelectorAll("#rate-table tbody tr").forEach((tr) => {
      tr.classList.remove("is-glow");
      const cells = tr.querySelectorAll("[data-kg]");
      let match = false;
      cells.forEach((c) => { if (Number(c.dataset.kg) === glowKg) match = true; });
      if (match) tr.classList.add("is-glow");
    });
  }

  function animateCount(el, from, to, ms, fmt) {
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = fmt(to);
      return;
    }
    const start = performance.now();
    function frame(t) {
      const p = Math.min(1, (t - start) / ms);
      const ease = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(from + (to - from) * ease);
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
    const startX = window.innerWidth * 0.15;
    const startY = window.innerHeight * 0.55;
    const endX = window.innerWidth * 0.85;
    const endY = window.innerHeight * 0.35;
    const duration = 1600;
    const t0 = performance.now();
    function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function draw(now) {
      const t = Math.min(1, (now - t0) / duration);
      const e = ease(t);
      const x = startX + (endX - startX) * e;
      const y = startY + (endY - startY) * e + Math.sin(e * Math.PI) * -40;
      points.push({ x, y });
      if (points.length > 80) points.shift();
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (points.length > 1) {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
        ctx.strokeStyle = "#d4af37";
        ctx.lineWidth = 2.5;
        ctx.lineCap = "round";
        ctx.shadowColor = "#d4af37";
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(endY - startY, endX - startX) - 0.15);
      ctx.fillStyle = "#00e5ff";
      ctx.beginPath();
      ctx.moveTo(14, 0); ctx.lineTo(-8, -5); ctx.lineTo(-4, 0); ctx.lineTo(-8, 5);
      ctx.closePath(); ctx.fill(); ctx.restore();
      if (t < 1) requestAnimationFrame(draw);
      else {
        const brand = intro.querySelector(".intro__brand");
        if (window.gsap) {
          gsap.to(brand, { opacity: 1, duration: 0.4 });
          gsap.to(intro, { opacity: 0, duration: 0.5, delay: 0.45, onComplete: () => { intro.style.display = "none"; } });
        } else {
          brand.style.opacity = "1";
          setTimeout(() => { intro.style.display = "none"; }, 900);
        }
      }
    }
    requestAnimationFrame(draw);
  }

  function initHeroMap() {
    const svg = document.getElementById("hero-map");
    const plane = document.getElementById("hero-plane");
    const path = document.getElementById("flight-path");
    const dotsG = svg && svg.querySelector(".map-dots");
    if (!svg || !plane || !path) return;
    if (dotsG && !dotsG.childElementCount) {
      const isMobile = window.matchMedia("(max-width: 768px)").matches;
      const n = isMobile ? 40 : 90;
      let html = "";
      for (let i = 0; i < n; i++) {
        const x = 40 + Math.random() * 920;
        const y = 60 + Math.random() * 440;
        const r = 0.8 + Math.random() * 1.6;
        html += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" opacity="${(0.2 + Math.random() * 0.5).toFixed(2)}"/>`;
      }
      dotsG.innerHTML = html;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      try {
        const len = path.getTotalLength();
        const pt = path.getPointAtLength(len * 0.45);
        plane.setAttribute("transform", `translate(${pt.x},${pt.y})`);
      } catch (_) {}
      return;
    }
    let running = true;
    let t0 = performance.now();
    const duration = 8000;
    function frame(now) {
      if (!running) return;
      const p = ((now - t0) % duration) / duration;
      try {
        const len = path.getTotalLength();
        const pt = path.getPointAtLength(len * p);
        const pt2 = path.getPointAtLength(len * Math.min(1, p + 0.01));
        const ang = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * (180 / Math.PI);
        plane.setAttribute("transform", `translate(${pt.x},${pt.y}) rotate(${ang})`);
      } catch (_) {}
      requestAnimationFrame(frame);
    }
    const io = new IntersectionObserver((entries) => {
      running = entries[0].isIntersecting;
      if (running) {
        t0 = performance.now() - ((performance.now() - t0) % duration);
        requestAnimationFrame(frame);
      }
    }, { threshold: 0.05 });
    io.observe(svg);
    requestAnimationFrame(frame);
  }

  function initTicker() {
    const track = document.getElementById("ticker-track");
    if (!track) return;
    const icons = [
      `<svg viewBox="0 0 64 28" fill="currentColor"><path d="M62 14L38 4v4L22 10 8 2v4l10 6-10 6v4l14-8 16 2v4l24-8z"/></svg>`,
      `<svg viewBox="0 0 72 32" fill="currentColor"><rect x="2" y="6" width="40" height="16" rx="2"/><path d="M42 10h14l8 8v6H42V10z"/><circle cx="14" cy="24" r="5" fill="#0a1628"/><circle cx="52" cy="24" r="5" fill="#0a1628"/></svg>`,
      `<svg viewBox="0 0 48 36" fill="currentColor"><rect x="4" y="8" width="40" height="22" rx="2"/><rect x="8" y="4" width="32" height="6" rx="1" opacity="0.7"/><line x1="16" y1="8" x2="16" y2="30" stroke="#0a1628" stroke-width="2"/><line x1="32" y1="8" x2="32" y2="30" stroke="#0a1628" stroke-width="2"/></svg>`,
      `<svg viewBox="0 0 40 36" fill="currentColor"><path d="M8 28V12l12-8 12 8v16H8z"/><rect x="14" y="18" width="12" height="10" rx="1" fill="#0a1628" opacity="0.4"/></svg>`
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
      const track = document.getElementById("story-track");
      ScrollTrigger.create({
        trigger: track,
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

  function initRateTableAnim() {}

  function initScrollProgress() {
    const bar = document.querySelector(".scroll-progress__bar");
    const plane = document.querySelector(".scroll-progress__plane");
    if (!bar) return;
    function update() {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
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
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        btn.style.transform = `translate(${x * 0.15}px, ${y * 0.15}px)`;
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
        card.style.transform = `perspective(800px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`;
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
    chargeableWeight,
    priceForKg,
    validateInputs,
    getRates: () => ({ ...rates, per_kg_31_plus: perKg31 })
  };
})();
