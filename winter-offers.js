/* ==========================================================
   Winter Offers – سكشن عروض الشتاء
   1) عدّل البيانات في WINTER_OFFERS_DATA
   2) أو غيّرها في أي وقت (من API مثلاً):
        winterOffers.update({ cta: { text: "احجز دلوقتي" } });
   ========================================================== */

const WINTER_OFFERS_DATA = {
  // كل عنصر = مجموعة نصوص، وبيتم التبديل بينهم بالكتابة
  slides: [
    {
      eyebrow: "اختم عامك بإنجاز.. وابدأ 2027 بتفوّق!",
      title: "YEAR-END SALE",
      subtitle: "خصومات تصل إلى 50% على جميع دورات أكاديمية عايد",
      note: "فرصتك الأخيرة للتسجيل بأسعار 2026 قبل انتهاء العروض!"
    },
    {
      eyebrow: "كل عام وأنت أقرب لهدفك",
      title: "YEAR-END SALE",
      subtitle: " قرّب المسافة بينك وبين طموحك بخصومات تصل إلى 50% على جميع دورات عايد",
      note: "عام جديد.. وفرصة جديدة لتحقيق أحلامك"
    },
    {
      eyebrow: "آخر عروض العام.. وأول خطوة لمستقبلك",
      title: "YEAR-END SALE",
      subtitle: "خصومات تصل إلى 50% على جميع دورات أكاديمية عايد",
      note: "لا تفوّت فرصة التسجيل قبل انتهاء الخصومات"
    }
  ],

  cta: { text: "احجز دورتك الآن", url: "https://ayedacademy.co/all-courses" },

  timer: {
    label: "فرصتك الأخيرة للتسجيل بأسعار 2026 قبل انتهاء العروض!",
    endsAt: "2026-12-31T23:59:59+02:00",      // تاريخ نهاية العرض بتوقيت القاهرة
    units: { days: "يوم", hours: "ساعة", minutes: "دقيقة", seconds: "ثانية" },
    endedText: "العرض انتهى",
    hideSectionOnEnd: false                   // true = السكشن كله يختفي بعد النهاية
  },

  // السرعات بالمللي ثانية
  typing: { type: 58, erase: 20, hold: 3800, gap: 350 },

  // density: كثافة التلج، speed: سرعة النزول، wind: الميل (سالب = شمال)
  snow: { enabled: true, density: 1, speed: 1, wind: 8 },

  clouds: { enabled: true }
};

class WinterOffers {
  constructor(root, data) {
    this.root = typeof root === "string" ? document.querySelector(root) : root;
    if (!this.root) throw new Error("WinterOffers: العنصر غير موجود");
    this.data = data;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.visible = true;
    this.run = 0;                              // رقم دورة الكتابة الحالية، بيلغي القديمة

    this.el = {};
    this.root.querySelectorAll("[data-wo]").forEach(n => (this.el[n.dataset.wo] = n));

    this.renderClouds();
    this.setupSnow();
    this.render();

    new IntersectionObserver(([e]) => {        // وقف الحركة لما السكشن يخرج من الشاشة
      this.visible = e.isIntersecting;
      this.root.querySelectorAll(".wo-cloud, .wo-gift").forEach(n => {
        n.style.animationPlayState = this.visible ? "running" : "paused";
      });
      if (this.visible) this.startSnow();
    }).observe(this.root);
  }

  /** حدّث أي جزء من البيانات، والباقي بيفضل زي ما هو */
  update(patch) {
    const merged = { ...this.data };
    for (const key in patch) {
      const v = patch[key];
      const isObj = v && typeof v === "object" && !Array.isArray(v);
      merged[key] = isObj ? { ...this.data[key], ...v } : v;
    }
    if (merged.timer.units !== this.data.timer.units) {
      merged.timer.units = { ...this.data.timer.units, ...merged.timer.units };
    }
    this.data = merged;
    this.renderClouds();
    this.seedSnow();
    this.startSnow();
    // نعيد الكتابة من الأول بس لو النصوص أو السرعات اتغيرت
    this.render("slides" in patch || "typing" in patch);
  }

  render(restartText = true) {
    const { cta } = this.data;
    this.el.ctaText.textContent = cta.text;
    this.el.cta.setAttribute("href", cta.url);
    this.renderTimer();
    if (restartText) this.playSlides();
  }

  /* ---------------- الكتابة المتحركة ---------------- */

