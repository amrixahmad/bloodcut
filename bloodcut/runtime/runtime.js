// Bloodcut page runtime. Loaded before the project's own scripts.
// Gives the renderer a seekable page, and gives scenes: scene(), word(), sfx().
(() => {
  const bf = (window.__bf = { stack: [], owner: {}, sounds: [], notes: [], errors: [] });
  window.__timelines = {};
  window.__words = window.__words || [];
  addEventListener("error", (e) => bf.errors.push(e.message || "failed to load " + (e.target.src || e.target.href)), true);
  const warn = console.warn;
  console.warn = (...a) => { bf.errors.push(a.join(" ")); warn.apply(console, a); };

  // Blood Browser counts translate/rotate/scale inside the computed transform; browsers shouldn't. GSAP would apply them twice.
  const native = window.getComputedStyle.bind(window), parts = ["translate", "rotate", "scale"];
  const alone = (el) => {
    const kept = parts.map((p) => el.style[p]);
    for (const p of parts) el.style[p] = "none";
    const value = native(el).transform;
    parts.forEach((p, i) => (el.style[p] = kept[i]));
    return value;
  };
  window.getComputedStyle = (el, pseudo) => {
    const css = native(el, pseudo);
    if (pseudo || !el.style || parts.every((p) => !css[p] || css[p] === "none")) return css;
    return new Proxy(css, { get: (t, key) => {
      if (key === "transform" || key === "webkitTransform") return alone(el);
      if (key === "getPropertyValue") return (p) => (p === "transform" ? alone(el) : t.getPropertyValue(p));
      const v = t[key]; return typeof v === "function" ? v.bind(t) : v;
    } });
  };

  // ---- scene scope: the renderer wraps every scene in begin/end, so ids never have to be repeated
  const host = (id) => document.querySelector(`#root > [data-composition-id="${id}"]`) || document.getElementById(id);
  const num = (el, key, or) => (el && el.dataset[key] !== undefined ? +el.dataset[key] : or);
  bf.begin = (id) => bf.stack.push({ id, before: { ...window.__timelines } });
  bf.end = () => {
    const { id, before } = bf.stack.pop();
    const added = Object.keys(window.__timelines).filter((k) => window.__timelines[k] !== before[k]);
    if (added.length && !added.includes(id)) {
      bf.notes.push(`scene "${id}" registered its timeline as "${added[0]}"; fixed`);
      window.__timelines[id] = window.__timelines[added[0]];
      delete window.__timelines[added[0]];
    }
  };
  const current = () => bf.stack[bf.stack.length - 1] || { id: "main" };
  const start = () => num(host(current().id), "start", 0);

  // scene((tl) => { ... }): makes the paused timeline and registers it under the scene's own id
  window.scene = (build) => {
    const tl = gsap.timeline({ paused: true });
    window.__timelines[current().id] = tl;
    build(tl);
    return tl;
  };
  // word("Settings"): when that word is spoken, in this scene's own time. word("it", 2) is the second one.
  const plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");
  window.word = (text, nth = 1) => {
    const s = start(), len = num(host(current().id), "duration", 1e9);
    const hits = window.__words.filter((w) => w.a >= s - 0.3 && w.a < s + len && plain(w.w) === plain(text));
    if (hits.length < nth) {
      bf.errors.push(`scene "${current().id}": the voice never says "${text}"${nth > 1 ? " " + nth + " times" : ""} here`);
      return 0;
    }
    return Math.max(0, hits[nth - 1].a - s);
  };
  // sfx("slap", at): a sound tied to this moment of this scene
  window.sfx = (name, at, volume = 0.8) => bf.sounds.push({ name, at: +(start() + at).toFixed(3), volume });

  // ---- ready: everything decoded, then collect what the renderer needs to know
  bf.ready = async () => {
    await document.fonts.ready;
    const root = document.getElementById("root") || document.querySelector("[data-composition-id]");
    bf.root = root;
    bf.clips = [...root.children].filter((e) => e.dataset.start !== undefined || e.dataset.compositionId);
    bf.length = num(root, "duration", 0) || Math.max(...bf.clips.map((c) => num(c, "start", 0) + num(c, "duration", 0)));
    // Blood Browser ignores pathLength, so dashes are scaled to the real path length after every seek
    bf.paths = [...document.querySelectorAll("svg *")].filter((el) => el.hasAttribute("pathLength")).map((el) => {
      const css = getComputedStyle(el);
      return { el, k: el.getTotalLength() / +el.getAttribute("pathLength"), dash: css.strokeDasharray, off: css.strokeDashoffset };
    });
    for (const p of bf.paths) {
      const dash = (p.dash.match(/[\d.]+/g) || []).map((n) => +n * p.k);
      if (dash.length) p.el.style.strokeDasharray = dash.join(" ");
      p.el.removeAttribute("pathLength");
    }
    if (root.dataset.sounds === "auto") bf.autoSounds();
    for (const c of bf.clips) {
      const id = c.dataset.compositionId;
      if (id && !c.dataset.reuse && !window.__timelines[id]) bf.notes.push(`scene "${id}" has no timeline`);
    }
    for (const i of document.images) if (!i.dataset.film && !i.naturalWidth) bf.errors.push("missing image " + i.getAttribute("src"));
    const seen = {};
    for (const e of document.querySelectorAll("[id]")) if (seen[e.id]) bf.errors.push(`id "${e.id}" is used twice`); else seen[e.id] = 1;
    for (const e of document.querySelectorAll("canvas, iframe")) bf.errors.push(`<${e.tagName.toLowerCase()}> is not supported`);
    // <video> arrives here as <img data-film>, with its frames already on disk
    bf.films = [...document.querySelectorAll("[data-film]")].map((el) => {
      const scene = bf.clips.find((c) => c !== el && c.contains(el));
      return { el, start: num(el, "start", 0) + (scene ? num(scene, "start", 0) : 0), from: num(el, "mediaStart", 0), count: num(el, "count", 1), dir: el.dataset.film };
    });
    bf.fps = num(root, "fps", 30);
    bf.seek(0);
    return JSON.stringify({
      width: num(root, "width", 1080), height: num(root, "height", 1920), fps: num(root, "fps", 30), duration: bf.length,
      errors: bf.errors, notes: bf.notes, sounds: bf.sounds,
      audio: [...document.querySelectorAll("audio")].map((a) => ({
        src: a.getAttribute("src"), start: num(a, "start", 0), volume: num(a, "volume", 1),
        from: num(a, "mediaStart", 0), duration: num(a, "duration", 0),
      })),
    });
  };

  // ---- seek: the whole video as a pure function of time
  bf.seek = (t) => {
    const shown = new Map();
    for (const c of bf.clips) {
      const s = num(c, "start", 0), d = num(c, "duration", 1e9), on = t >= s - 1e-6 && t < s + d - 1e-6;
      if (c.dataset.reuse) {
        // data-reuse="hook": show that scene again from data-from, with no second copy of its HTML
        if (on) shown.set(host(c.dataset.reuse), t - s + num(c, "from", 0));
      } else if (on || !shown.has(c)) shown.set(c, on ? Math.min(t - s, d) : null);
    }
    // GSAP must see the unscaled dash offset, so put it back before the timelines move
    for (const p of bf.paths) p.el.style.strokeDashoffset = p.off;
    for (const [c, local] of shown) {
      c.style.visibility = local === null ? "hidden" : "visible";
      const tl = window.__timelines[c.dataset.compositionId];
      if (tl && local !== null) tl.totalTime(Math.max(0, local), false);
    }
    for (const p of bf.paths) {
      p.off = p.el.style.strokeDashoffset || p.off;
      p.el.style.strokeDashoffset = String(parseFloat(p.off) * p.k);
    }
    for (const f of bf.films) {
      const n = Math.max(1, Math.min(f.count, Math.floor((t - f.start + f.from) * bf.fps + 1e-6) + 1));
      f.el.dataset.frame = n;
    }
    bf.visible = [...shown].filter(([, l]) => l !== null).map(([c]) => c);
  };
  // For pages with films: seek, then load only the clip pictures this moment shows
  bf.settle = async (t) => { 
    bf.seek(t);
    for (const f of bf.films) {
      if (getComputedStyle(f.el).visibility === "hidden") continue;
      const src = `${f.dir}/${f.el.dataset.frame.padStart(5, "0")}.jpg`;
      if (f.el.getAttribute("src") !== src) { f.el.setAttribute("src", src); await f.el.decode(); }
    }
    return "ok";
  };
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) | 0; return h >>> 0; };
  // One number per frame. Equal neighbours are the same picture, so the renderer draws it once.
  bf.fingerprints = (fps, frames) => {
    const out = [];
    for (let f = 0; f < frames; f++) {
      bf.seek(f / fps);
      out.push(hash(bf.visible.map((c) => c.outerHTML).join("")));
    }
    return JSON.stringify(out);
  };

  // data-sounds="auto" on the root: every kit.slap and kit.ink makes its own sound
  const kinds = { slap: ["slap", 0.8], ink: ["marker", 0.6] };
  bf.wrapKit = () => {
    if (!window.kit) return;
    bf.kitCalls = [];
    for (const name in kinds) {
      const plainKit = kit[name];
      kit[name] = (tl, sel, at, ...rest) => { bf.kitCalls.push([name, start() + at]); return plainKit(tl, sel, at, ...rest); };
    }
  };
  bf.autoSounds = () => { for (const [k, at] of bf.kitCalls || []) bf.sounds.push({ name: kinds[k][0], at: +at.toFixed(3), volume: kinds[k][1] }); };

  // ---- check: looks at the laid-out page at many moments and reports what a viewer would notice
  const textBoxes = (c) => {
    const out = [], walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode, el = n.parentElement;
      if (!n.textContent.trim() || el.closest("script,style")) continue;
      if (opacity(el) < 0.5) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      const b = r.getBoundingClientRect();
      if (b.width > 1 && b.height > 1) out.push({ el, text: n.textContent.trim().slice(0, 40), b, clip: c });
    }
    return out;
  };
  const opacity = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= +native(e).opacity; return o; };
  // Is there a picture or a solid box on top of this element at this point?
  const covered = (el, x, y) => {
    for (const top of document.elementsFromPoint(x, y)) {
      if (top === el || el.contains(top) || top.contains(el)) return false;
      const css = native(top);
      if (opacity(top) > 0.9 && (top.tagName === "IMG" || /^rgb\(|, 1\)$/.test(css.backgroundColor))) return true;
    }
    return false;
  };
  bf.check = (zones) => {
    const W = num(bf.root, "width", 1080), H = num(bf.root, "height", 1920), found = new Map();
    const report = (rule, scene, text, at) => { const k = rule + scene + text; if (!found.has(k)) found.set(k, { rule, scene, text, at: +at.toFixed(2) }); };
    const scenes = bf.clips.filter((c) => c.dataset.compositionId);
    for (const c of scenes) {
      const s = num(c, "start", 0), d = num(c, "duration", 0), id = c.dataset.compositionId, captions = c.dataset.trackKind === "captions";
      const moments = captions ? Array.from({ length: Math.ceil(d * 4) }, (_, i) => i / 4) : [0.4, 0.7, 0.97].map((k) => k * d);
      for (const m of moments) {
        bf.seek(s + m);
        const shown = c.dataset.reuse ? host(c.dataset.reuse) : c, texts = textBoxes(shown);
        for (const t of texts) {
          const zone = zones.find((z) => t.b.top + t.b.height / 2 >= z[0] && t.b.top + t.b.height / 2 < z[1]);
          const over = zone ? Math.max(zone[2] - t.b.left, t.b.right - zone[3]) : 999;
          if (over > 4 && !t.el.closest("[data-allow-unsafe]"))
            report("safe-zone", id, zone ? `"${t.text}" is ${Math.round(over)} px past the side safe area` : `"${t.text}" sits where the app's buttons go`, s + m);
        }
        for (const t of texts) {
          if (t.el.closest("[data-layout-allow-overlap]") || texts.some((o) => o !== t && o.text === t.text)) continue;
          const y = t.b.top + t.b.height / 2;
          if ([0.2, 0.5, 0.8].every((k) => covered(t.el, t.b.left + k * t.b.width, y))) report("hidden", id, `"${t.text}" is behind something`, s + m);
        }
        if (captions) continue;
        for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
          const a = texts[i], b = texts[j];
          if (a.el.contains(b.el) || b.el.contains(a.el) || a.el.closest("[data-layout-allow-overlap]") !== b.el.closest("[data-layout-allow-overlap]")) continue;
          // a line's box is taller than its letters, so trim it before deciding that two lines touch
          const trim = (r) => [r.top + 0.2 * r.height, r.bottom - 0.2 * r.height], [t1, b1] = trim(a.b), [t2, b2] = trim(b.b);
          const w = Math.min(a.b.right, b.b.right) - Math.max(a.b.left, b.b.left), h = Math.min(b1, b2) - Math.max(t1, t2);
          if (w > 6 && h > 0.15 * Math.min(a.b.height, b.b.height)) report("overlap", id, `"${a.text}" and "${b.text}" overlap`, s + m);
        }
        if (m > 0.9 * d && d > 0.5 && !shown.querySelector("[data-film]")) bf.composition(shown, zones, W, H, (rule, text) => report(rule, id, text, s + m));
      }
    }
    bf.seek(0);
    return JSON.stringify([...found.values()]);
  };
  // Is the settled frame nearly empty, or all pushed to one side? Judged on a grid over the safe area.
  bf.composition = (c, zones, W, H, report) => {
    const top = Math.min(...zones.map((z) => z[0])), bottom = Math.max(...zones.map((z) => z[1]));
    const left = Math.min(...zones.map((z) => z[2])), right = Math.max(...zones.map((z) => z[3]));
    const boxes = [...c.querySelectorAll("img, path, rect, circle, line, polyline")].filter((e) => opacity(e) > 0.5)
      .map((e) => e.getBoundingClientRect()).concat(textBoxes(c).map((t) => t.b)).filter((b) => b.width * b.height < 0.8 * W * H);
    let filled = 0, sum = 0; const nx = 12, ny = 16;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const px = left + ((x + 0.5) * (right - left)) / nx, py = top + ((y + 0.5) * (bottom - top)) / ny;
      if (boxes.some((b) => px >= b.left && px <= b.right && py >= b.top && py <= b.bottom)) { filled++; sum += (y + 0.5) / ny; }
    }
    const share = filled / (nx * ny);
    if (share < 0.18) report("empty", `only ${Math.round(share * 100)}% of the usable frame has anything in it`);
    else if (sum / filled < 0.3) report("lopsided", `everything sits near the top; the lower part is bare`);
    else if (sum / filled > 0.72) report("lopsided", `everything sits near the bottom; the upper part is bare`);
  };
})();
