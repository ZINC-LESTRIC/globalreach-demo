/* Globalreach Logistics — demo app */
(function () {
  "use strict";

  const CONFIG = window.GLOBALREACH_CONFIG || {};
  const WA = CONFIG.whatsappNumber || "923216101125";
  const FALLBACK_PATH = CONFIG.fallbackRatesPath || "rates.json";

  // ——— Rates state ———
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
    } catch (_) { /* fall through */ }

    try {
      const res = await fetch(FALLBACK_PATH, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        applyRates(data, "saved");
        if (note) note.textContent = "Saved rates, confirm on WhatsApp";
        return;
      }
    } catch (_) { /* fall through */ }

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
    for (let i = 1; i <= 30; i++) {
      const tr = document.createElement("tr");
      tr.dataset.kg = String(i);
      tr.innerHTML = `<td>${i} kg</td><td>${(rates[i] || 0).toLocaleString("en-PK")}</td>`;
      tbody.appendChild(tr);
    }
  }

  // ——— Calculator ———
  function chargeableWeight(actual, L, W, H) {
    const vol = (L * W * H) / 5000;
    const ch = Math.max(actual, vol);
    return Math.ceil(ch);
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

  function runCalculator(e) {
    if (e) e.preventDefault();
    const w = parseFloat(document.getElementById("weight").value);
    const L = parseFloat(document.getElementById("length").value);
    const W = parseFloat(document.getElementById("width").value);
    const H = parseFloat(document.getElementById("height").value);
    const boxes = parseInt(document.getElementById("boxes").value, 10);

    const err = validateInputs(w, L, W, H, boxes);
    if (err) {
      alert(err);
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
    if (plane && window.gsap) {
      gsap.fromTo(plane, { opacity: 0, y: 24, x: -20 }, { opacity: 1, y: 0, x: 0, duration: 0.7, ease: "power2.out" });
    } else if (plane) {
      plane.style.opacity = "1";
      plane.style.transform = "none";
    }

    const msg = encodeURIComponent(
      `Hi Globalreach, I'd like to book a shipment to the USA.\n` +
      `Actual: ${w} kg | L×W×H: ${L}×${W}×${H} cm | Boxes: ${boxes}\n` +
      `Chargeable: ${charge} kg/box | Price/box: ${formatPKR(priceBox)} | Total: ${formatPKR(total)}\n` +
      `(Demo calculator — please confirm final rate)`
    );
    document.getElementById("wa-book").href = `https://wa.me/${WA}?text=${msg}`;

    document.querySelectorAll("#rate-table tbody tr").forEach((tr) => {
      tr.classList.toggle("is-glow", Number(tr.dataset.kg) === Math.min(charge, 30));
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
    let w, h;

    function resize() {
      w = canvas.width = window.innerWidth * dpr;
      h = canvas.height = window.innerHeight * dpr;
      canvas.style.width = window.innerWidth + "px";
      canvas.style.height = window.innerHeight + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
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

    function ease(t) {
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    }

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
        for (let i = 1; i < points.length; i++) {
          ctx.lineTo(points[i].x, points[i].y);
        }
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
      const angle = Math.atan2(endY - startY, endX - startX) - 0.15;
      ctx.rotate(angle);
      ctx.fillStyle = "#00e5ff";
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-8, -5);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (t < 1) {
        requestAnimationFrame(draw);
      } else {
        const brand = intro.querySelector(".intro__brand");
        if (window.gsap) {
          gsap.to(brand, { opacity: 1, duration: 0.4 });
          gsap.to(intro, { opacity: 0, duration: 0.5, delay: 0.45, onComplete: () => {
            intro.style.display = "none";
          }});
        } else {
          brand.style.opacity = "1";
          setTimeout(() => { intro.style.display = "none"; }, 900);
        }
      }
    }
    requestAnimationFrame(draw);
  }

  function initMap() {
    const canvas = document.getElementById("map-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let raf;
    let running = true;
    const isMobile = window.matchMedia("(max-width: 768px)").matches;
    const particleCount = isMobile ? 12 : 28;

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = rect.width + "px";
      canvas.style.height = rect.height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    const sialkot = { x: 0.72, y: 0.42 };
    const usa = { x: 0.22, y: 0.38 };

    const dots = [];
    for (let i = 0; i < particleCount; i++) {
      dots.push({
        x: Math.random(),
        y: 0.25 + Math.random() * 0.5,
        r: 0.8 + Math.random() * 1.2,
        a: 0.15 + Math.random() * 0.25
      });
    }

    let planeT = 0;

    function draw() {
      if (!running) return;
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      ctx.clearRect(0, 0, W, H);

      ctx.fillStyle = "rgba(0, 229, 255, 0.12)";
      dots.forEach((d) => {
        ctx.globalAlpha = d.a;
        ctx.beginPath();
        ctx.arc(d.x * W, d.y * H, d.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      const sx = sialkot.x * W;
      const sy = sialkot.y * H;
      const ex = usa.x * W;
      const ey = usa.y * H;

      const mx = (sx + ex) / 2;
      const my = Math.min(sy, ey) - H * 0.18;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.strokeStyle = "rgba(212, 175, 55, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      function marker(x, y, pulse) {
        const r = 4 + Math.sin(pulse) * 1.5;
        ctx.beginPath();
        ctx.arc(x, y, r + 6, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0, 229, 255, 0.12)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = "#00e5ff";
        ctx.fill();
      }
      const pulse = performance.now() / 400;
      marker(sx, sy, pulse);
      marker(ex, ey, pulse + 1);

      planeT = (planeT + 0.0025) % 1;
      const t = planeT;
      const px = (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * mx + t * t * ex;
      const py = (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * my + t * t * ey;
      const t2 = Math.min(1, t + 0.01);
      const px2 = (1 - t2) * (1 - t2) * sx + 2 * (1 - t2) * t2 * mx + t2 * t2 * ex;
      const py2 = (1 - t2) * (1 - t2) * sy + 2 * (1 - t2) * t2 * my + t2 * t2 * ey;
      const ang = Math.atan2(py2 - py, px2 - px);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.fillStyle = "#d4af37";
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-6, -4);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(212, 175, 55, 0.08)";
      ctx.fill();

      raf = requestAnimationFrame(draw);
    }

    const io = new IntersectionObserver(
      (entries) => {
        running = entries[0].isIntersecting;
        if (running) draw();
        else cancelAnimationFrame(raf);
      },
      { threshold: 0.05 }
    );
    io.observe(canvas);
    draw();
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
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) {
              const idx = [...steps].indexOf(en.target);
              setVehicle(vehicles[idx] || "van");
              steps.forEach((s, i) => s.classList.toggle("is-active", i === idx));
            }
          });
        },
        { threshold: 0.5 }
      );
      steps.forEach((s) => io.observe(s));
    }
  }

  function initRateTableAnim() {
    const rows = document.querySelectorAll("#rate-table tbody tr");
    if (!rows.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            const trs = en.target.querySelectorAll("tr");
            trs.forEach((tr, i) => {
              setTimeout(() => tr.classList.add("is-visible"), i * 25);
            });
            io.unobserve(en.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    const wrap = document.querySelector(".rate-table-wrap");
    if (wrap) io.observe(wrap);
  }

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
      btn.addEventListener("mouseleave", () => {
        btn.style.transform = "";
      });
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
      card.addEventListener("mouseleave", () => {
        card.style.transform = "";
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    runIntro();
    loadRates().then(() => {
      initRateTableAnim();
    });
    initMap();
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