  // تقسيم صح للحروف: التشكيل والإيموجي بيفضلوا مع حرفهم
  static split(text) {
    return window.Intl && Intl.Segmenter
      ? Array.from(new Intl.Segmenter("ar", { granularity: "grapheme" }).segment(text), s => s.segment)
      : Array.from(text);
  }

  // آخر الكلام بيتحجز مخفي، فالكلمة ما بتنطش لسطر جديد وهي بتتكتب
  paint(line, chars, n) {
    line.typed.textContent = chars.slice(0, n).join("");
    line.rest.textContent = chars.slice(n).join("");
  }

  buildLine(host, texts) {
    host.querySelectorAll(".wo-sizer").forEach(n => n.remove());
    texts.forEach(t => {
      const s = document.createElement("span");
      s.className = "wo-sizer";
      s.setAttribute("aria-hidden", "true");
      s.dir = "auto";
      s.textContent = t;
      host.append(s);
    });
    const live = host.querySelector(".wo-live");
    return { live, typed: live.querySelector(".wo-typed"), rest: live.querySelector(".wo-rest") };
  }

  async playSlides() {
    const run = ++this.run;
    const { slides, typing } = this.data;
    const { text, title, subtitle, eyebrow, note, srText } = this.el;
    if (!slides.length) return;

    const lines = [
      this.buildLine(title, slides.map(s => s.title)),
      this.buildLine(subtitle, slides.map(s => s.subtitle))
    ];
    // قارئ الشاشة بياخد النص كامل مرة واحدة بدل حرف حرف
    srText.textContent = slides.map(s => `${s.title}: ${s.subtitle}`).join("، ");

    const alive = () => run === this.run;
    const wait = async ms => {
      await new Promise(r => setTimeout(r, ms));
      while (alive() && (!this.visible || document.hidden)) {
        await new Promise(r => setTimeout(r, 250));
      }
      return alive();
    };
    const cursor = (line, state) => lines.forEach(l => {
      l.live.classList.toggle("is-active", l === line && state === "active");
      l.live.classList.toggle("is-idle", l === line && state === "idle");
    });

    this.measureQuiet();
    text.classList.remove("is-underlined");

    for (let i = 0; ; i = (i + 1) % slides.length) {
      const s = slides[i];
      const chars = [WinterOffers.split(s.title), WinterOffers.split(s.subtitle)];
      lines[0].live.dir = lines[1].live.dir = "auto";
      eyebrow.textContent = s.eyebrow || "";
      note.textContent = s.note || "";
      text.classList.remove("is-swapping");

      if (this.reduced) {
        lines.forEach((l, k) => this.paint(l, chars[k], chars[k].length));
        text.classList.add("is-underlined");
        return;                                // بدون حركة: أول مجموعة ثابتة
      }

      lines.forEach((l, k) => this.paint(l, chars[k], 0));

      for (let k = 0; k < 2; k++) {
        cursor(lines[k], "active");
        for (let n = 1; n <= chars[k].length; n++) {
          this.paint(lines[k], chars[k], n);
          const c = chars[k][n - 1];
          const pause = /[.،,!؟…]/.test(c) ? 2.6 : c === " " ? 1.5 : 1;
          if (!(await wait(typing.type * pause * (0.7 + Math.random() * 0.6)))) return;
        }
        if (k === 0) {
          text.classList.add("is-underlined");
          if (!(await wait(typing.gap))) return;
        }
      }
      cursor(lines[1], "idle");
      if (slides.length === 1) return;
      if (!(await wait(typing.hold))) return;

      text.classList.add("is-swapping");
      for (let k = 1; k >= 0; k--) {
        cursor(lines[k], "active");
        if (k === 0) text.classList.remove("is-underlined");
        for (let n = chars[k].length - 1; n >= 0; n--) {
          this.paint(lines[k], chars[k], n);
          if (!(await wait(typing.erase))) return;
        }
      }
      if (!(await wait(typing.gap))) return;
    }
  }

  /* ---------------- التايمر ---------------- */

