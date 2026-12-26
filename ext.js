/* Erweiterungsmodul: Stationstypen, Werkzeuge, Spiele, Abspielgerät und Brief.
   Alle Inhalte kommen aus den verschlüsselten Falldaten, hier steht nur Mechanik. */
(() => {
  "use strict";

  // Handschrift nachladen, ohne das erste Zeichnen aufzuhalten
  try {
    if (!document.querySelector('link[href*="Caveat"]')) {
      const l = document.createElement("link");
      l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&display=swap";
      document.head.appendChild(l);
    }
  } catch { /* egal */ }

  // ---------- Helfer ----------
  const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const E = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
  const hhmm = (m) => { m = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const range = (n) => Array.from({ length: n }, (_, k) => k);

  let UID = 0;
  const uids = new WeakMap();
  const uidOf = (o) => { if (!uids.has(o)) uids.set(o, "x2u" + (++UID)); return uids.get(o); };

  // Gespeicherter Zustand unter S.x2
  function mem(ctx, key, init, ok) {
    const x = ctx.S.x2 = ctx.S.x2 && typeof ctx.S.x2 === "object" ? ctx.S.x2 : {};
    let good = false;
    try { good = x[key] != null && (!ok || ok(x[key])); } catch { /* alter Stand passt nicht */ }
    if (!good) x[key] = init();
    return x[key];
  }
  const forget = (ctx, key) => { if (ctx.S.x2) delete ctx.S.x2[key]; ctx.save(); };

  // SVG einbetten: ids bekommen je Einbettung ein eigenes Präfix
  function svgIn(svg) {
    svg = String(svg || "");
    const p = "x2i" + (++UID) + "-", ids = new Set();
    svg.replace(/\sid=(["'])(.*?)\1/g, (_, q, id) => { ids.add(id); return ""; });
    if (!ids.size) return svg;
    return svg
      .replace(/(\sid=)(["'])(.*?)\2/g, (_, a, q, id) => a + q + p + id + q)
      .replace(/url\((["']|&quot;)?#([^)"'&]+)(["']|&quot;)?\)/g, (m, a, id) => (ids.has(id) ? `url(#${p}${id})` : m))
      .replace(/((?:xlink:)?href=)(["'])#(.*?)\2/g, (m, a, q, id) => (ids.has(id) ? a + q + "#" + p + id + q : m))
      .replace(/(aria-(?:labelledby|describedby)=)(["'])(.*?)\2/g, (m, a, q, v) => a + q + v.split(/\s+/).map((id) => (ids.has(id) ? p + id : id)).join(" ") + q)
      .replace(/<style[^>]*>[\s\S]*?<\/style>/g, (s) => s.replace(/#([\w-]+)/g, (m, id) => (ids.has(id) ? "#" + p + id : m)));
  }
  // SVG als eigenständiges Bild (für Miniaturen und Kacheln)
  function svgUri(svg, view) {
    svg = String(svg || "").trim();
    const xl = /xlink:/.test(svg);
    svg = svg.replace(/^[\s\S]*?<svg\b([^>]*)>/, (m, at) => {
      const vb = view || (at.match(/viewBox=["']([^"']+)/) || [])[1] || "0 0 100 100";
      const [, , w, h] = vb.trim().split(/[\s,]+/);
      at = at.replace(/\s(width|height|viewBox|preserveAspectRatio|class|style)=(["']).*?\2/g, "");
      if (!/xmlns=/.test(at)) at += ' xmlns="http://www.w3.org/2000/svg"';
      if (xl && !/xmlns:xlink/.test(at)) at += ' xmlns:xlink="http://www.w3.org/1999/xlink"';
      return `<svg${at} viewBox="${vb}" width="${w}" height="${h}">`;
    });
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg).replace(/'/g, "%27");
  }

  // Tippen = einmal, Halten = wiederholen
  function hold(btn, fn) {
    let t = null, r = null, fired = false;
    const stop = () => { clearTimeout(t); clearInterval(r); t = r = null; };
    btn.addEventListener("pointerdown", (e) => { if (e.button) return; fired = false; stop(); t = setTimeout(() => { r = setInterval(() => { if (!btn.isConnected) return stop(); fired = true; fn(); }, 95); }, 420); });
    ["pointerup", "pointercancel", "pointerleave"].forEach((n) => btn.addEventListener(n, stop));
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
    btn.addEventListener("click", () => { if (fired) { fired = false; return; } fn(); });
  }
  const goBtn = (st, txt) => `<button type="button" class="btn big x2-go">${E(st.button || txt)}</button>`;
  const rootOf = (st, ctx) => ctx.app.querySelector(`[data-x2="${st.id}"]`);
  const line = (el, t, cls = "") => { el.className = "x2-say " + cls; el.textContent = t; };
  const photosOf = (ctx, from) => { const p = ctx.S.solved && ctx.S.solved[from]; return (p && p.photos) || []; };

  // ---------- Großansicht mit Lupe ----------
  function lightbox(list, k, ctx) {
    const back = document.activeElement;
    const ov = document.createElement("div");
    ov.className = "x2-lb"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Foto groß");
    ov.innerHTML = `<div class="x2-lb-top"><b></b><button type="button" class="x2-lb-x" aria-label="Schließen">✕</button></div>
      <div class="x2-lb-view"><div class="x2-lb-pic"></div></div>
      <div class="x2-lb-bar"><button type="button" data-a="prev" aria-label="Vorheriges Foto">‹</button><button type="button" data-a="out" aria-label="Kleiner">−</button><button type="button" data-a="in" aria-label="Größer">+</button><button type="button" data-a="next" aria-label="Nächstes Foto">›</button></div>
      <p class="x2-lb-tip">Doppelt tippen vergrößert. Mit dem Finger verschieben.</p>`;
    document.body.appendChild(ov);
    const view = ov.querySelector(".x2-lb-view"), pic = ov.querySelector(".x2-lb-pic"), ttl = ov.querySelector("b");
    let z = 1, x = 0, y = 0, W = 0, H = 0;
    const put = () => {
      const vw = view.clientWidth, vh = view.clientHeight, mx = Math.max(0, (W * z - vw) / 2), my = Math.max(0, (H * z - vh) / 2);
      x = clamp(x, -mx, mx); y = clamp(y, -my, my);
      pic.style.width = W * z + "px"; pic.style.height = H * z + "px";
      pic.style.transform = `translate(calc(-50% + ${x}px),calc(-50% + ${y}px))`;
      view.classList.toggle("zoomed", z > 1);
    };
    const zoom = (nz, cx = 0, cy = 0) => { nz = clamp(nz, 1, 6); x = cx - (cx - x) * nz / z; y = cy - (cy - y) * nz / z; z = nz; put(); };
    const fit = () => { const s = pic.querySelector("svg"), vb = s && s.viewBox.baseVal, r = vb && vb.width ? vb.width / vb.height : 640 / 440; W = Math.min(view.clientWidth, view.clientHeight * r); H = W / r; put(); };
    const show = (n) => { k = (n + list.length) % list.length; const p = list[k]; pic.innerHTML = svgIn(p.svg); ttl.textContent = p.title || `Foto ${p.n}${p.letter ? ` · Buchstabe ${p.letter}` : ""}`; z = 1; x = y = 0; fit(); };
    const close = () => { removeEventListener("resize", fit); document.removeEventListener("keydown", key, true); ov.remove(); if (back && back.isConnected) back.focus({ preventScroll: true }); };
    const key = (e) => {
      const K = e.key, st = 60;
      if (K === "Escape") close();
      else if (K === "+" || K === "=") zoom(z * 1.4);
      else if (K === "-") zoom(z / 1.4);
      else if (K === "ArrowLeft") { if (z > 1) { x += st; put(); } else show(k - 1); }
      else if (K === "ArrowRight") { if (z > 1) { x -= st; put(); } else show(k + 1); }
      else if (K === "ArrowUp") { y += st; put(); } else if (K === "ArrowDown") { y -= st; put(); }
      else if (K === "Tab") { const f = [...ov.querySelectorAll("button")], i = f.indexOf(document.activeElement); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
      else return;
      e.preventDefault(); e.stopPropagation();
    };
    const pts = new Map(); let lastTap = 0, moved = 0, pinch = null;
    const rel = (e) => { const r = view.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
    view.addEventListener("pointerdown", (e) => { try { view.setPointerCapture(e.pointerId); } catch { /* egal */ } pts.set(e.pointerId, rel(e)); moved = 0; pinch = null; });
    view.addEventListener("pointermove", (e) => {
      const a = pts.get(e.pointerId); if (!a) return; const b = rel(e);
      if (pts.size === 1) { x += b[0] - a[0]; y += b[1] - a[1]; moved += Math.hypot(b[0] - a[0], b[1] - a[1]); put(); }
      pts.set(e.pointerId, b);
      if (pts.size === 2) { const [p, q] = [...pts.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) zoom(z * d / pinch, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); pinch = d; moved = 99; }
    });
    const up = (e) => { if (!pts.delete(e.pointerId)) return; pinch = null; if (e.type === "pointerup" && moved < 8) { const now = Date.now(), c = rel(e); if (now - lastTap < 330) { zoom(z > 1 ? 1 : 2.6, c[0], c[1]); lastTap = 0; } else lastTap = now; } };
    view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up);
    view.addEventListener("wheel", (e) => { e.preventDefault(); const c = rel(e); zoom(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), c[0], c[1]); }, { passive: false });
    ov.querySelector(".x2-lb-x").onclick = close;
    ov.querySelectorAll("[data-a]").forEach((b) => b.onclick = () => { ctx.sfx.key(); ({ prev: () => show(k - 1), next: () => show(k + 1), in: () => zoom(z * 1.5), out: () => zoom(z / 1.5) })[b.dataset.a](); });
    if (list.length < 2) ov.querySelectorAll('[data-a="prev"],[data-a="next"]').forEach((b) => b.remove());
    addEventListener("resize", fit); document.addEventListener("keydown", key, true);
    ctx.STOPS.push(() => { if (ov.isConnected) close(); });
    show(k); ov.querySelector(".x2-lb-x").focus({ preventScroll: true }); ctx.sfx.scan();
  }

  const types = {}, partsOf = {}, games = {}, tools = {};

  // =====================================================================
  //  STATIONEN
  // =====================================================================

  // ---------- Sitzordnung ----------
  const SEATS = [2, 3, 4, 5, 6, 7, 8, 9, 10];
  partsOf.seat = (a) => [...a];
  types.seat = {
    html(st) {
      const u = st.ui || {}, fix = u.fixed || {};
      const seat = (n) => fix[n]
        ? `<div class="x2-seat s${n} fix"><i>${n}</i><span class="x2-plate"></span><b>${E(fix[n])}</b></div>`
        : `<button type="button" class="x2-seat s${n}" data-seat="${n}"><i>${n}</i><span class="x2-plate"></span><b></b></button>`;
      return `<div class="x2-seatwrap" data-x2="${E(st.id)}">
        <p class="x2-how"><b>So geht’s:</b> Tippt auf einen Namen und dann auf einen Platz. Wer schon sitzt, lässt sich genauso umsetzen oder tauschen.</p>
        <div class="x2-tray" aria-label="Tischkarten"></div>
        <p class="x2-say" role="status"></p>
        <div class="x2-room">
          <span class="x2-door">${E(u.left || "zur Küche")}</span>
          <div class="x2-table">${range(10).map((k) => seat(k + 1)).join("")}<div class="x2-cloth" aria-hidden="true"><span></span><span></span><span></span></div></div>
          <span class="x2-window">${E(u.right || "Fenster")}</span>
        </div>
        <div class="x2-row"><button type="button" class="ghost x2-clear">Tisch abräumen</button></div>
        ${goBtn(st, "Sitzordnung prüfen")}</div>`;
    },
    wire(st, ctx, submit) {
      const root = rootOf(st, ctx), ppl = st.ui.people, ids = ppl.map((p) => p.id);
      const at = mem(ctx, "t:" + st.id, () => ({}), (v) => Object.values(v).every((x) => ids.includes(x)));
      const tray = root.querySelector(".x2-tray"), say = root.querySelector(".x2-say"), go = root.querySelector(".x2-go");
      let sel = null;
      const name = (id) => ppl.find((p) => p.id === id).name;
      const where = (id) => Object.keys(at).find((n) => at[n] === id);
      const draw = (pop) => {
        const left = ppl.filter((p) => !where(p.id));
        tray.innerHTML = left.map((p) => `<button type="button" class="x2-card" data-p="${E(p.id)}" aria-pressed="${sel === p.id}">${E(p.name)}</button>`).join("")
          + (sel && where(sel) ? `<button type="button" class="x2-card back" data-back>↩ ${E(name(sel))} vom Tisch nehmen</button>` : "")
          + (!left.length && !(sel && where(sel)) ? `<span class="x2-allin">Alle sitzen. Tippt auf einen Platz, um umzusetzen.</span>` : "");
        root.querySelectorAll("[data-seat]").forEach((b) => {
          const n = b.dataset.seat, id = at[n];
          b.querySelector("b").textContent = id ? name(id) : "frei";
          b.classList.toggle("on", !!id); b.classList.toggle("sel", !!id && id === sel); b.classList.toggle("can", !!sel && id !== sel);
          b.classList.toggle("pop", pop === n);
          b.setAttribute("aria-label", `Platz ${n}, ${id ? name(id) : "frei"}`);
        });
        const n = SEATS.filter((s) => at[s]).length;
        go.disabled = n < 9;
        line(say, sel ? `${name(sel)}: Wohin?` : n < 9 ? `${n} von 9 Plätzen besetzt` : "Tafel vollständig. Bereit zur Prüfung.", sel ? "act" : "");
      };
      tray.onclick = (e) => {
        const c = e.target.closest("button"); if (!c) return; ctx.sfx.key();
        if ("back" in c.dataset) { delete at[where(sel)]; sel = null; ctx.save(); return draw(); }
        sel = sel === c.dataset.p ? null : c.dataset.p; draw();
        const nb = tray.querySelector(`[data-p="${CSS.escape(c.dataset.p)}"]`); if (nb) nb.focus({ preventScroll: true });
      };
      root.querySelectorAll("[data-seat]").forEach((b) => b.onclick = () => {
        const n = b.dataset.seat, here = at[n];
        if (!sel) { if (here) { sel = here; ctx.sfx.key(); draw(); } else line(say, "Wählt erst oben einen Namen aus.", "act"); return; }
        if (here === sel) { sel = null; return draw(); }
        const old = where(sel);
        if (old) { if (here) at[old] = here; else delete at[old]; }
        at[n] = sel; sel = null; ctx.save(); draw(n);
        ctx.tone(1900, 0.25, "sine", 0.04); ctx.tone(2500, 0.2, "sine", 0.025, 0.03);
      });
      root.querySelector(".x2-clear").onclick = () => { Object.keys(at).forEach((k) => delete at[k]); sel = null; ctx.save(); ctx.sfx.key(); draw(); };
      go.onclick = () => submit(SEATS.map((n) => at[n]).join(""));
      draw();
    },
  };

  // ---------- Fotos ordnen ----------
  partsOf.photos = (a) => [...a];
  types.photos = {
    html(st) {
      return `<div class="x2-pho" data-x2="${E(st.id)}">
        <p class="x2-how"><b>So geht’s:</b> Tippt ein Foto an und dann den Platz, an den es soll. Die beiden tauschen. Mit der Lupe seht ihr es groß und könnt blättern.</p>
        <p class="x2-say" role="status"></p>
        <ol class="x2-phog"></ol>${goBtn(st, "Reihenfolge prüfen")}</div>`;
    },
    wire(st, ctx, submit) {
      const ph = st.ui.photos, n = ph.length, root = rootOf(st, ctx), q = (x) => root.querySelector(x);
      const ord = mem(ctx, "t:" + st.id, () => range(n), (v) => Array.isArray(v) && v.length === n && new Set(v).size === n && v.every((k) => ph[k]));
      const uri = ph.map((p) => svgUri(p.svg)); let sel = null;
      const list = q(".x2-phog"), say = q(".x2-say"), word = () => ord.map((k) => ph[k].letter).join("");
      list.innerHTML = ord.map((_, i) => `<li><button type="button" class="p" data-i="${i}"><img alt="" decoding="async"><i>${i + 1}</i></button><button type="button" class="z" data-z="${i}">🔍 Groß</button></li>`).join("");
      const draw = () => {
        list.querySelectorAll("li").forEach((li, i) => {
          const p = ph[ord[i]], b = li.querySelector(".p"), im = li.querySelector("img");
          if (im.src !== uri[ord[i]]) im.src = uri[ord[i]];
          b.setAttribute("aria-pressed", sel === i); b.setAttribute("aria-label", `Platz ${i + 1}: Foto mit Buchstabe ${p.letter}`);
          li.querySelector(".z").setAttribute("aria-label", `Foto ${p.letter} auf Platz ${i + 1} vergrößern`);
          li.classList.toggle("can", sel != null && sel !== i);
        });
        line(say, sel == null ? "1 ist das früheste Foto, 10 das späteste." : `Foto ${ph[ord[sel]].letter} von Platz ${sel + 1}: Wohin?`, sel == null ? "" : "act");
      };
      list.onclick = (e) => {
        const z = e.target.closest("[data-z]"), b = e.target.closest("[data-i]");
        if (z) return lightbox(ord.map((k, i) => ({ title: `Platz ${i + 1} · Buchstabe ${ph[k].letter}`, svg: ph[k].svg })), +z.dataset.z, ctx);
        if (!b) return; const i = +b.dataset.i; ctx.sfx.key();
        if (sel == null) sel = i; else { if (sel !== i) { [ord[sel], ord[i]] = [ord[i], ord[sel]]; ctx.save(); } sel = null; }
        draw();
      };
      q(".x2-go").onclick = () => submit(word());
      draw();
    },
  };

  // ---------- Unterlagen: Kacheln im Schritt, Aktenmappe, Notizhilfe ----------
  const docTile = (d, neu) => `<button type="button" class="x2-file${neu ? " neu" : ""}" data-doc="${E(d.id)}"><span class="ic" aria-hidden="true">${d.icon}</span><span><b>${E(d.title)}</b><small>${E(d.sub || "")}</small></span>${neu ? "<em>neu</em>" : ""}</button>`;
  function brief(st) {  // über dem Eingabefeld: neue Unterlagen
    const ds = st.docs || []; if (!ds.length) return "";
    return `<section class="x2-new"><h2>📂 ${ds.length === 1 ? "Neue Unterlage" : "Neue Unterlagen"} <small>antippen zum Lesen</small></h2><div class="x2-files">${ds.map((d) => docTile(d, true)).join("")}</div></section>
      ${ds.filter((d) => d.inline).map((d) => `<div class="x2-blatt inline ${E(d.cls)}">${d.inline}</div>`).join("")}`;
  }
  const notiz = (st) => ((st.notiz || []).length ? `<aside class="x2-notiz"><h2>✍️ Für euer Ermittlerheft</h2><ul>${st.notiz.map((x) => `<li>${E(x)}</li>`).join("")}</ul></aside>` : "");

  let MAP = null; // offene Aktenmappe
  const wide = matchMedia("(min-width:1180px)");
  const allDocs = (g) => g.flatMap((x) => x.docs);
  function folder(groups, ctx) {  // nach jedem Zeichnen: groups = [{ label, docs, now }] der freigegebenen Schritte
    let fab = document.querySelector(".x2-fab"); const n = allDocs(groups).length;
    if (!n) { if (fab) fab.remove(); if (MAP) MAP.close(); return; }
    if (!fab) { fab = document.createElement("button"); fab.type = "button"; fab.className = "x2-fab"; document.body.appendChild(fab); }
    document.body.classList.add("x2-hasfab");
    fab.innerHTML = `<span aria-hidden="true">📂</span> Aktenmappe <b>${n}</b>`; fab.setAttribute("aria-label", `Aktenmappe öffnen, ${n} Unterlagen`);
    fab.onclick = () => { ctx.sfx.key(); openMap(ctx).list(); };
    ctx.app.querySelectorAll("[data-doc]").forEach((b) => b.onclick = () => { ctx.sfx.key(); openMap(ctx).show(b.dataset.doc); });
    folder.groups = groups;
    if (MAP) MAP.refresh();
  }
  function openMap(ctx) {
    if (MAP) return MAP;
    const back = document.activeElement, el = document.createElement("aside"), pos = {}; let cur = null, pushed = false;
    el.className = "x2-map"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Aktenmappe");
    el.innerHTML = `<div class="x2-mt"><button type="button" class="li" aria-label="Zur Übersicht">☰<span> Alle</span></button><b tabindex="-1"></b><button type="button" class="fs" data-f="-1" aria-label="Schrift kleiner">A−</button><button type="button" class="fs" data-f="1" aria-label="Schrift größer">A+</button><button type="button" class="x" aria-label="Aktenmappe schließen">✕</button></div>
      <div class="view"></div><div class="x2-mn"><button type="button" data-n="-1">‹ Vorige</button><button type="button" data-n="1">Nächste ›</button></div>`;
    document.body.appendChild(el);
    const q = (x) => el.querySelector(x), view = q(".view"), docs = () => allDocs(folder.groups || []);
    const mode = () => { document.body.classList.toggle("x2-split", wide.matches); document.body.classList.toggle("x2-modal", !wide.matches); el.setAttribute("aria-modal", !wide.matches); };
    const size = (d) => { const s = mem(ctx, "w:docfs", () => 0, (v) => typeof v === "number"); const v = clamp(s + d, -2, 5); if (d) { ctx.S.x2["w:docfs"] = v; ctx.save(); } view.style.setProperty("--dfs", 17 + v * 1.5 + "px"); };
    const keep = () => { pos[cur || ""] = view.scrollTop; };
    const list = () => {
      keep(); cur = null; el.classList.remove("one"); q(".x2-mt b").textContent = "Aktenmappe";
      view.innerHTML = [...folder.groups].reverse().filter((g) => g.docs.length).map((g) => `<section><h3>${E(g.label)}${g.now ? " · jetzt" : ""}</h3><div class="x2-files">${g.docs.map((d) => docTile(d, g.now)).join("")}</div></section>`).join("");
      view.scrollTop = pos[""] || 0;
      view.querySelectorAll("[data-doc]").forEach((b) => b.onclick = () => { ctx.sfx.key(); show(b.dataset.doc); });
    };
    const show = (id) => {
      const l = docs(), k = l.findIndex((d) => d.id === id); if (k < 0) return list();
      keep(); const d = l[k]; cur = id; el.classList.add("one"); q(".x2-mt b").textContent = d.title;
      if (d.photos) {
        const ph = [...photosOf(ctx, d.photos)].sort((a, b) => a.n - b.n);
        view.innerHTML = `<div class="x2-gal">${ph.map((p, i) => `<button type="button" data-k="${i}" aria-label="Foto ${p.n} groß ansehen"><img alt="" src="${svgUri(p.svg)}"><span>Foto ${p.n}${p.letter ? ` · ${E(p.letter)}` : ""}</span></button>`).join("")}</div>`;
        view.querySelectorAll("[data-k]").forEach((b) => b.onclick = () => lightbox(ph, +b.dataset.k, ctx));
      } else {
        view.innerHTML = `<article class="x2-blatt ${E(d.cls)}">${svgIn(d.html)}</article>`;
        const art = view.querySelector("[data-art]");
        if (art) { const t = ctx.C.stages.flatMap((s) => s.tools || []).find((x) => x.type === "lamp"); if (t) { art.innerHTML = `<button type="button" class="d-zoom">${svgIn(t.data.base)}<span>🔍 Antippen zum Vergrößern</span></button>`; art.firstChild.onclick = () => lightbox([{ title: d.title, svg: t.data.base }], 0, ctx); } }
        view.querySelectorAll("[data-zoom]").forEach((b) => b.onclick = () => lightbox([{ title: b.dataset.zoom, svg: b.querySelector("svg").outerHTML }], 0, ctx));
        const vn = view.querySelectorAll(".vn"); view.querySelectorAll("[data-go]").forEach((b) => b.onclick = () => vn[+b.dataset.go].scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" }));
      }
      view.scrollTop = pos[id] || 0;
      el.querySelectorAll("[data-n]").forEach((b) => { const o = l[k + +b.dataset.n]; b.disabled = !o; b.onclick = () => { ctx.sfx.key(); show(o.id); }; });
    };
    const kill = () => { removeEventListener("popstate", pop); document.removeEventListener("keydown", key); wide.removeEventListener("change", mode); el.remove(); document.body.classList.remove("x2-split", "x2-modal"); MAP = null; if (back && back.isConnected) back.focus({ preventScroll: true }); };
    const pop = () => { pushed = false; const lb = document.querySelector(".x2-lb-x"); if (lb) lb.click(); kill(); };
    const close = () => { if (pushed) { pushed = false; history.back(); } kill(); };
    const key = (e) => {
      if (document.querySelector(".x2-lb")) return;
      if (e.key === "Escape") close();
      else if (e.key === "Tab" && !wide.matches) { const f = [...el.querySelectorAll("button:not(:disabled)")].filter((b) => b.offsetParent), i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
    };
    q(".x").onclick = () => { ctx.sfx.key(); close(); }; q(".li").onclick = () => { ctx.sfx.key(); list(); };
    el.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => size(+b.dataset.f));
    addEventListener("popstate", pop); document.addEventListener("keydown", key); wide.addEventListener("change", mode);
    if (!wide.matches) { history.pushState({ x2map: 1 }, ""); pushed = true; }
    mode(); size(0); q(".x2-mt b").focus({ preventScroll: true });
    return (MAP = { list, show, close, refresh: () => { if (!wide.matches) return close(); if (cur) { if (!docs().some((d) => d.id === cur)) list(); else show(cur); } else list(); } });
  }

  // ---------- Sätze streichen ----------
  types.strike = {
    html(st) {
      const u = st.ui;
      return `<div data-x2="${E(st.id)}">
        <p class="x2-how"><b>So geht’s:</b> Tippt auf einen Satz, um ihn mit dem Rotstift zu streichen. Noch einmal tippen nimmt den Strich zurück.</p>
        <div class="x2-paper x2-strike">
          ${u.head ? `<p class="x2-pin">${E(u.head)}</p>` : ""}
          ${u.intro ? `<p class="x2-hand">${E(u.intro)}</p>` : ""}
          <ol>${u.lines.map((l, k) => `<li><button type="button" class="x2-line" data-n="${k + 1}" aria-pressed="false"><i>${k + 1}.</i><span class="x2-hand"><span class="x2-ink">${E(l)}</span></span></button></li>`).join("")}</ol>
          ${u.foot ? `<p class="x2-hand">${E(u.foot)}</p>` : ""}
          ${u.sign ? `<p class="x2-hand x2-sign">${E(u.sign)}</p>` : ""}
        </div>
        <p class="x2-say" role="status"></p>
        ${goBtn(st, "Gestrichene Sätze prüfen")}</div>`;
    },
    wire(st, ctx, submit) {
      const root = rootOf(st, ctx), need = st.ui.need || 5, say = root.querySelector(".x2-say"), go = root.querySelector(".x2-go");
      const on = mem(ctx, "t:" + st.id, () => [], Array.isArray);
      const draw = () => {
        root.querySelectorAll(".x2-line").forEach((b) => { const v = on.includes(+b.dataset.n); b.setAttribute("aria-pressed", v); b.classList.toggle("cut", v); });
        go.disabled = on.length !== need;
        line(say, `${on.length} von ${need} Sätzen gestrichen`);
      };
      root.querySelectorAll(".x2-line").forEach((b) => b.onclick = () => {
        const n = +b.dataset.n, k = on.indexOf(n);
        if (k >= 0) { on.splice(k, 1); ctx.sfx.key(); }
        else if (on.length >= need) { ctx.sfx.wrong(); return line(say, `Es sind genau ${need} Sätze. Nehmt erst einen Strich zurück.`, "act"); }
        else { on.push(n); for (let j = 0; j < 5; j++) ctx.tone(2600 + Math.random() * 1500, 0.05, "sawtooth", 0.008, j * 0.05); }
        ctx.save(); draw();
      });
      go.onclick = () => submit([...on].sort((a, b) => a - b).join("+"));
      draw();
    },
  };

  // ---------- Kameraprotokoll ----------
  types.camera = {
    html(st, ctx) {
      const u = st.ui, ph = photosOf(ctx, u.from || "fotos");
      return `<div data-x2="${E(st.id)}">
        <p class="x2-how"><b>So geht’s:</b> Tippt auf jedes Foto, dessen Stempel nicht stimmen kann. Die Lupe zeigt es groß. Stellt dann unten ein, um wie viel die Kamera falsch ging.</p>
        <div class="x2-cam">${u.photos.map((p) => {
          const f = ph.find((q) => q.n === p.n);
          return `<div class="x2-shot"><button type="button" class="x2-shot-b" data-n="${p.n}" aria-pressed="false" aria-label="Foto ${p.n}, Stempel ${E(p.stamp)}, ${E(p.who)}">
            <span class="x2-shot-p">${f ? `<img alt="" decoding="async" src="${svgUri(f.svg)}">` : `<span class="x2-nopic">Foto ${p.n}</span>`}<em>${E(p.stamp)}</em><u aria-hidden="true">falsch</u></span>
            <span class="x2-shot-t"><b>Foto ${p.n}</b><small>${E(p.who)}</small></span></button>
            ${f ? `<button type="button" class="x2-lupe" data-big="${p.n}" aria-label="Foto ${p.n} groß ansehen">🔍</button>` : ""}</div>`;
        }).join("")}</div>
        <div class="x2-min"><span class="x2-lab" id="x2ml">Abweichung der Kamera</span>
          <div class="x2-step"><button type="button" class="ghost" data-d="-5" aria-label="5 Minuten weniger">−</button><output><b>0</b> ${E(u.unit || "Minuten")}</output><button type="button" class="ghost" data-d="5" aria-label="5 Minuten mehr">+</button></div>
          <input type="range" class="x2-range" min="0" max="90" step="5" aria-labelledby="x2ml"></div>
        <p class="x2-say" role="status"></p>
        ${goBtn(st, "Protokoll berichtigen")}</div>`;
    },
    wire(st, ctx, submit) {
      const root = rootOf(st, ctx), s = mem(ctx, "t:" + st.id, () => ({ on: [], m: 0 }), (v) => Array.isArray(v.on));
      const ph = photosOf(ctx, st.ui.from || "fotos"), rg = root.querySelector(".x2-range"), out = root.querySelector("output b"), go = root.querySelector(".x2-go"), say = root.querySelector(".x2-say");
      const draw = () => {
        s.on.sort((a, b) => a - b);
        root.querySelectorAll(".x2-shot-b").forEach((b) => b.setAttribute("aria-pressed", s.on.includes(+b.dataset.n)));
        rg.value = s.m; rg.style.setProperty("--p", s.m / 90); out.textContent = s.m;
        go.disabled = !s.on.length || !s.m;
        line(say, s.on.length ? `Falscher Stempel: Foto ${s.on.join(", ")}${s.m ? `, um ${s.m} ${st.ui.unit || "Minuten"}` : ". Jetzt noch die Minuten einstellen."}` : "Noch kein Foto markiert");
      };
      const set = (m) => { m = clamp(m, 0, 90); if (m !== s.m) { s.m = m; ctx.sfx.key(); ctx.save(); draw(); } };
      root.querySelectorAll(".x2-shot-b").forEach((b) => b.onclick = () => { const n = +b.dataset.n, k = s.on.indexOf(n); if (k >= 0) { s.on.splice(k, 1); ctx.sfx.key(); } else { s.on.push(n); ctx.tone(120, 0.14, "sine", 0.2); } ctx.save(); draw(); });
      root.querySelectorAll("[data-big]").forEach((b) => b.onclick = () => { const l = [...ph].sort((a, c) => a.n - c.n); lightbox(l, l.findIndex((q) => q.n === +b.dataset.big), ctx); });
      root.querySelectorAll("[data-d]").forEach((b) => hold(b, () => set(s.m + +b.dataset.d)));
      rg.oninput = () => set(+rg.value);
      go.onclick = () => submit([...s.on, s.m].join("+"));
      draw();
    },
  };

  // ---------- Raster ----------
  partsOf.matrix = (a) => a.match(/.{1,3}/g) || [];
  types.matrix = {
    html(st) {
      const { rows, cols } = st.ui;
      return `<div data-x2="${E(st.id)}">
        <p class="x2-how"><b>So geht’s:</b> Einmal tippen heißt <b class="y">✓ trifft zu</b>, zweimal <b class="n">✗ trifft nicht zu</b>.</p>
        <table class="x2-mx"><thead><tr><th scope="col"><span class="x2-vh">Name</span></th>${cols.map((c) => `<th scope="col">${E(c.label)}${c.sub ? `<small>${E(c.sub)}</small>` : ""}</th>`).join("")}<th scope="col" class="all">Alle ${cols.length === 3 ? "drei" : cols.length}?</th></tr></thead>
        <tbody>${rows.map((r, i) => `<tr><th scope="row">${E(r.name)}${r.role ? `<small>${E(r.role)}</small>` : ""}</th>${cols.map((c, j) => `<td><button type="button" class="x2-cell" data-k="${i * cols.length + j}"></button></td>`).join("")}<td class="all"><span data-r="${i}"></span></td></tr>`).join("")}</tbody></table>
        <p class="x2-say" role="status"></p>
        ${goBtn(st, "Raster auswerten")}</div>`;
    },
    wire(st, ctx, submit) {
      const { rows, cols } = st.ui, N = rows.length * cols.length, C = cols.length;
      const root = rootOf(st, ctx), v = mem(ctx, "t:" + st.id, () => Array(N).fill(0), (x) => x.length === N);
      const go = root.querySelector(".x2-go"), say = root.querySelector(".x2-say");
      const draw = (k) => {
        root.querySelectorAll(".x2-cell").forEach((b) => {
          const i = +b.dataset.k, s = v[i]; b.textContent = ["", "✓", "✗"][s]; b.className = "x2-cell" + ["", " y", " n"][s] + (i === k ? " pop" : "");
          b.setAttribute("aria-label", `${rows[Math.floor(i / C)].name}, ${cols[i % C].label}: ${["offen", "trifft zu", "trifft nicht zu"][s]}`);
        });
        let hit = 0;
        rows.forEach((r, i) => {
          const c = v.slice(i * C, i * C + C), el = root.querySelector(`[data-r="${i}"]`), no = c.includes(2), all = c.every((x) => x === 1);
          if (all) hit++;
          el.textContent = all ? "JA" : no ? "nein" : "?"; el.className = all ? "ja" : no ? "no" : "";
          el.closest("tr").classList.toggle("hit", all);
        });
        const open = v.filter((x) => !x).length;
        go.disabled = open > 0;
        line(say, open ? `Noch ${open} ${open === 1 ? "Feld" : "Felder"} offen` : `Raster vollständig. Alle Merkmale zusammen: ${hit} von ${rows.length} Personen.`);
      };
      root.querySelectorAll(".x2-cell").forEach((b) => b.onclick = () => { const k = +b.dataset.k; v[k] = (v[k] + 1) % 3; ctx.sfx.key(); ctx.save(); draw(k); });
      go.onclick = () => submit(v.map((x) => (x === 1 ? 1 : 0)).join(""));
      draw();
    },
  };

  // ---------- Reihenfolge ----------
  partsOf.order = (a) => [...a];
  types.order = {
    html(st) {
      return `<div data-x2="${E(st.id)}">
        <p class="x2-how"><b>So geht’s:</b> Schiebt die Karten mit den Pfeilen nach oben oder unten. Am Griff ⠿ könnt ihr sie auch ziehen. Oben steht, was zuerst geschah.</p>
        <ol class="x2-ord"></ol>${goBtn(st, "Reihenfolge prüfen")}</div>`;
    },
    wire(st, ctx, submit) {
      const items = st.ui.items, ids = items.map((i) => i.id), root = rootOf(st, ctx), ol = root.querySelector(".x2-ord");
      const mix = () => { let a, n = 0; do { a = ctx.shuffle([...ids]); } while (++n < 60 && ids.length > 2 && a.filter((x, k) => x === ids[k]).length > 1); return a; };
      const x = mem(ctx, "t:" + st.id, () => ({ o: mix() }), (v) => v.o.length === ids.length && ids.every((i) => v.o.includes(i)));
      ol.innerHTML = x.o.map((id) => { const it = items.find((q) => q.id === id); return `<li data-id="${E(id)}"><span class="x2-grip" aria-hidden="true">⠿</span><span class="x2-num"></span><span class="x2-ev"><b>${E(it.text)}</b>${it.sub ? `<small>${E(it.sub)}</small>` : ""}</span><span class="x2-ud"><button type="button" class="ghost" data-d="-1" aria-label="Nach oben: ${E(it.text)}">▲</button><button type="button" class="ghost" data-d="1" aria-label="Nach unten: ${E(it.text)}">▼</button></span></li>`; }).join("");
      const sync = (sv = true) => { const l = [...ol.children]; l.forEach((li, k) => { li.querySelector(".x2-num").textContent = k + 1; li.querySelector('[data-d="-1"]').classList.toggle("off", !k); li.querySelector('[data-d="1"]').classList.toggle("off", k === l.length - 1); }); x.o = l.map((li) => li.dataset.id); if (sv) ctx.save(); };
      const glide = (fn, skip) => {  // Karten gleiten an ihren neuen Platz
        const l = [...ol.children], was = l.map((e) => e.offsetTop); fn();
        if (calm()) return;
        l.forEach((e, k) => { const d = was[k] - e.offsetTop; if (d && e !== skip && e.animate) e.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 190, easing: "ease-out" }); });
      };
      ol.querySelectorAll("[data-d]").forEach((b) => b.onclick = () => {
        const li = b.closest("li"), up = b.dataset.d === "-1", o = up ? li.previousElementSibling : li.nextElementSibling; if (!o) return;
        glide(() => (up ? o.before(li) : o.after(li))); ctx.sfx.key(); sync(); b.focus({ preventScroll: true });
        li.classList.remove("moved"); void li.offsetWidth; li.classList.add("moved");
        const r = li.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 20) li.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" });
      });
      ol.querySelectorAll(".x2-grip").forEach((g) => {
        let y0 = null, cy = 0, raf = 0; const li = g.closest("li");
        const place = () => {
          if (y0 == null) return;
          let off = cy + scrollY - y0;
          const mid = li.offsetTop + off + li.offsetHeight / 2, p = li.previousElementSibling, n = li.nextElementSibling;
          let sw = null;
          if (p && mid < p.offsetTop + p.offsetHeight / 2) sw = () => li.after(p); else if (n && mid > n.offsetTop + n.offsetHeight / 2) sw = () => li.before(n);
          if (sw) { const was = li.offsetTop; glide(sw, li); const d = li.offsetTop - was; y0 += d; off -= d; ctx.sfx.key(); sync(false); }
          li.style.transform = `translateY(${off}px) scale(1.02)`;
        };
        const loop = () => { if (y0 == null) return; const v = cy < 80 ? -9 : cy > innerHeight - 80 ? 9 : 0; if (v) { scrollBy(0, v); place(); } raf = requestAnimationFrame(loop); };
        g.addEventListener("pointerdown", (e) => { if (e.button) return; e.preventDefault(); g.setPointerCapture(e.pointerId); cy = e.clientY; y0 = cy + scrollY; li.classList.add("drag"); loop(); });
        g.addEventListener("pointermove", (e) => { if (y0 != null) { cy = e.clientY; place(); } });
        const end = () => { if (y0 == null) return; y0 = null; cancelAnimationFrame(raf); li.style.transform = ""; li.classList.remove("drag"); sync(); };
        g.addEventListener("pointerup", end); g.addEventListener("pointercancel", end);
      });
      root.querySelector(".x2-go").onclick = () => submit(x.o.join(""));
      sync();
    },
  };

  // =====================================================================
  //  WERKZEUGE
  // =====================================================================
  const tRoot = (tool) => document.getElementById(uidOf(tool));

  // ---------- Tastenhandy ----------
  const T9 = { 2: "ABC", 3: "DEF", 4: "GHI", 5: "JKL", 6: "MNO", 7: "PQRS", 8: "TUV", 9: "WXYZ" };
  tools.t9 = {
    html(tool) {
      return `<div class="x2-t9" id="${uidOf(tool)}">
        <p class="x2-how">Tippt die Ziffern ein. Jede Taste wird zu einer Walze: <b>Tippt auf eine Walze</b>, um durch ihre Buchstaben zu blättern. 0 setzt eine Lücke.</p>
        <div class="x2-phone"><div class="x2-ph-brand">${E((tool.data && tool.data.brand) || "")}</div>
          <div class="x2-ph-scr"><div class="x2-reels" aria-live="off"></div></div>
          <div class="x2-ph-soft"><button type="button" data-k="del">⌫ Zurück</button><button type="button" data-k="clr">Alles löschen</button></div>
          <div class="x2-ph-keys">${[..."123456789*0#"].map((k) => `<button type="button" data-k="${k}"${/[1*#]/.test(k) ? ' class="dud"' : ""} aria-label="Taste ${k}${T9[k] ? " " + T9[k] : ""}"><b>${k}</b><small>${T9[k] || (k === "0" ? "Lücke" : "")}</small></button>`).join("")}</div></div></div>`;
    },
    wire(tool, st, ctx) {
      const root = tRoot(tool), s = mem(ctx, "w:t9", () => ({ d: [] }), (v) => Array.isArray(v.d)), box = root.querySelector(".x2-reels");
      const reel = ([d, i], k) => { const L = T9[d], n = L.length, at = (o) => L[(i + o + n) % n]; return `<button type="button" class="x2-reel" data-i="${k}" aria-label="Stelle ${k + 1}, Taste ${d}, zeigt ${at(0)}. Tippen blättert weiter"><i>${d}</i><span><em>${at(-1)}</em><b>${at(0)}</b><em>${at(1)}</em></span></button>`; };
      const draw = (roll) => {
        let h = "", word = "";
        s.d.forEach((c, k) => { if (c[0] === "0") { h += `<span class="x2-word">${word}</span>`; word = ""; } else word += reel(c, k); });
        if (word) h += `<span class="x2-word">${word}</span>`;
        box.innerHTML = h + (s.d.length ? `<span class="x2-caret"></span>` : `<span class="x2-ph-empty">Ziffern eingeben<span class="x2-caret"></span></span>`);
        const r = roll != null && box.querySelector(`[data-i="${roll}"]`); if (r) r.classList.add("roll");
        return r;
      };
      box.onclick = (e) => { const b = e.target.closest(".x2-reel"); if (!b) return; const k = +b.dataset.i, c = s.d[k]; c[1] = (c[1] + 1) % T9[c[0]].length; ctx.tone(900 + 90 * c[1], 0.04, "square", 0.02); ctx.save(); const r = draw(k); if (r) r.focus({ preventScroll: true }); };
      const press = (k) => {
        if (k === "del") s.d.pop(); else if (k === "clr") s.d.length = 0;
        else if (k === "0") { if (s.d.length && s.d[s.d.length - 1][0] !== "0") s.d.push(["0", 0]); }
        else if (T9[k]) { if (s.d.length >= 40) return; s.d.push([k, 0]); }
        const n = "123456789*0#".indexOf(k);
        if (n >= 0) { ctx.tone([697, 770, 852, 941][Math.floor(n / 3)], 0.11, "sine", 0.035); ctx.tone([1209, 1336, 1477][n % 3], 0.11, "sine", 0.035); } else ctx.sfx.key();
        ctx.save(); draw(/^[2-9]$/.test(k) ? s.d.length - 1 : null);
      };
      root.querySelectorAll("[data-k]").forEach((b) => (b.dataset.k === "del" ? hold(b, () => press("del")) : (b.onclick = () => press(b.dataset.k))));
      draw();
    },
  };

  // ---------- Farbenzeitstrahl ----------
  tools.yearline = {
    html(tool) {
      const d = tool.data, pos = (y) => clamp((y - d.min) / (d.max - d.min), 0, 1) * 100, its = [...d.items].sort((a, b) => a.year - b.year);
      const step = Math.max(10, Math.ceil((d.max - d.min) / 5 / 10) * 10), ticks = []; for (let y = Math.ceil(d.min / step) * step; y <= d.max; y += step) ticks.push(y);
      return `<div class="x2-yl" id="${uidOf(tool)}">
        <p class="x2-how">Stellt das Jahr ein, das auf dem Bild steht. Ihr seht sofort, welche Farben es damals schon gab.</p>
        <div class="x2-step big"><button type="button" class="ghost" data-d="-1" aria-label="Ein Jahr früher">−</button><output><small>Bild von</small><b></b></output><button type="button" class="ghost" data-d="1" aria-label="Ein Jahr später">+</button></div>
        <input type="range" class="x2-range" min="${d.min}" max="${d.max}" step="1" aria-label="Jahr des Bildes">
        <div class="x2-axis" aria-hidden="true">${ticks.map((y) => `<i style="left:${pos(y)}%">${y}</i>`).join("")}${its.filter((i) => i.year >= d.min).map((i) => `<s style="left:${pos(i.year)}%;--c:${E(i.hex || "var(--mute)")}"></s>`).join("")}<u></u></div>
        <ul class="x2-pig">${its.map((i) => `<li data-y="${i.year}">${i.hex ? `<span class="x2-sw" style="--c:${E(i.hex)}"></span>` : ""}<span><b>${E(i.name)}</b><small>${E(i.label || "seit " + i.year)}</small></span><em></em></li>`).join("")}</ul></div>`;
    },
    wire(tool, st, ctx) {
      const d = tool.data, root = tRoot(tool), s = mem(ctx, "w:yearline", () => ({ y: d.start || d.min }), (v) => v.y >= d.min && v.y <= d.max), rg = root.querySelector("input");
      const draw = () => {
        const p = (s.y - d.min) / (d.max - d.min); rg.value = s.y; rg.style.setProperty("--p", p);
        root.querySelector("output b").textContent = s.y; root.querySelector(".x2-axis u").style.left = p * 100 + "%";
        root.querySelectorAll("[data-y]").forEach((li) => { const ok = +li.dataset.y <= s.y; li.classList.toggle("ok", ok); li.querySelector("em").textContent = ok ? "gab es schon" : "gab es noch nicht"; });
      };
      const set = (y) => { y = clamp(y, d.min, d.max); if (y === s.y) return; const cross = d.items.some((i) => (i.year <= y) !== (i.year <= s.y)); s.y = y; ctx.save(); cross ? ctx.tone(740, 0.12, "sine", 0.05) : ctx.sfx.key(); draw(); };
      root.querySelectorAll("[data-d]").forEach((b) => hold(b, () => set(s.y + +b.dataset.d)));
      rg.oninput = () => set(+rg.value); draw();
    },
  };

  // ---------- Uhrenwerkstatt ----------
  const face = (cls) => `<svg class="x2-face ${cls}" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="57" class="rim"/><circle cx="60" cy="60" r="51" class="zf"/>${range(60).map((k) => `<line x1="60" y1="${k % 5 ? 12.5 : 11.5}" x2="60" y2="${k % 5 ? 15 : 18}" class="${k % 5 ? "t1" : "t5"}" transform="rotate(${k * 6} 60 60)"/>`).join("")}${range(12).map((k) => { const a = (k + 1) * Math.PI / 6; return `<text x="${(60 + 35.5 * Math.sin(a)).toFixed(1)}" y="${(60 - 35.5 * Math.cos(a) + 3.6).toFixed(1)}">${k + 1}</text>`; }).join("")}<line class="hh" x1="60" y1="66" x2="60" y2="35"/><line class="mh" x1="60" y1="69" x2="60" y2="19"/><circle cx="60" cy="60" r="3.4" class="hub"/></svg>`;
  const devText = (v) => (v ? `${Math.abs(v)} Min. ${v > 0 ? "vor" : "nach"}` : "geht richtig");
  tools.clocks = {
    html(tool) {
      return `<div class="x2-clk" id="${uidOf(tool)}">
        <p class="x2-how">Wählt eine Uhr, stellt ein, wie falsch sie geht, und dann die Zeit, die sie anzeigt. Rechts lest ihr die echte Zeit ab.</p>
        <div class="x2-tabs" lang="de" role="group" aria-label="Uhr auswählen">${tool.data.clocks.map((c) => `<button type="button" class="x2-tab" data-c="${E(c.id)}"><span>${E(c.icon || "🕰️")}</span><b>${E(c.name)}</b><small></small></button>`).join("")}</div>
        <div class="x2-lab">Diese Uhr geht</div>
        <div class="x2-step"><button type="button" class="ghost" data-v="-5" aria-label="5 Minuten weiter nach">−</button><output class="dev"></output><button type="button" class="ghost" data-v="5" aria-label="5 Minuten weiter vor">+</button></div>
        <input type="range" class="x2-range mid" min="-90" max="90" step="5" aria-label="Abweichung, links nach, rechts vor"><div class="x2-ends"><span>geht nach</span><span>richtig</span><span>geht vor</span></div>
        <div class="x2-faces"><figure>${face("a")}<figcaption>Uhr zeigt<b class="ta"></b></figcaption></figure><span class="x2-arrow" aria-hidden="true">➜</span><figure>${face("b")}<figcaption>echte Zeit<b class="tb"></b></figcaption></figure></div>
        <div class="x2-lab">Angezeigte Zeit einstellen</div>
        <div class="x2-tset"><div><button type="button" class="ghost" data-t="-60" aria-label="1 Stunde zurück">−</button><span>Stunde</span><button type="button" class="ghost" data-t="60" aria-label="1 Stunde vor">+</button></div>
        <div><button type="button" class="ghost" data-t="-5" aria-label="5 Minuten zurück">−5</button><button type="button" class="ghost" data-t="-1" aria-label="1 Minute zurück">−1</button><span>Min.</span><button type="button" class="ghost" data-t="1" aria-label="1 Minute vor">+1</button><button type="button" class="ghost" data-t="5" aria-label="5 Minuten vor">+5</button></div></div>
        <p class="x2-res" role="status"></p></div>`;
    },
    wire(tool, st, ctx) {
      const cl = tool.data.clocks, root = tRoot(tool), q = (x) => root.querySelector(x);
      const s = mem(ctx, "w:clocks", () => ({ sel: cl[0].id, dev: {}, t: {} }), (v) => v.dev && v.t && cl.some((c) => c.id === v.sel));
      const rg = q("input"), turn = {};
      const T = () => (s.t[s.sel] == null ? 22 * 60 : s.t[s.sel]);
      const hands = (sel, min) => { const f = q(sel); [[".hh", 0.5], [".mh", 6]].forEach(([h, m]) => { const key = sel + h, want = (((min * m) % 360) + 360) % 360, old = turn[key]; let a = want; if (old != null) a = old + ((((want - old) % 360) + 540) % 360 - 180); turn[key] = a; f.querySelector(h).style.transform = `rotate(${a}deg)`; }); };
      const draw = () => {
        const c = cl.find((x) => x.id === s.sel), v = s.dev[s.sel] || 0, t = T(), real = t - v;
        root.querySelectorAll("[data-c]").forEach((b) => { b.setAttribute("aria-pressed", b.dataset.c === s.sel); const d = s.dev[b.dataset.c]; b.querySelector("small").textContent = d == null ? "nicht gestellt" : devText(d); });
        q(".dev").textContent = devText(v); rg.value = v; rg.style.setProperty("--p", (v + 90) / 180);
        q(".ta").textContent = hhmm(t); q(".tb").textContent = hhmm(real); hands(".x2-face.a", t); hands(".x2-face.b", real);
        q(".x2-res").innerHTML = `Zeigt „${E(c.name)}“ <b>${hhmm(t)}</b>, ist es in Wahrheit <b class="r">${hhmm(real)} Uhr</b>.`;
      };
      const dev = (v) => { v = clamp(v, -90, 90); if (v === s.dev[s.sel]) return; s.dev[s.sel] = v; ctx.save(); ctx.tone(1800, 0.02, "square", 0.02); draw(); };
      root.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => { s.sel = b.dataset.c; ctx.save(); ctx.sfx.key(); draw(); });
      root.querySelectorAll("[data-v]").forEach((b) => hold(b, () => dev((s.dev[s.sel] || 0) + +b.dataset.v)));
      root.querySelectorAll("[data-t]").forEach((b) => hold(b, () => { s.t[s.sel] = (T() + +b.dataset.t + 1440) % 1440; ctx.save(); ctx.tone(1500, 0.02, "square", 0.02); draw(); }));
      rg.oninput = () => dev(+rg.value); draw();
    },
  };

  // ---------- Fotogalerie ----------
  const galList = (tool, ctx) => { const l = [...photosOf(ctx, (tool.data && tool.data.from) || "fotos")]; return tool.data && tool.data.order ? l.sort((a, b) => a.n - b.n) : l; };
  tools.gallery = {
    html(tool, st, ctx) {
      const l = galList(tool, ctx);
      return `<div id="${uidOf(tool)}"><p class="x2-how">Tippt auf ein Foto. In der Großansicht könnt ihr vergrößern, verschieben und weiterblättern.</p>${l.length ? "" : `<p class="muted">Noch keine Fotos in der Akte.</p>`}
        <div class="x2-gal">${l.map((p, k) => `<button type="button" data-k="${k}" aria-label="Foto ${p.n} groß ansehen" style="--r:${((k * 37) % 5 - 2) * 0.5}deg"><img alt="" decoding="async" src="${svgUri(p.svg)}"><span>Foto ${p.n}${p.letter ? ` · ${E(p.letter)}` : ""}</span></button>`).join("")}</div></div>`;
    },
    wire(tool, st, ctx) { const l = galList(tool, ctx); tRoot(tool).querySelectorAll("[data-k]").forEach((b) => b.onclick = () => lightbox(l, +b.dataset.k, ctx)); },
  };

  // Lichtkegel: bewegt nur transform, dadurch flüssig auf Handys.
  // Bei Vergrößerung wandert das Bild mit, sodass jeder Punkt erreichbar bleibt.
  const pan = (v) => clamp((v - 0.16) / 0.68, 0, 1);  // Bildrand ist schon vor dem Rand des Fensters erreicht
  function follow(stage, move, tap) {
    let down = null, far = 0;
    const at = (e) => { const r = stage.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)]; };
    stage.addEventListener("pointerdown", (e) => { if (e.button || stage.dataset.off) return; down = [e.clientX, e.clientY]; far = 0; try { stage.setPointerCapture(e.pointerId); } catch { /* egal */ } move(at(e), "down"); });
    stage.addEventListener("pointermove", (e) => { if (stage.dataset.off) return; if (down) far = Math.max(far, Math.hypot(e.clientX - down[0], e.clientY - down[1])); if (down || e.pointerType === "mouse") move(at(e), "move"); });
    const up = (e) => { if (!down) return; down = null; if (e.type === "pointerup" && far < 12 && tap) tap(at(e)); };
    stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
  }

  // ---------- Lampe ----------
  tools.lamp = {
    html(tool) {
      const d = tool.data;
      return `<div class="x2-lamp" id="${uidOf(tool)}">
        <p class="x2-how">Wählt eine Lampe und fahrt mit dem Finger über das Bild. Nach dem Loslassen bleibt der Lichtkegel stehen.</p>
        <div class="x2-seg" role="group" aria-label="Lampe"><button type="button" data-m="base">☀️ Tageslicht</button><button type="button" data-m="uv">🟣 UV</button><button type="button" data-m="ir">🔴 Infrarot</button></div>
        <div class="x2-lframe" style="--ar:${d.w / d.h}"><div class="x2-stage" tabindex="0" role="img" aria-label="Gemälde unter der Lampe. Pfeiltasten bewegen den Lichtkegel" style="aspect-ratio:${d.w}/${d.h}">
          <div class="x2-ly base">${svgIn(d.base)}</div><div class="x2-dim"></div>
          <div class="x2-cone"><div class="x2-ly uv">${svgIn(d.uv)}</div><div class="x2-ly ir">${svgIn(d.ir)}</div></div></div></div>
        <div class="x2-row"><button type="button" class="ghost x2-zoom" aria-pressed="false">🔍 Näher heran</button></div></div>`;
    },
    wire(tool, st, ctx) {
      const root = tRoot(tool), stage = root.querySelector(".x2-stage"), base = stage.querySelector(".base"), cone = stage.querySelector(".x2-cone"), zb = root.querySelector(".x2-zoom");
      const s = mem(ctx, "w:lamp", () => ({ m: "base", x: 0.5, y: 0.45, z: 1 }), (v) => v.m && v.z);
      let raf = 0;
      const put = () => {
        raf = 0; const W = stage.clientWidth, H = stage.clientHeight; if (!W) return;
        const R = W * (s.z > 1 ? 0.32 : 0.2), px = s.x * W, py = s.y * H, z = s.z;
        stage.querySelectorAll(".x2-ly").forEach((l) => { l.style.width = W * z + "px"; l.style.height = H * z + "px"; });
        const ox = -(z - 1) * pan(s.x) * W, oy = -(z - 1) * pan(s.y) * H;
        base.style.transform = `translate3d(${ox}px,${oy}px,0)`;
        cone.style.width = cone.style.height = 2 * R + "px"; cone.style.transform = `translate3d(${px - R}px,${py - R}px,0)`;
        cone.querySelectorAll(".x2-ly").forEach((l) => { l.style.transform = `translate3d(${R - px + ox}px,${R - py + oy}px,0)`; });
      };
      const soon = () => { if (!raf) raf = requestAnimationFrame(put); };
      const mode = () => {
        stage.dataset.m = s.m; root.querySelectorAll("button[data-m]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.m === s.m));
        zb.setAttribute("aria-pressed", s.z > 1); zb.textContent = s.z > 1 ? "🔍 Ganzes Bild" : "🔍 Näher heran";
        if (s.m === "base" && s.z === 1) stage.dataset.off = "1"; else delete stage.dataset.off; put();
      };
      root.querySelectorAll("button[data-m]").forEach((b) => b.onclick = () => { s.m = b.dataset.m; ctx.save(); ctx.tone(s.m === "base" ? 500 : 180, 0.09, "square", 0.04); if (s.m !== "base") ctx.tone(s.m === "uv" ? 120 : 90, 0.5, "sawtooth", 0.012, 0.06); mode(); });
      zb.onclick = () => { s.z = s.z > 1 ? 1 : 2.2; ctx.save(); ctx.sfx.key(); mode(); };
      let sv = 0;
      const mv = (p) => { s.x = p[0]; s.y = p[1]; soon(); clearTimeout(sv); sv = setTimeout(ctx.save, 500); };
      follow(stage, mv);
      stage.onkeydown = (e) => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k || stage.dataset.off) return; e.preventDefault(); mv([clamp(s.x + k[0] * 0.04, 0, 1), clamp(s.y + k[1] * 0.04, 0, 1)]); };
      if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (!stage.isConnected) return ro.disconnect(); soon(); }); ro.observe(stage); }
      mode();
    },
  };

  tools.sheet = { html: (tool) => `<div class="x2-paper x2-sheet" id="${uidOf(tool)}">${tool.data.html}</div>`, wire() { /* nur Text */ } };

  // ---------- Abspielgerät ----------
  function player(a, id) {
    a = a || {}; const lines = a.lines || [], mute = (l) => !l.who || l.who === "sfx";
    return `<div class="x2-dict" id="${E(id)}">
      <div class="x2-d-top"><span class="x2-led"></span><b>${E(a.label || "Aufnahme")}</b><span class="x2-d-time">0:00${a.dur ? " / " + mmss(a.dur) : ""}</span></div>
      <div class="x2-d-scr"><div class="x2-vu" aria-hidden="true">${range(28).map((k) => `<i style="--h:${25 + ((k * 47) % 71)}%;--d:${(k * 13) % 7}"></i>`).join("")}</div><p class="x2-sub">${E(a.note || "Bereit zur Wiedergabe")}</p></div>
      <div class="x2-d-bar" role="slider" tabindex="0" aria-label="Position der Aufnahme" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
      <div class="x2-d-btns"><button type="button" data-a="back" aria-label="10 Sekunden zurück">↺ 10</button><button type="button" class="x2-play" data-a="play" aria-label="Abspielen">▶</button><button type="button" data-a="tx" aria-expanded="false">Abschrift zeigen</button></div>
      <div class="x2-tx" hidden><p class="x2-tx-tip">Tippt auf eine Zeile, um dorthin zu spulen.</p>${lines.map((l, j) => { const h = [l.t, mute(l) ? "" : l.who].filter(Boolean).join(" · "); return `<button type="button" class="x2-tl${mute(l) ? " sfx" : ""}" data-j="${j}">${h ? `<span>${E(h)}</span>` : ""}${E(l.text)}</button>`; }).join("")}</div></div>`;
  }
  function wirePlayer(id, lade, ctx) {
    const root = document.getElementById(id); if (!root) return;
    const q = (s) => root.querySelector(s), btn = q(".x2-play"), sub = q(".x2-sub"), time = q(".x2-d-time"), bar = q(".x2-d-bar"), tx = q(".x2-tx"), tb = q('[data-a="tx"]');
    const ls = [...root.querySelectorAll(".x2-tl")], idle = sub.textContent;
    let au = null, cues = [], dur = 0, job = null, last = -1, dead = false, chosen = false;
    const on = () => !!au && !au.paused;
    const ui = () => {
      if (dead) return;
      const t = au ? au.currentTime : 0, d = dur || (au && isFinite(au.duration) && au.duration) || 0, p = d ? clamp(t / d, 0, 1) : 0;
      q(".x2-d-bar i").style.width = p * 100 + "%"; bar.setAttribute("aria-valuenow", Math.round(p * 100)); bar.setAttribute("aria-valuetext", mmss(t));
      time.textContent = mmss(t) + (d ? " / " + mmss(d) : "");
      let c = -1; if (t > 0 || on()) cues.forEach((x, j) => { if (t >= x - 0.05) c = j; });
      if (c !== last) {
        last = c; ls.forEach((l, j) => { l.classList.toggle("now", j === c); l.classList.toggle("dim", !chosen && c >= 0 && j > c); });
        sub.textContent = c >= 0 && ls[c] ? ls[c].lastChild.textContent : idle; sub.classList.toggle("on", c >= 0);
        if (c >= 0 && ls[c] && !tx.hidden) tx.scrollTo({ top: ls[c].offsetTop - tx.clientHeight / 2 + ls[c].offsetHeight / 2, behavior: calm() ? "auto" : "smooth" });
      }
      root.classList.toggle("run", on()); btn.textContent = on() ? "❚❚" : "▶"; btn.setAttribute("aria-label", on() ? "Anhalten" : "Abspielen");
    };
    const abschrift = (v) => { tx.hidden = !v; tb.setAttribute("aria-expanded", v); tb.textContent = v ? "Abschrift ausblenden" : "Abschrift zeigen"; };
    const pause = () => { if (au) au.pause(); };
    const load = () => job || (job = (async () => {
      let a = null; try { a = await lade(); } catch { /* unten behandelt */ }
      if (dead) return null;
      if (!a || !a.src) { job = null; return null; }
      cues = a.cues || []; dur = a.dur || 0; au = new Audio(); au.preload = "auto"; au.src = a.src;
      au.ontimeupdate = au.onplay = au.onpause = au.onloadedmetadata = ui;
      au.onended = () => { ctx.tone(420, 0.08, "square", 0.03); au.currentTime = 0; chosen = true; last = -2; ui(); };
      return au;
    })());
    const start = async (t) => {
      let a = au; if (!a) { sub.textContent = "Band wird eingelegt …"; a = await load(); last = -2; }
      if (dead) return;
      if (!a) { sub.textContent = "Die Aufnahme lässt sich nicht abspielen. Lest die Abschrift."; chosen = true; ls.forEach((l) => l.classList.remove("dim")); abschrift(true); return; }
      if (tx.hidden && !tb.dataset.off) { ls.forEach((l) => l.classList.add("dim")); abschrift(true); last = -2; }  // Zeilen erscheinen im Takt der Stimme
      ctx.exclusive(pause); if (typeof t === "number") a.currentTime = Math.max(0, t);
      try { await a.play(); } catch (e) { if (!e || e.name !== "AbortError") { last = -2; sub.textContent = "Bitte noch einmal auf Abspielen tippen."; return; } }
      ui();
    };
    btn.onclick = () => { ctx.tone(300, 0.04, "square", 0.04); on() ? pause() : start(); };
    q('[data-a="back"]').onclick = () => { ctx.sfx.key(); if (au) { au.currentTime = Math.max(0, au.currentTime - 10); ui(); } };
    tb.onclick = () => { ctx.sfx.key(); const v = tx.hidden; if (v) { delete tb.dataset.off; chosen = true; ls.forEach((l) => l.classList.remove("dim")); } else tb.dataset.off = "1"; abschrift(v); };
    ls.forEach((l, j) => l.onclick = async () => { if (!au) await load(); start(cues[j] || 0); });
    const seek = async (e) => { const r = bar.getBoundingClientRect(), p = clamp((e.clientX - r.left) / r.width, 0, 1); if (!au) await load(); if (au) { const d = dur || au.duration || 0; au.currentTime = p * d; ui(); } };
    let dr = false;
    bar.addEventListener("pointerdown", (e) => { dr = true; try { bar.setPointerCapture(e.pointerId); } catch { /* egal */ } seek(e); });
    bar.addEventListener("pointermove", (e) => { if (dr) seek(e); });
    ["pointerup", "pointercancel"].forEach((n) => bar.addEventListener(n, () => { dr = false; }));
    bar.onkeydown = async (e) => { const k = { ArrowLeft: -5, ArrowRight: 5 }[e.key]; if (!k) return; e.preventDefault(); if (!au) await load(); if (au) { au.currentTime = Math.max(0, au.currentTime + k); ui(); } };
    ctx.STOPS.push(() => { dead = true; if (au) { au.pause(); au.ontimeupdate = au.onplay = au.onpause = au.onloadedmetadata = au.onended = null; au.removeAttribute("src"); au.load(); au = null; } });
    ui();
    setTimeout(() => { if (!dead && root.isConnected) load(); }, 350);  // vorladen, damit iOS das Tippen als Startsignal akzeptiert
  }
  tools.audio = {  // data {from} aus einer gelösten Station oder {audio, intro} direkt
    html(tool, st, ctx) {
      const d = tool.data, p = d.from && ctx.S.solved && ctx.S.solved[d.from], a = d.audio || (p && p.audio);
      return `${d.intro ? `<div class="x2-intro">${d.intro}</div>` : ""}<div id="${uidOf(tool)}">${a && a.lines ? player(a, uidOf(tool) + "p", ctx) : `<p class="muted x2-wait">Aufnahme wird geladen …</p>`}</div>`;
    },
    async wire(tool, st, ctx) {
      const d = tool.data, root = tRoot(tool), id = uidOf(tool) + "p", get = async () => (d.audio && d.audio.src ? d.audio : d.from ? ((await ctx.full(d.from)) || {}).audio : null);
      if (!document.getElementById(id)) { let a = null; try { a = await get(); } catch { /* unten */ } if (!root.isConnected) return; if (!a) { root.innerHTML = `<p class="muted">Diese Aufnahme ist gerade nicht verfügbar.</p>`; return; } root.innerHTML = player(a, id, ctx); }
      wirePlayer(id, get, ctx);
    },
  };

  // =====================================================================
  //  SPIELE
  // =====================================================================

  // ---------- Farbmischer (subtraktiv: gewichtetes geometrisches Mittel je Farbkanal) ----------
  const PIG = [["Blau", "#1450b4", 1], ["Gelb", "#ffcb14", 1], ["Rot", "#dc2418", 1], ["Weiß", "#ffffff", 1], ["Schwarz", "#121214", 0.6]];
  const hex = (h) => { h = h.replace("#", ""); if (h.length === 3) h = [...h].map((c) => c + c).join(""); return [0, 2, 4].map((k) => parseInt(h.substr(k, 2), 16) / 255); };
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const LOG = PIG.map(([, h]) => hex(h).map((c) => Math.log(Math.max(c, 0.05))));
  const PART = 20;
  function mix(v) {  // Anteile -> sRGB 0..1
    let sum = 0; const w = v.map((x, k) => { const y = x * PIG[k][2]; sum += y; return y; });
    if (!sum) return null;
    return [0, 1, 2].map((c) => clamp(Math.exp(w.reduce((t, x, k) => t + x / sum * LOG[k][c], 0)), 0, 1));
  }
  function lab(rgb) {
    const [r, g, b] = rgb.map(lin);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  const raw = (v, T) => { const c = mix(v); if (!c) return 0; const L = lab(c); return Math.max(0, 100 - 190 * Math.hypot(L[0] - T[0], L[1] - T[1], L[2] - T[2])); };
  function climb(T, from) {  // bester erreichbarer Wert ab einer Mischung
    let v = [...from], s = raw(v, T);
    for (let n = 0; n < 200; n++) {
      let bs = s, bv = null;
      for (let i = 0; i < 5; i++) for (const d of [-3, -1, 1, 3]) {
        const a = [...v]; a[i] = clamp(a[i] + d, 0, PART); let q = raw(a, T); if (q > bs + 1e-6) { bs = q; bv = a; }
        for (let j = i + 1; j < 5; j++) for (const e of [-1, 1]) { const b = [...a]; b[j] = clamp(b[j] + e, 0, PART); q = raw(b, T); if (q > bs + 1e-6) { bs = q; bv = b; } }
      }
      if (!bv) break; v = bv; s = bs;
    }
    return [s, v];
  }
  function target(h) {
    const T = lab(hex(h)); let best = [0, null];
    for (const f of [[8, 4, 4, 8, 2], [12, 0, 1, 2, 4], [1, 14, 4, 4, 1], [2, 2, 2, 16, 2], [0, 6, 12, 2, 0], [6, 12, 0, 6, 0]]) { const r = climb(T, f); if (r[0] > best[0]) best = r; }
    return { T, cap: best[0], best: best[1] };
  }
  const score = (v, t) => Math.min(100, raw(v, t.T) * (t.cap < 98 ? 98 / t.cap : 1));  // auch Randfarben sind so sicher erreichbar
  function advise(v, t) {
    const s0 = raw(v, t.T); let b = [s0 + 0.15, null];
    for (let i = 0; i < 5; i++) for (const d of [-1, 1, -2, 2, -3, 3]) { const a = [...v]; a[i] = v[i] + d; if (a[i] < 0 || a[i] > PART) continue; const q = raw(a, t.T) - Math.abs(d) * 0.05; if (q > b[0]) b = [q, `etwas ${d > 0 ? "mehr" : "weniger"} ${PIG[i][0]}`]; }
    if (b[1]) return b[1];
    const [, w] = climb(t.T, v), df = w.map((x, i) => x - v[i]);  // zwei Regler zugleich nötig
    return df.map((d, i) => [Math.abs(d), d, i]).filter((x) => x[0]).sort((a, c) => c[0] - a[0]).slice(0, 2).map(([, d, i]) => `etwas ${d > 0 ? "mehr" : "weniger"} ${PIG[i][0]}`).join(" und ") || "es noch einmal ganz frisch";
  }
  games.mixer = (box, win, say, data, ctx) => {
    const R = data.rounds, KEY = "g:mixer", s = mem(ctx, KEY, () => ({ r: 0, v: [0, 0, 0, 0, 0] }), (x) => x.v.length === 5 && x.r < R.length);
    const round = () => {
      const q = R[s.r], t = target(q.hex);
      box.innerHTML = `<p class="x2-how">Mischt die Farbe links aus den fünf Tuben nach. Es zählt nur das Verhältnis. Ab <b>93 %</b> gilt der Farbton als getroffen.</p>
        <div class="x2-dots" role="img" aria-label="Runde ${s.r + 1} von ${R.length}">${R.map((_, k) => `<i class="${k < s.r ? "ok" : k === s.r ? "on" : ""}"></i>`).join("")}</div>
        <div class="x2-mixv"><div class="x2-chipc" style="background:${E(q.hex)}"><span>Gesucht<b>${E(q.name)}</b></span></div><div class="x2-blob"><span>Eure Mischung</span></div></div>
        <div class="x2-meter" role="img"><i></i><u></u><b></b></div><p class="x2-say" role="status"></p>
        <div class="x2-tubes">${PIG.map(([n, h], k) => `<div class="x2-tube" style="--c:${h}"><b>${n}</b><button type="button" class="ghost" data-i="${k}" data-d="-1" aria-label="Weniger ${n}">−</button><input type="range" class="x2-range" min="0" max="${PART}" step="1" data-i="${k}" aria-label="${n}"><button type="button" class="ghost" data-i="${k}" data-d="1" aria-label="Mehr ${n}">+</button></div>`).join("")}</div>
        <div class="x2-row"><button type="button" class="ghost x2-wash">Palette abwaschen</button></div>
        <button type="button" class="btn big x2-ok" disabled>Farbe übernehmen</button>`;
      const blob = box.querySelector(".x2-blob"), m = box.querySelector(".x2-meter"), sy = box.querySelector(".x2-say"), ok = box.querySelector(".x2-ok"); let was = false;
      const draw = () => {
        const c = mix(s.v), p = Math.floor(score(s.v, t));
        box.querySelectorAll("input").forEach((i) => { i.value = s.v[i.dataset.i]; i.style.setProperty("--p", i.value / PART); });
        blob.classList.toggle("none", !c); blob.style.setProperty("--mix", c ? `rgb(${c.map((x) => Math.round(x * 255)).join(",")})` : "transparent");
        blob.classList.toggle("light", !!c && lab(c)[0] > 0.68);
        m.querySelector("i").style.width = p + "%"; m.querySelector("b").textContent = p + " %"; m.setAttribute("aria-label", `Übereinstimmung ${p} Prozent`);
        const hit = p >= 93; m.classList.toggle("ok", hit); ok.disabled = !hit;
        if (hit && !was) ctx.tone(880, 0.25, "sine", 0.06); was = hit;
        if (!c) line(sy, "Drückt etwas Farbe aus den Tuben.");
        else if (hit) line(sy, "Getroffen! Diesen Ton erkennt niemand als Nachmischung.", "good");
        else if (p >= 80) line(sy, `Ganz nah dran. Probiert ${advise(s.v, t)}.`, "act");
        else { const d = lab(c)[0] - t.T[0]; line(sy, d > 0.09 ? "Noch zu hell." : d < -0.09 ? "Noch zu dunkel. Weiß oder Gelb hellt auf." : "Die Helligkeit passt schon, der Farbton noch nicht."); }
      };
      const set = (i, x) => { x = clamp(x, 0, PART); if (x === s.v[i]) return; s.v[i] = x; ctx.tone(260 + x * 14, 0.04, "sine", 0.03); ctx.save(); draw(); };
      box.querySelectorAll("input").forEach((i) => i.oninput = () => set(+i.dataset.i, +i.value));
      box.querySelectorAll("[data-d]").forEach((b) => hold(b, () => set(+b.dataset.i, s.v[b.dataset.i] + +b.dataset.d)));
      box.querySelector(".x2-wash").onclick = () => { s.v.fill(0); ctx.save(); ctx.sfx.key(); draw(); };
      ok.onclick = () => {
        if (Math.floor(score(s.v, t)) < 93) return;
        if (s.r + 1 >= R.length) { box.querySelectorAll("button,input").forEach((b) => { b.disabled = true; }); ok.remove(); box.querySelector(".x2-row").remove(); box.querySelectorAll(".x2-dots i").forEach((i) => { i.className = "ok"; }); forget(ctx, KEY); return win("Saubere Arbeit."); }
        ctx.sfx.ok(); s.r++; s.v.fill(0); ctx.save(); round();
        box.scrollIntoView({ block: "nearest" });
      };
      draw();
    };
    round();
  };

  // ---------- Taschenlampe ----------
  games.torch = (box, win, say, data, ctx) => {
    const { w, h, items } = data, KEY = "g:torch", s = mem(ctx, KEY, () => ({ f: [], z: 1 }), (x) => x.f.every((k) => items[k]));
    box.innerHTML = `<p class="x2-how">Der Strom ist aus. Fahrt mit dem Finger durch den Raum und <b>tippt auf die gesuchten Dinge</b>, sobald ihr sie im Licht seht.</p>
      <div class="x2-stage x2-dark" tabindex="0" role="application" aria-label="Dunkler Raum. Pfeiltasten bewegen die Lampe, Eingabetaste wählt aus" style="aspect-ratio:${w}/${h}"><div class="x2-ly scene">${svgIn(data.svg)}</div><div class="x2-night"></div><div class="x2-ly marks"></div></div>
      <div class="x2-row"><button type="button" class="ghost x2-zoom">🔍 Näher heran</button></div>
      <ul class="x2-find"></ul><p class="g-stat"></p>`;
    const stage = box.querySelector(".x2-stage"), sc = stage.querySelector(".scene"), nt = stage.querySelector(".x2-night"), mk = stage.querySelector(".marks"), zb = box.querySelector(".x2-zoom");
    let x = 0.5, y = 0.5, lit = null, raf = 0, idle = Date.now(), done = false, miss = 0;
    const Rad = () => Math.max(58, stage.clientWidth * 0.13);
    const put = () => {
      raf = 0; const W = stage.clientWidth, H = stage.clientHeight; if (!W) return; const z = s.z, D = 2.2 * (W + H), R = Rad();
      [sc, mk].forEach((l) => { l.style.width = W * z + "px"; l.style.height = H * z + "px"; l.style.transform = `translate3d(${-(z - 1) * pan(x) * W}px,${-(z - 1) * pan(y) * H}px,0)`; });
      nt.style.width = nt.style.height = D + "px"; nt.style.setProperty("--R", R + "px"); nt.style.transform = `translate3d(${x * W - D / 2}px,${y * H - D / 2}px,0)`;
    };
    const list = () => {
      box.querySelector(".x2-find").innerHTML = items.map((i, k) => `<li class="${s.f.includes(k) ? "ok" : ""}">${E(i.name)}</li>`).join("");
      mk.innerHTML = s.f.map((k) => { const i = items[k], r = Math.max(i.r, w * 0.03); return `<i style="left:${(i.x - r) / w * 100}%;top:${(i.y - r) / h * 100}%;width:${2 * r / w * 100}%;height:${2 * r / h * 100}%"></i>`; }).join("");
      box.querySelector(".g-stat").textContent = `Gefunden: ${s.f.length} von ${items.length}`; zb.textContent = s.z > 1 ? "🔍 Ganzer Raum" : "🔍 Näher heran";
    };
    const mv = (p, how) => { if (how === "down") lit = [x, y]; x = p[0]; y = p[1]; if (!raf) raf = requestAnimationFrame(put); };
    const tap = (p) => {
      if (done) return; const W = stage.clientWidth, H = stage.clientHeight, k0 = w / (W * s.z), px = (p[0] + (s.z - 1) * pan(p[0])) / s.z * w, py = (p[1] + (s.z - 1) * pan(p[1])) / s.z * h;
      if (lit && Math.hypot((lit[0] - p[0]) * W, (lit[1] - p[1]) * H) > Rad()) return;  // hier war es eben noch dunkel: erst nur hinleuchten
      let hit = -1, best = 1e9;
      items.forEach((i, k) => { if (s.f.includes(k)) return; const d = Math.hypot(i.x - px, i.y - py), r = Math.max(i.r, 24 * k0); if (d <= r && d / r < best) { best = d / r; hit = k; } });
      if (hit < 0) { ctx.tone(150, 0.07, "sine", 0.08); if (++miss % 4 === 0) say("Hier ist nichts Gesuchtes. Schaut auf die Liste unter dem Bild."); return; }
      s.f.push(hit); idle = Date.now(); miss = 0; ctx.save(); ctx.tone(1175, 0.16, "sine", 0.06); ctx.tone(1568, 0.24, "sine", 0.05, 0.09); list(); say(`${items[hit].name}: gefunden!`);
      if (s.f.length === items.length) { done = true; stage.dataset.off = "1"; stage.classList.add("lit"); s.z = 1; put(); zb.closest(".x2-row").remove(); forget(ctx, KEY); say(""); win(`Alle ${items.length} Dinge gefunden.`); }
    };
    follow(stage, mv, tap);
    stage.onkeydown = (e) => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k && !done) { e.preventDefault(); mv([clamp(x + k[0] * 0.04, 0, 1), clamp(y + k[1] * 0.05, 0, 1)]); } else if (e.key === "Enter") { lit = null; tap([x, y]); } };
    zb.onclick = () => { s.z = s.z > 1 ? 1 : 1.9; ctx.save(); ctx.sfx.key(); list(); put(); };
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (!stage.isConnected) return ro.disconnect(); put(); }); ro.observe(stage); }
    const iv = setInterval(() => {  // nach längerer Pause ein kleiner Schubs
      if (!stage.isConnected || done) return clearInterval(iv);
      if (Date.now() - idle < 40000) return; idle = Date.now();
      const i = items.find((_, k) => !s.f.includes(k)); if (!i) return;
      const v = i.y < h / 3 ? "oben" : i.y > h * 2 / 3 ? "unten" : "auf halber Höhe", u = i.x < w / 3 ? "links" : i.x > w * 2 / 3 ? "rechts" : "in der Mitte";
      say(`Kleiner Tipp: „${i.name}“ ist ${v} ${u}.`);
    }, 4000);
    list(); put(); ctx.tone(700, 0.04, "square", 0.05);
  };

  // ---------- Verdrehte Kacheln ----------
  games.tiles = (box, win, say, data, ctx) => {
    const N = 4, KEY = "g:tiles", q = Math.min(data.w, data.h), ox = data.x != null ? data.x : (data.w - q) / 2, oy = data.y != null ? data.y : (data.h - q) / 2;
    const uri = svgUri(data.svg, `${ox} ${oy} ${q} ${q}`);
    const s = mem(ctx, KEY, () => ({ r: range(N * N).map(() => 1 + Math.floor(Math.random() * 3)), m: 0 }), (x) => x.r.length === N * N);
    const same = range(N * N).map(() => [true, false, false, false]);  // Drehungen, die man dem Motiv nicht ansieht
    let done = false;
    box.innerHTML = `<p class="x2-how">Jede Kachel ist verdreht. <b>Tippen dreht eine Kachel</b> um eine Vierteldrehung nach rechts.</p>
      <div class="x2-gframe"><div class="x2-tiles">${range(N * N).map((k) => `<button type="button" data-k="${k}" aria-label="Kachel ${k + 1}"><i></i></button>`).join("")}</div></div>
      <p class="g-stat"></p><details class="peek"><summary>Vorlage ansehen</summary><img class="peek-img" alt="Vorlage" src="${uri}"></details>`;
    const g = box.querySelector(".x2-tiles"), st = box.querySelector(".g-stat");
    const els = [...g.children]; els.forEach((b, k) => { const i = b.firstChild; i.style.backgroundImage = `url("${uri}")`; i.style.backgroundPosition = `${(k % N) / (N - 1) * 100}% ${Math.floor(k / N) / (N - 1) * 100}%`; });
    const wrong = () => s.r.map((r, k) => (same[k][r % 4] ? -1 : k)).filter((k) => k >= 0);
    const draw = () => { els.forEach((b, k) => { b.firstChild.style.transform = `rotate(${s.r[k] * 90}deg)`; }); const n = wrong().length; st.textContent = `Drehungen: ${s.m}${n && n <= 4 ? ` · noch ${n} ${n === 1 ? "Kachel falsch" : "Kacheln falsch"}` : ""}`; };
    const test = () => { if (done || wrong().length) return; done = true; s.r = s.r.map((r) => Math.ceil(r / 4) * 4); draw(); g.classList.add("done"); els.forEach((b) => { b.disabled = true; }); forget(ctx, KEY); setTimeout(() => win(`Geschafft nach ${s.m} Drehungen.`), calm() ? 0 : 450); };
    els.forEach((b, k) => b.onclick = () => { if (done) return; s.r[k]++; s.m++; ctx.tone(420, 0.05, "triangle", 0.09); ctx.save(); draw(); test(); if (!done && s.m === 60) say("Tipp: Unter dem Rahmen könnt ihr die Vorlage ansehen."); });
    draw(); ctx.save();
    // Einfarbige oder drehsymmetrische Kacheln erkennen, damit niemand an Unsichtbarem scheitert
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement("canvas"), Z = 24, W = N * Z; c.width = c.height = W; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, W, W);
        const d = x.getImageData(0, 0, W, W).data, px = (t, a, b, ch) => d[(((Math.floor(t / N) * Z + b) * W) + (t % N) * Z + a) * 4 + ch];
        for (let t = 0; t < N * N; t++) for (let r = 1; r < 4; r++) {
          let sum = 0, big = 0;
          for (let b = 0; b < Z; b++) for (let a = 0; a < Z; a++) { let u = a, v = b; for (let n = 0; n < r; n++) [u, v] = [v, Z - 1 - u]; const e = Math.abs(px(t, a, b, 0) - px(t, u, v, 0)) + Math.abs(px(t, a, b, 1) - px(t, u, v, 1)) + Math.abs(px(t, a, b, 2) - px(t, u, v, 2)); sum += e; if (e > 60) big++; }
          same[t][r] = sum / (Z * Z) < 7 && big / (Z * Z) < 0.012;
        }
        if (done) return; draw(); if (s.m > 0) test();  // nie von selbst schon gelöst starten
      } catch { /* dann gilt nur die genaue Lage */ }
    };
    im.src = uri;
  };

  // ---------- Glockenspiel ----------
  games.bells = (box, win, say, data, ctx) => {
    const need = data.need || 6, first = Math.min(2, need), KEY = "g:bells", F = [392, 494, 587, 784], HUE = ["#c98f35", "#d1453c", "#4a7bd0", "#4fae6a"];
    const s = mem(ctx, KEY, () => { const q = range(need).map(() => Math.floor(Math.random() * 4)); for (let k = 2; k < need; k++) if (q[k] === q[k - 1] && q[k] === q[k - 2]) q[k] = (q[k] + 1) % 4; return { q, n: first }; }, (x) => x.q.length === need && x.n <= need);
    let at = 0, busy = true, run = 0, fails = 0;
    const bell = (k) => `<button type="button" class="x2-bell x2-b${k}" data-k="${k}" style="--c:${HUE[k]}" aria-label="Glocke ${k + 1}"><svg viewBox="0 0 80 96"><path d="M40 0v14" stroke="currentColor" stroke-width="5"/><g class="sw"><circle cx="40" cy="80" r="8" class="cl"/><path class="bd" d="M40 12c-15 0-21 11-22 27-1 17-5 25-11 33h66c-6-8-10-16-11-33-1-16-7-27-22-27z"/><path class="hi" d="M29 24c-4 6-5 15-6 25"/><rect class="rm" x="5" y="70" width="70" height="7" rx="3.5"/></g></svg><b>${k + 1}</b></button>`;
    box.innerHTML = `<p class="x2-how"><b>Merkt euch die Folge</b> und spielt sie nach. Nach jeder Runde kommt ein Schlag dazu. Es geht auch ohne Ton: Die Glocken leuchten und tragen Nummern.</p>
      <div class="x2-dots">${range(need - first + 1).map(() => "<i></i>").join("")}</div>
      <div class="x2-beam"><div class="x2-bells">${range(4).map(bell).join("")}</div></div>
      <div class="x2-beat" aria-hidden="true"></div><p class="x2-say" role="status"></p><button type="button" class="btn big x2-start">▶ Folge anhören</button>`;
    const el = [...box.querySelectorAll(".x2-bell")], sy = box.querySelector(".x2-say"), go = box.querySelector(".x2-start"), beat = box.querySelector(".x2-beat");
    const dots = () => box.querySelectorAll(".x2-dots i").forEach((d, k) => { const r = s.n - first; d.className = k < r ? "ok" : k === r ? "on" : ""; });
    const beats = (n) => { beat.innerHTML = range(s.n).map((k) => `<i class="${k < n ? "on" : ""}"></i>`).join(""); };
    const ring = (k, ms = 420) => { const f = F[k]; ctx.tone(f, 1.3, "sine", 0.09); ctx.tone(f * 2.01, 0.9, "sine", 0.035); ctx.tone(f * 2.76, 0.5, "sine", 0.02); ctx.tone(f * 5.4, 0.12, "sine", 0.012); const b = el[k]; b.classList.remove("ring"); void b.offsetWidth; b.classList.add("ring"); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove("ring"), ms); };
    const play = async () => {
      const id = ++run; busy = true; at = 0; go.disabled = true; box.classList.add("x2-listen"); line(sy, "Zuhören und zusehen …"); beats(0); await ctx.sleep(450);
      const gap = fails > 1 ? 900 : 720;
      for (let k = 0; k < s.n; k++) { if (id !== run || !el[0].isConnected) return; ring(s.q[k], gap * 0.7); beats(k + 1); await ctx.sleep(gap); }
      if (id !== run) return; busy = false; box.classList.remove("x2-listen"); beats(0); go.disabled = false; go.textContent = "↻ Noch einmal anhören"; line(sy, `Jetzt ihr: ${s.n} Schläge`, "act");
    };
    el.forEach((b, k) => b.onclick = async () => {
      if (busy) { if (!go.disabled) line(sy, "Hört euch zuerst die Folge an.", "act"); return; }
      ring(k);
      if (k !== s.q[at]) { busy = true; fails++; go.disabled = true; setTimeout(ctx.sfx.wrong, 180); b.classList.add("bad"); line(sy, "Das war die falsche Glocke. Macht nichts, die Folge kommt noch einmal."); await ctx.sleep(1500); b.classList.remove("bad"); return play(); }
      at++; beats(at); if (at < s.n) return;
      busy = true; fails = 0; go.disabled = true;
      if (s.n >= need) { run++; box.querySelectorAll(".x2-dots i").forEach((d) => { d.className = "ok"; }); go.remove(); line(sy, "Die ganze Folge stimmt.", "good"); forget(ctx, KEY); await ctx.sleep(600); return win(`Alle ${need} Schläge sitzen.`); }
      s.n++; ctx.save(); dots(); line(sy, "Richtig! Ein Schlag kommt dazu.", "good"); await ctx.sleep(1100); play();
    });
    go.onclick = play; dots(); beats(0); ctx.save(); line(sy, "Bereit? Dann hört die erste Folge an.");
  };

  // ---------- Sicherungskasten ----------
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];  // N O S W, Bitmaske 1 2 4 8
  const rot = (m, r) => { for (let k = 0; k < ((r % 4) + 4) % 4; k++) m = ((m << 1) | (m >> 3)) & 15; return m; };
  function fuseFlow(n, m, a) {
    const on = Array(n * n).fill(false); if (!(m[a * n] & 8)) return on;
    const todo = [a * n]; on[a * n] = true;
    while (todo.length) { const k = todo.pop(), x = k % n, y = Math.floor(k / n); for (let d = 0; d < 4; d++) { if (!(m[k] & (1 << d))) continue; const X = x + DX[d], Y = y + DY[d], j = Y * n + X; if (X < 0 || Y < 0 || X >= n || Y >= n || on[j] || !(m[j] & (1 << ((d + 2) % 4)))) continue; on[j] = true; todo.push(j); } }
    return on;
  }
  const fuseWin = (n, m, a, b) => { const k = b * n + n - 1; return !!(m[k] & 2) && fuseFlow(n, m, a)[k]; };
  function fuseMake(n) {  // Baum durch alle Felder: in der Grundstellung ist alles verbunden, also immer lösbar
    const m = Array(n * n).fill(0), a = Math.floor(Math.random() * n), b = Math.floor(Math.random() * n), seen = new Set([a * n]), stack = [a * n];
    while (stack.length) {
      const k = stack[stack.length - 1], x = k % n, y = Math.floor(k / n), o = [0, 1, 2, 3].filter((d) => { const X = x + DX[d], Y = y + DY[d]; return X >= 0 && Y >= 0 && X < n && Y < n && !seen.has(Y * n + X); });
      if (!o.length) { stack.pop(); continue; }
      const d = o[Math.floor(Math.random() * o.length)], j = (y + DY[d]) * n + x + DX[d]; m[k] |= 1 << d; m[j] |= 1 << ((d + 2) % 4); seen.add(j); stack.push(j);
    }
    m[a * n] |= 8; m[b * n + n - 1] |= 2;
    let r, c = 0; do r = m.map(() => Math.floor(Math.random() * 4)); while (++c < 200 && fuseWin(n, m.map((v, k) => rot(v, r[k])), a, b));
    return c >= 200 ? fuseMake(n) : { n, a, b, m, r, c: 0 };
  }
  games.fuse = (box, win, say, data, ctx) => {
    const n = data.n || 5, KEY = "g:fuse", s = mem(ctx, KEY, () => fuseMake(n), (x) => x.n === n && x.m.length === n * n && x.r.length === n * n); ctx.save();
    const wire = (m) => { const seg = ["M50 50V-1", "M50 50H101", "M50 50V101", "M50 50H-1"].filter((_, d) => m & (1 << d)).join(""); return `<path class="w0" d="${seg}"/><path class="w1" d="${seg}"/><path class="w2" d="${seg}"/><circle cx="50" cy="50" r="${[1, 2, 4, 8].includes(m) ? 15 : 9}" class="nd"/>`; };
    box.innerHTML = `<p class="x2-how">Dreht die Leitungen, bis der Strom vom <b>Blitz links</b> zur <b>Lampe rechts</b> fließt. Tippen dreht ein Feld. Nicht jede Leitung wird gebraucht.</p>
      <div class="x2-fuse"><div class="x2-fcol">${range(n).map((y) => `<span class="${y === s.a ? "src" : ""}">${y === s.a ? "⚡" : ""}</span>`).join("")}</div>
      <div class="x2-fgrid" style="--n:${n}">${s.m.map((m, k) => `<button type="button" data-k="${k}" aria-label="Leitung Reihe ${Math.floor(k / n) + 1}, Spalte ${k % n + 1}"><svg viewBox="0 0 100 100">${wire(m)}</svg></button>`).join("")}</div>
      <div class="x2-fcol">${range(n).map((y) => `<span class="${y === s.b ? "bulb" : ""}">${y === s.b ? `<svg viewBox="0 0 40 52"><path d="M20 3c-9 0-15 7-15 15 0 7 5 10 7 16h16c2-6 7-9 7-16 0-8-6-15-15-15z"/><rect x="12" y="37" width="16" height="11" rx="3"/></svg>` : ""}</span>`).join("")}</div></div><p class="g-stat"></p>`;
    const b = [...box.querySelectorAll("[data-k]")], bulb = box.querySelector(".bulb"); let done = false, lit = -1;
    const draw = () => {
      const m = s.m.map((v, k) => rot(v, s.r[k])), f = fuseFlow(n, m, s.a), c = f.filter(Boolean).length;
      b.forEach((x, k) => { x.classList.toggle("on", f[k]); x.firstElementChild.style.transform = `rotate(${s.r[k] * 90}deg)`; });
      box.querySelector(".g-stat").textContent = `Drehungen: ${s.c} · Felder unter Strom: ${c}`;
      if (lit >= 0 && c > lit) ctx.tone(110, 0.18, "sawtooth", 0.03); lit = c;
      if (!done && fuseWin(n, m, s.a, s.b)) { done = true; bulb.classList.add("on"); box.querySelector(".x2-fuse").classList.add("won"); b.forEach((x) => { x.disabled = true; }); forget(ctx, KEY); ctx.tone(100, 0.7, "sawtooth", 0.03); setTimeout(() => win(`Geschafft nach ${s.c} Drehungen.`), calm() ? 0 : 500); }
    };
    b.forEach((x, k) => x.onclick = () => { if (done) return; s.r[k]++; s.c++; ctx.sfx.key(); draw(); if (!done) ctx.save(); if (s.c === 50) say("Tipp: Fangt bei der Lampe an und arbeitet euch rückwärts zum Blitz."); });
    draw();
  };

  // ---------- Bilderlogik ----------
  const clue = (a) => { const o = []; let c = 0; a.forEach((x) => { if (x) c++; else if (c) { o.push(c); c = 0; } }); if (c) o.push(c); return o.length ? o : [0]; };
  games.nono = (box, win, say, data, ctx) => {
    const sol = data.rows.map((r) => [...r].map(Number)), H = sol.length, W = sol[0].length, KEY = "g:nono", id = H + "x" + W;
    const rc = sol.map(clue), cc = range(W).map((x) => clue(sol.map((r) => r[x])));
    const s = mem(ctx, KEY, () => ({ id, v: Array(H * W).fill(0), big: false }), (x) => x.id === id && x.v.length === H * W);
    const mw = Math.max(...rc.map((c) => c.length)), mh = Math.max(...cc.map((c) => c.length)); let done = false, mode = 0;
    box.innerHTML = `<details class="x2-help"${s.v.some(Boolean) ? "" : " open"}><summary>So geht dieses Rätsel</summary><p>Die Zahlen verraten, wie viele Kästchen <b>am Stück</b> gefüllt sind. Zwischen zwei Gruppen ist immer mindestens eine Lücke.</p>
        <div class="x2-exa"><span>3 1</span>${[1, 1, 1, 0, 1].map((x) => `<i class="${x ? "f" : "x"}"></i>`).join("")}</div><p>Hier: erst drei gefüllte Kästchen, dann eine Lücke, dann eines. Beginnt mit den größten Zahlen. Am Ende entsteht ein Bild.</p></details>
      <div class="x2-seg" role="group" aria-label="Stift"><button type="button" data-md="0">■ Füllen</button><button type="button" data-md="1">✕ Bleibt leer</button></div>
      <div class="x2-nwrap"><div class="x2-nono" style="--w:${W};--h:${H};--mw:${mw};--mh:${mh}"><span class="corner"></span>${cc.map((c, x) => `<span class="cc" data-c="${x}">${c.map((n) => `<b>${n}</b>`).join("")}</span>`).join("")}
        ${sol.map((_, y) => `<span class="rc" data-r="${y}">${rc[y].map((n) => `<b>${n}</b>`).join("")}</span>${range(W).map((x) => `<button type="button" class="${x && x % 5 === 0 ? "vl" : ""}${y && y % 5 === 0 ? " hl" : ""}" data-k="${y * W + x}"></button>`).join("")}`).join("")}</div></div>
      <p class="x2-say" role="status">Tippen füllt ein Kästchen, nochmal tippen setzt ein Kreuz.</p>
      <div class="x2-row"><button type="button" class="ghost x2-big"></button><button type="button" class="ghost x2-chk">Fehler suchen</button><button type="button" class="ghost x2-clr">Leeren</button></div>`;
    const cells = [...box.querySelectorAll("[data-k]")], sy = box.querySelector(".x2-say"), g = box.querySelector(".x2-nono"), wr = box.querySelector(".x2-nwrap"), bigB = box.querySelector(".x2-big");
    const eq = (a, c) => a.length === c.length && a.every((x, k) => x === c[k]);
    const size = () => { const fit = Math.floor((wr.clientWidth - 6 - mw * 13 - 8) / W); g.style.setProperty("--c", (s.big ? 44 : clamp(fit, 16, 44)) + "px"); bigB.hidden = fit >= 40; bigB.textContent = s.big ? "Ganz zeigen" : "🔍 Größer"; };
    const paint = (k) => { const c = cells[k], v = s.v[k]; c.classList.toggle("f", v === 1); c.classList.toggle("x", v === 2); c.classList.remove("err"); c.setAttribute("aria-label", `Reihe ${Math.floor(k / W) + 1}, Spalte ${k % W + 1}: ${["leer", "gefüllt", "Kreuz"][v]}`); };
    const lines = () => {
      let ok = true;
      rc.forEach((c, y) => { const e = eq(clue(s.v.slice(y * W, y * W + W).map((v) => v === 1)), c); ok = ok && e; box.querySelector(`[data-r="${y}"]`).classList.toggle("ok", e); });
      cc.forEach((c, x) => { const e = eq(clue(range(H).map((y) => s.v[y * W + x] === 1)), c); ok = ok && e; box.querySelector(`[data-c="${x}"]`).classList.toggle("ok", e); });
      return ok;
    };
    const set = (k, v) => {
      if (done) return; s.v[k] = v; paint(k); v === 1 ? ctx.tone(330, 0.05, "triangle", 0.09) : ctx.sfx.key();
      box.querySelectorAll(".cur").forEach((e) => e.classList.remove("cur")); box.querySelector(`[data-r="${Math.floor(k / W)}"]`).classList.add("cur"); box.querySelector(`[data-c="${k % W}"]`).classList.add("cur");
      if (!lines()) return ctx.save();
      done = true; s.big = false; size(); g.classList.add("done"); cells.forEach((c) => { c.disabled = true; }); line(sy, ""); box.querySelectorAll(".x2-row,.x2-seg,.x2-help").forEach((e) => e.remove()); forget(ctx, KEY); setTimeout(() => win(`Bild vollständig${data.name ? ": " + E(data.name) : ""}.`), calm() ? 0 : 700);
    };
    let lp = null, longed = false;
    cells.forEach((c, k) => {
      const next = () => (mode ? (s.v[k] === 2 ? 0 : 2) : (s.v[k] + 1) % 3);
      c.addEventListener("pointerdown", (e) => { if (e.button) return; longed = false; clearTimeout(lp); lp = setTimeout(() => { longed = true; set(k, s.v[k] === 2 ? 0 : 2); }, 430); });
      ["pointerup", "pointerleave", "pointercancel"].forEach((n) => c.addEventListener(n, () => clearTimeout(lp)));
      c.addEventListener("contextmenu", (e) => e.preventDefault());
      c.addEventListener("click", () => { if (longed) { longed = false; return; } set(k, next()); });
      c.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -W, ArrowDown: W }[e.key]; if (d && cells[k + d]) { e.preventDefault(); cells[k + d].focus(); } });
      paint(k);
    });
    const md = () => box.querySelectorAll("[data-md]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.md === mode));
    box.querySelectorAll("[data-md]").forEach((b) => b.onclick = () => { mode = +b.dataset.md; ctx.sfx.key(); md(); });
    bigB.onclick = () => { s.big = !s.big; ctx.save(); size(); };
    box.querySelector(".x2-chk").onclick = () => { const bad = s.v.map((v, k) => ((v === 1 && !sol[Math.floor(k / W)][k % W]) || (v === 2 && sol[Math.floor(k / W)][k % W]) ? k : -1)).filter((k) => k >= 0); bad.forEach((k) => cells[k].classList.add("err")); bad.length ? ctx.sfx.wrong() : ctx.sfx.ok(); line(sy, bad.length ? `${bad.length} Kästchen ${bad.length === 1 ? "stimmt" : "stimmen"} nicht, rot markiert.` : "Bisher ist alles richtig.", bad.length ? "act" : "good"); };
    const cb = box.querySelector(".x2-clr"); let arm = 0;
    cb.onclick = () => { if (!arm) { arm = 1; cb.textContent = "Wirklich leeren?"; setTimeout(() => { arm = 0; cb.textContent = "Leeren"; }, 2500); return; } s.v.fill(0); cells.forEach((_, k) => paint(k)); lines(); ctx.save(); arm = 0; cb.textContent = "Leeren"; };
    if (window.ResizeObserver) { let lw = 0; const ro = new ResizeObserver(() => { if (!wr.isConnected) return ro.disconnect(); if (wr.clientWidth !== lw) { lw = wr.clientWidth; size(); } }); ro.observe(wr); }
    md(); lines(); size();
  };

  // =====================================================================
  //  BRIEF IM FINALE
  // =====================================================================
  function finale(p, stats, ctx) {
    if (!p || !p.letter) return "";
    const L = p.letter, open = !!(ctx.S.x2 && ctx.S.x2.letter);
    return `<section class="x2-letter${open ? " crack rise open now" : ""}" id="x2letter">
      <button type="button" class="x2-env" aria-expanded="${open}" aria-controls="x2sheet"><span class="bk"></span><span class="lt"></span><span class="fr"></span><span class="fl"></span><span class="wax" aria-hidden="true"></span><span class="x2-env-t">Brief öffnen</span></button>
      <div class="x2-fold" id="x2sheet"${open ? "" : " inert"}><div class="in"><article class="x2-lpaper"><h2 tabindex="-1">${E(L.title || "")}</h2><div class="x2-hand">${L.html || ""}</div></article>
      ${L.audio ? `<div class="x2-speech"><h3>Die Rede anhören</h3>${player(L.audio, "x2speech", ctx)}</div>` : ""}
      ${p.closing ? `<div class="x2-closing">${p.closing}</div>` : ""}</div></div></section>`;
  }
  function wireFinale(p, ctx) {
    const r = document.getElementById("x2letter"); if (!r) return;
    const b = r.querySelector(".x2-env"), f = r.querySelector(".x2-fold");
    if (p.letter.audio) {
      const id = Object.keys(ctx.S.solved || {}).find((k) => ctx.S.solved[k] === p) || Object.keys(ctx.S.solved || {}).find((k) => ctx.S.solved[k].final);
      wirePlayer("x2speech", async () => { const a = p.letter.audio; if (a.src) return a; const q = id && (await ctx.full(id)); return q && q.letter && q.letter.audio; }, ctx);
    }
    b.onclick = async () => {
      if (r.classList.contains("crack")) return;
      const q = calm(); mem(ctx, "letter", () => true); ctx.save(); b.setAttribute("aria-expanded", "true");
      ctx.tone(180, 0.1, "square", 0.05); range(7).forEach((k) => ctx.tone(3000 + Math.random() * 2500, 0.05, "sawtooth", 0.006, 0.15 + k * 0.07));
      r.classList.add("crack"); if (!q) await ctx.sleep(900);
      r.classList.add("rise"); if (!q) await ctx.sleep(800);
      if (!r.isConnected) return;
      r.classList.add("open"); f.removeAttribute("inert"); range(5).forEach((k) => ctx.tone(2200 + Math.random() * 2000, 0.06, "sawtooth", 0.005, k * 0.1));
      if (!q) await ctx.sleep(500);
      const h = r.querySelector("h2"); h.focus({ preventScroll: true }); h.scrollIntoView({ block: "center", behavior: q ? "auto" : "smooth" });
    };
  }

  window.EXT = { types, partsOf, games, tools, brief, notiz, folder, player, wirePlayer, finale, wireFinale, svgIn, svgUri, _test: { mix, target, score, raw, advise, climb, lab, fuseMake, fuseWin, rot } };
})();