  renderTimer() {
    clearTimeout(this.tickId);
    const t = this.data.timer;
    const end = new Date(t.endsAt).getTime();
    const { timer, timerLabel, timerGrid, timerEnded, side } = this.el;

    this.root.hidden = false;
    timer.hidden = Number.isNaN(end);          // تاريخ فاضي أو غلط = التايمر يختفي
    side.classList.toggle("is-single", timer.hidden);
    if (timer.hidden) return;

    timerLabel.textContent = t.label;
    timerEnded.textContent = t.endedText;
    for (const k of ["days", "hours", "minutes", "seconds"]) {
      timerGrid.querySelector(`[data-unit="${k}"] .wo-unit__name`).textContent = t.units[k];
    }

    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      const ended = left === 0;
      timerLabel.hidden = timerGrid.hidden = ended;
      timerGrid.style.display = ended ? "none" : "";
      timerEnded.hidden = !ended;
      if (ended) {
        if (t.hideSectionOnEnd) this.root.hidden = true;
        this.root.dispatchEvent(new CustomEvent("winteroffers:ended", { bubbles: true }));
        return;
      }
      this.setUnit("days", Math.floor(left / 86400));
      this.setUnit("hours", Math.floor(left / 3600) % 24);
      this.setUnit("minutes", Math.floor(left / 60) % 60);
      this.setUnit("seconds", left % 60);
      // نتزامن مع بداية الثانية الجاية بدل setInterval اللي بيتأخر مع الوقت
      this.tickId = setTimeout(tick, ((end - Date.now()) % 1000) + 5);
    };
    tick();
  }

  setUnit(name, value) {
    const span = this.el.timerGrid.querySelector(`[data-unit="${name}"] .wo-unit__num span`);
    const text = String(value).padStart(2, "0");
    if (span.textContent === text) return;
    const fresh = document.createElement("span");
    fresh.textContent = text;
    if (span.textContent) fresh.className = "is-new";
    span.replaceWith(fresh);
  }

  /* ---------------- السحاب ---------------- */

  // نسيج سحاب بيتولّد مرة واحدة وبيتكرر بدون فواصل، والحركة CSS خفيفة على الجهاز
  static cloudTexture(seed, low, high) {
    const W = 640, H = 256;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    const img = ctx.createImageData(W, H);
    const rnd = (x, y, o) => {
      let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(o + seed, 2147483647 / 7 | 0);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
    };
    const ease = t => t * t * (3 - 2 * t);
    const noise = (u, v, cx, cy, o) => {
      const x = u * cx, y = v * cy, xi = Math.floor(x), yi = Math.floor(y);
      const fx = ease(x - xi), fy = ease(y - yi);
      const at = (a, b) => rnd((a % cx + cx) % cx, (b % cy + cy) % cy, o);
      const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * fx;
      const bot = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * fx;
      return top + (bot - top) * fy;
    };
    for (let y = 0, p = 0; y < H; y++) {
      for (let x = 0; x < W; x++, p += 4) {
        const u = x / W, v = y / H;
        const warp = (noise(u, v, 8, 4, 90) - 0.5) * 0.06;
        let n = 0, amp = 0.5, cx = 5, cy = 4;
        for (let o = 0; o < 6; o++, amp *= 0.5, cx *= 2, cy *= 2) {
          n += noise(u + warp, v + warp, cx, cy, o) * amp;
        }
        const a = ease(Math.min(1, Math.max(0, (n - low) / (high - low))));
        img.data[p] = img.data[p + 1] = img.data[p + 2] = 255;
        img.data[p + 3] = a * 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return `url(${cv.toDataURL()})`;
  }

  renderClouds() {
    const { clouds } = this.el;
    clouds.hidden = !this.data.clouds.enabled;
    if (clouds.hidden || clouds.dataset.ready) return;
    clouds.dataset.ready = "1";
    clouds.children[0].style.backgroundImage = WinterOffers.cloudTexture(11, 0.42, 0.78);
    clouds.children[1].style.backgroundImage = WinterOffers.cloudTexture(47, 0.46, 0.76);
  }

  /* ---------------- التلج ---------------- */

  setupSnow() {
    this.ctx = this.el.snow.getContext("2d");
    this.soft = WinterOffers.softFlake();
    this.crystal = WinterOffers.crystalFlake();
    this.frame = this.frame.bind(this);
    new ResizeObserver(() => this.seedSnow()).observe(this.root);
    this.seedSnow();
    this.startSnow();
    if (document.fonts) document.fonts.ready.then(() => this.measureQuiet());
  }

  static softFlake() {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.45, "rgba(255,255,255,.9)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 32, 32);
    return c;
  }

  static crystalFlake() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d");
    x.translate(32, 32);
    x.strokeStyle = "#fff";
    x.lineWidth = 3.2;
    x.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      x.rotate(Math.PI / 3);
      x.beginPath();
      x.moveTo(0, 0); x.lineTo(0, -28);
      x.moveTo(0, -17); x.lineTo(-8, -25);
      x.moveTo(0, -17); x.lineTo(8, -25);
      x.stroke();
    }
    return c;
  }

  seedSnow() {
    const { snow } = this.data;
    const w = this.root.clientWidth, h = this.root.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.el.snow.width = w * dpr;
    this.el.snow.height = h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = snow.enabled ? Math.min(260, Math.round((w * h) / 3600 * snow.density)) : 0;
    const old = this.size || { w, h };
    this.size = { w, h };
    this.flakes = (this.flakes || []).slice(0, count);
    this.flakes.forEach(f => { f.x *= w / old.w; f.y *= h / old.h; });
    while (this.flakes.length < count) {
      const z = Math.pow(Math.random(), 1.8);              // 0 بعيد، 1 قريب
      const crystal = Math.random() < 0.09;
      this.flakes.push({
        crystal,
        x: Math.random() * w,
        y: Math.random() * h,
        r: crystal ? 5 + z * 6 : 1.3 + z * 3.4,
        vy: 14 + z * 34,
        alpha: crystal ? 0.55 + z * 0.3 : 0.45 + z * 0.45,
        sway: 6 + Math.random() * 14,
        phase: Math.random() * 6.28,
        freq: 0.3 + Math.random() * 0.6,
        spin: (Math.random() - 0.5) * 0.8
      });
    }
    this.measureQuiet();
    this.drawSnow(this.time || 0);
  }

  startSnow() {
    if (this.reduced || this.raf || !this.data.snow.enabled) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  frame(now) {
    this.raf = 0;
    if (!this.visible || !this.data.snow.enabled) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time = (this.time || 0) + dt;
    const { w, h } = this.size || { w: 0, h: 0 };
    const { speed, wind } = this.data.snow;
    for (const f of this.flakes || []) {
      f.y += f.vy * speed * dt;
      f.x += wind * (f.vy / 30) * dt;
      if (f.y > h + 15) { f.y = -15; f.x = Math.random() * w; }
      if (f.x > w + 30) f.x = -30; else if (f.x < -30) f.x = w + 30;
    }
    this.drawSnow(this.time);
    this.raf = requestAnimationFrame(this.frame);
  }

  // مناطق الكلام: التلج بيخفت وراها عشان ما يتلخبطش مع نقط الحروف
  measureQuiet() {
    const base = this.root.getBoundingClientRect();
    const range = document.createRange();
    const text = this.el.text.getBoundingClientRect();
    let left = Infinity, right = -Infinity;
    this.el.text.querySelectorAll(".wo-sizer").forEach(n => {
      range.selectNodeContents(n);
      const b = range.getBoundingClientRect();
      if (b.width) { left = Math.min(left, b.left); right = Math.max(right, b.right); }
    });
    const rel = (l, t, r, b) => ({ l: l - base.left, t: t - base.top, r: r - base.left, b: b - base.top });
    const tm = this.el.timer.getBoundingClientRect();
    this.quiet = [];
    if (right > left) this.quiet.push(rel(left, text.top, right, text.bottom));
    if (tm.width) this.quiet.push(rel(tm.left, tm.top, tm.right, tm.bottom));
  }

  quietFactor(x, y) {
    let k = 1;
    for (const q of this.quiet || []) {
      const d = Math.hypot(Math.max(q.l - x, 0, x - q.r), Math.max(q.t - y, 0, y - q.b));
      k = Math.min(k, 0.22 + 0.78 * Math.min(1, d / 36));
    }
    return k;
  }

  drawSnow(t) {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.size.w, this.size.h);
    for (const f of this.flakes) {
      const x = f.x + Math.sin(t * f.freq + f.phase) * f.sway;
      ctx.globalAlpha = f.alpha * this.quietFactor(x, f.y);
      if (f.crystal) {
        ctx.save();
        ctx.translate(x, f.y);
        ctx.rotate(t * f.spin + f.phase);
        ctx.drawImage(this.crystal, -f.r, -f.r, f.r * 2, f.r * 2);
        ctx.restore();
      } else {
        ctx.drawImage(this.soft, x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      }
    }
    ctx.globalAlpha = 1;
  }
}

window.winterOffers = new WinterOffers("#winter-offers", WINTER_OFFERS_DATA);
