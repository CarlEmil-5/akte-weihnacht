(() => {
  "use strict";
  const X = window.EXT || {};  // Erweiterungen (ext.js): Stationstypen, Spiele, Werkzeuge, Abspieler
  const C1 = window.CASE;
  const LOCKED = [window.CASE2].filter(Boolean);  // weitere Fälle: komplett verschlüsselt, das Kennwort entscheidet
  const M1 = {
    id: "fall1", key: "akte-0214-99", nr: "0214/99", title: "Tod im Weinkeller", years: 27,
    boot: ["Lade Akte 0214/99 „Tod im Weinkeller“ …", "Status: WIEDERAUFNAHME angeordnet", "Freigabe für Sonderermittler … ERTEILT"],
    certLine: "den seit 27 Jahren ungeklärten Mordfall<br><b>Akte 0214/99 – „Tod im Weinkeller“</b><br>am {DATUM} nach {DAUER} Ermittlungsarbeit aufgeklärt haben.",
  };
  const ZKEY = "akte-zentrale", AKTIV = "akte-aktiv";
  // Aktiver Fall. In der Zentrale (keine Akte offen) sind C und M leer und S ist der Zentralenstand Z.
  let C = null, M = null, KEY = ZKEY;
  const isF1 = () => !!M && M.id === "fall1";
  const nr = () => (M ? M.nr : "–");
  const $ = (s, el = document) => el.querySelector(s);
  const app = $("#app");
  const te = new TextEncoder(), td = new TextDecoder();

  const THEME_KEY = "akte-theme";
  let RESETTING = false;
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const qs = new URLSearchParams(location.search);
  let Z = Object.assign(fresh(), read(ZKEY));
  Z.cases = Z.cases || {};
  let S = Z;
  let aktiv = read(AKTIV);
  {
    const s1 = read(M1.key);
    if (s1 && s1.solved && s1.solved.zugang) {  // Stand aus der Zeit mit nur einem Fall übernehmen
      if (!aktiv) aktiv = { id: "fall1", code: (s1.ans && s1.ans.zugang) || "" };
    } else if (s1 && s1.names && !Z.names) {  // eingetragen, aber noch ohne Zugangscode
      Z.names = s1.names; Z.start = s1.start; Z.hints[M1.nr] = (s1.hints && s1.hints.zugang) || 0;
    }
    if (qs.has("reset")) {
      wipe(aktiv ? aktiv.id : "fall1");
      sessionStorage.clear();
    }
    knownNames();
    if (qs.get("akte") === "neu") { Z.open = true; Z.start = Date.now(); saveZ(); }
    // Schalter (auch der Cache-Brecher ?v=) wieder aus der Adresse nehmen
    if (qs.has("reset") || qs.has("v") || qs.has("akte")) history.replaceState(null, "", location.pathname);
  }
  const setLight = (x, y) => { document.documentElement.style.setProperty("--mx", x + "px"); document.documentElement.style.setProperty("--my", y + "px"); };
  addEventListener("pointermove", (e) => setLight(e.clientX, e.clientY), { passive: true });
  addEventListener("pointerdown", (e) => setLight(e.clientX, e.clientY), { passive: true });
  function load() { return Object.assign(fresh(), read(KEY)); }
  function saveZ() { try { localStorage.setItem(ZKEY, JSON.stringify(Z)); } catch { /* privat */ } }
  // Namen und Ton aus einem vorhandenen Stand übernehmen
  function knownNames() {
    for (const k of [...(aktiv && Z.cases[aktiv.id] ? [Z.cases[aktiv.id].key] : []), M1.key, ...Object.values(Z.cases).map((c) => c.key)]) {
      const s = read(k); if (!s) continue;
      if (!Z.names && s.names) Z.names = s.names;
      if (Z.sound === undefined && s.sound !== undefined) Z.sound = s.sound;
    }
  }
  // Einen Fall vom Gerät löschen. Andere Fälle bleiben, danach geht es in der Zentrale weiter.
  function wipe(id) {
    const key = id === "fall1" ? M1.key : Z.cases[id] && Z.cases[id].key;
    if (key) localStorage.removeItem(key);
    localStorage.removeItem(AKTIV); aktiv = null;
    const { cases, sound } = Z; delete cases[id];
    const more = Object.values(cases).some((c) => read(c.key)) || !!read(M1.key);
    Z = Object.assign(fresh(), { cases, open: more }); if (sound !== undefined) Z.sound = sound;
    if (!C) S = Z;
    saveZ();
  }
  function fresh() { return { names: null, start: null, end: null, solved: {}, hints: {}, wrong: 0, reveal: null, solvedBy: {} }; }
  function save() {
    if (RESETTING) return;
    // Tonaufnahmen (audio als Zeichenkette, src) sind zu groß für den Speicher, full() holt sie bei Bedarf
    try { localStorage.setItem(KEY, JSON.stringify(S, (k, v) => (k === "src" || (k === "audio" && typeof v === "string") ? undefined : v))); }
    catch (e) { console.warn("Stand konnte nicht gespeichert werden", e); }
  }
  const FULL = {};
  async function full(id) {  // Audio liegt nur verschlüsselt vor und wird bei Bedarf neu entschlüsselt
    const c = C, s = S, k = M.id + "/" + id;
    if (FULL[k]) return FULL[k];
    const st = c.stages.find((x) => x.id === id);
    const p = st && s.ans && s.ans[id] ? await tryUnlock(st, s.ans[id], c.iter) : null;
    return p ? (FULL[k] = p) : s.solved[id];
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fill = (html) => html.replaceAll("{NAMEN}", S.names ? esc(S.names) : "Sonderermittler");
  const norm = (s) => String(s).toUpperCase()
    .replace(/Ä/g, "AE").replace(/Ö/g, "OE").replace(/Ü/g, "UE").replace(/ß/g, "SS")
    .replace(/[^A-Z0-9+]/g, "");
  const ub64 = (b) => { const s = atob(b), u = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k); return u; };
  const dec = (b) => td.decode(ub64(b));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // ---------- Klang (WebAudio, keine Dateien) ----------
  let AC = null;
  const soundOn = () => S.sound !== false;
  function ac() { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); return AC; }
  function tone(freq, dur, type = "sine", vol = 0.08, when = 0) {
    if (!soundOn()) return;
    try {
      const a = ac(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + when;
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch { /* kein Audio */ }
  }
  const sfx = {
    key: () => tone(1500 + Math.random() * 900, 0.025, "square", 0.018),
    stamp: () => { tone(95, 0.28, "sine", 0.4); tone(55, 0.35, "triangle", 0.25, 0.02); },
    siren: () => { for (let k = 0; k < 4; k++) tone(k % 2 ? 640 : 860, 0.24, "sawtooth", 0.035, k * 0.26); },
    wrong: () => { tone(190, 0.22, "square", 0.05); tone(140, 0.3, "square", 0.05, 0.13); },
    scan: () => tone(420, 0.08, "sine", 0.04),
    ok: () => { tone(660, 0.12, "sine", 0.07); tone(990, 0.18, "sine", 0.07, 0.12); },
  };
  function syncSoundBtn() {
    const b = $("#snd"); if (b) { b.textContent = soundOn() ? "🔊" : "🔇"; b.setAttribute("aria-label", soundOn() ? "Ton aus" : "Ton an"); }
    const sw = $("#cfg-snd"); if (sw) sw.setAttribute("aria-checked", soundOn() ? "true" : "false");
  }
  function setSound(on) { S.sound = on; save(); syncSoundBtn(); if (!on) noise(false); if (on) sfx.ok(); }

  async function sha(s) {
    const h = await crypto.subtle.digest("SHA-256", te.encode(s));
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  // Weiteren Fall mit dem Kennwort entschlüsseln (null = falsches Kennwort)
  const OPENED = new Map();
  async function decryptCase(box, code) {
    const a = norm(code); if (!a) return null;
    const hit = OPENED.get(box); if (hit && hit.code === a) return hit.c;
    try {
      const base = await crypto.subtle.importKey("raw", te.encode(a), "PBKDF2", false, ["deriveKey"]);
      const k = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: ub64(box.salt), iterations: box.iter, hash: "SHA-256" },
        base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      const c = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(box.iv) }, k, ub64(box.ct))));
      OPENED.set(box, { code: a, c });
      return c;
    } catch { return null; }
  }
  async function tryUnlock(stage, answer, iter = C.iter) {
    const a = norm(answer);
    if (!a) return null;
    const base = await crypto.subtle.importKey("raw", te.encode(a), "PBKDF2", false, ["deriveKey"]);
    for (const w of stage.wraps) {
      try {
        const k = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: ub64(w.salt), iterations: iter, hash: "SHA-256" },
          base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
        const raw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(w.iv) }, k, ub64(w.ct));
        const ck = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
        const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(stage.content.iv) }, ck, ub64(stage.content.ct));
        return JSON.parse(td.decode(pt));
      } catch { /* falsches Kennwort */ }
    }
    return null;
  }

  const current = () => !C ? -1 : C.stages.findIndex((s) => !S.solved[s.id]);
  const fmtTime = (ms) => {
    const m = Math.max(0, Math.floor(ms / 60000)), h = Math.floor(m / 60);
    return h ? `${h} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`;
  };
  const chrome = () => { document.querySelectorAll("[data-nr]").forEach((el) => { el.textContent = nr(); }); };

  // ---------- Fälle: öffnen, wechseln, Zentrale ----------
  async function findCase(code) {  // Welche Akte gehört zu diesem Kennwort?
    if (await tryUnlock(C1.stages[0], code, C1.iter)) return { c: C1, m: M1 };
    for (const box of LOCKED) { const c = await decryptCase(box, code); if (c) return { c, m: c.meta }; }
    return null;
  }
  function activate({ c, m }, code) {
    stopAll();
    C = c; M = m; KEY = m.key; S = load();
    if (!isF1()) S.x2 = S.x2 || {};
    if (!S.names) S.names = Z.names;
    if (S.sound === undefined && Z.sound !== undefined) S.sound = Z.sound;
    Z.cases[m.id] = { key: m.key, nr: m.nr, title: m.title, n: c.stages.length, code };
    Z.open = false; saveZ();
    aktiv = { id: m.id, code };
    try { localStorage.setItem(AKTIV, JSON.stringify(aktiv)); } catch { /* privat */ }
    chrome(); syncSoundBtn();
  }
  async function resume(id) {  // Begonnenen Fall mit gespeichertem Kennwort wieder aufnehmen
    if (id === "fall1") { activate({ c: C1, m: M1 }, (Z.cases.fall1 && Z.cases.fall1.code) || (aktiv && aktiv.id === id && aktiv.code) || ""); return true; }
    const code = (Z.cases[id] && Z.cases[id].code) || (aktiv && aktiv.id === id && aktiv.code);
    const hit = code ? await findCase(code) : null;
    if (!hit || hit.m.id !== id) return false;
    activate(hit, code); return true;
  }
  function toHub() {  // Zentrale mit der Karte „Akte öffnen“
    stopAll();
    if (C) { Z.names = S.names || Z.names; if (S.sound !== undefined) Z.sound = S.sound; }
    C = null; M = null; KEY = ZKEY; S = Z;
    Z.open = true; Z.start = Date.now(); saveZ();
    chrome(); syncSoundBtn(); render();
  }
  function begun() {  // auf diesem Gerät begonnene Fälle
    const list = [{ id: "fall1", ...M1, n: C1.stages.length }, ...Object.entries(Z.cases).filter(([id]) => id !== "fall1").map(([id, c]) => ({ id, ...c }))];
    return list.map((c) => ({ c, s: M && M.id === c.id ? S : read(c.key) })).filter(({ s }) => s && s.solved && s.solved.zugang)
      .map(({ c, s }) => ({ id: c.id, nr: c.nr, title: c.title, n: c.n, done: Math.min(c.n, Object.keys(s.solved).length), end: !!s.end, cur: !!M && M.id === c.id }));
  }
  const caseBtns = (list) => list.map((c) => `<button type="button" class="case-b" data-case="${esc(c.id)}"${c.cur ? ' aria-current="true"' : ""}>
      <span class="case-t"><small>Akte ${esc(c.nr)}${c.cur ? " · geöffnet" : ""}</small><b>${esc(c.title)}</b></span>
      <span class="case-p">${c.end ? "Gelöst ✓" : `${c.done} von ${c.n}`}</span>
      <span class="case-bar" aria-hidden="true"><i style="width:${(100 * c.done / c.n).toFixed(0)}%"></i></span>
    </button>`).join("");
  async function switchTo(id) {
    if (M && M.id === id) return;
    if (await resume(id)) render(); else toHub();
  }

  const today = () => new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

  // ---------- Effekte ----------
  function siren() {
    sfx.siren();
    const d = document.createElement("div");
    d.className = "siren";
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1600);
  }

  async function boot() {
    if (sessionStorage.getItem("booted")) return;
    sessionStorage.setItem("booted", "1");
    await terminal([
      "POLIZEI NRW · INPOL-Terminal 4.2",
      "Verbindung zum Polizeipräsidium Bielefeld … OK",
      "Archiv für ungelöste Fälle … bereit",
      "Kennung der Sonderermittler … wird geprüft",
    ]);
  }
  async function terminal(lines, speed = 18) {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const o = document.createElement("div");
    o.className = "boot";
    o.innerHTML = `<div class="boot-in"></div><button class="boot-skip" type="button">Überspringen</button>`;
    document.body.appendChild(o);
    let skip = false;
    o.querySelector(".boot-skip").onclick = () => { skip = true; };
    const box = o.querySelector(".boot-in");
    for (const l of lines) {
      const p = document.createElement("div");
      box.appendChild(p);
      if (still) p.textContent = l;
      else for (const ch of l) { if (skip) break; p.textContent += ch; await sleep(speed); }
      if (skip) break;
      await sleep(260);
    }
    if (!skip) await sleep(500);
    o.classList.add("out");
    await sleep(400);
    o.remove();
  }

  // ---------- Rendering ----------
  // Aktenmappe: alle Unterlagen der bereits erreichten Schritte
  function syncFolder() {
    if (!X.folder) return;
    const cur = C && !S.reveal ? C.stages[current()] : null;
    X.folder(!C || !S.names || !cur || !gameDone(cur) ? [] : C.stages.filter((s) => (s.docs || []).length && (S.solved[s.id] || s === cur)).map((s) => ({ label: s.label, docs: s.docs, now: s === cur })), ctx);
  }
  function render(scroll = true) {
    syncFolder();
    renderProgress();
    renderWall();
    renderArchive();
    if (scroll) window.scrollTo({ top: 0, behavior: "smooth" });
    stopAll();
    if (!C) return S.names ? renderOpen() : renderStart();
    if (!S.names) return renderStart();
    if (S.reveal) {
      const st = C.stages.find((s) => s.id === S.reveal);
      const p = st && S.solved[st.id];
      if (!p) { S.reveal = null; save(); return render(false); }
      if (isF1() && p.tape && !S.tapeDone) return renderVault(p, st.id);
      if (p.final) return renderFinal();
      return renderReveal(st);
    }
    const i = current();
    if (i === -1) return renderFinal();
    renderPuzzle(C.stages[i]);
  }

  function renderProgress() {
    const i = current();
    $("#progress").innerHTML = !C ? "" : C.stages.map((s, k) =>
      `<div class="tab ${S.solved[s.id] ? "done" + (S.reveal === s.id ? " just" : "") : k === i && S.names ? "now" : ""}" title="${esc(s.label)}"></div>`).join("");
  }

  function renderWall() {
    const pins = !C ? [] : C.stages.filter((s) => S.solved[s.id] && S.solved[s.id].pin && !(S.solved[s.id].tape && !S.tapeDone)).map((s) => S.solved[s.id].pin);
    const wall = $("#wall");
    wall.hidden = pins.length === 0;
    $("#wall-list").innerHTML = pins.map((p, k) => `
      <div class="pin" style="--r:${[-2.5, 1.8, -1.2, 2.4, -1.8, 1.2][k % 6]}deg">
        <span class="tack"></span>
        <div class="pin-icon">${p.icon}</div>
        <div class="pin-title">${esc(p.title)}</div>
        <div class="pin-text">${esc(p.text)}</div>
      </div>`).join("");
    requestAnimationFrame(drawString);
  }

  function drawString() {
    const box = $("#wall-list"); if (!box || box.closest("[hidden]")) return;
    box.querySelector("svg.string")?.remove();
    const pins = [...box.querySelectorAll(".tack")];
    if (pins.length < 2) return;
    const r0 = box.getBoundingClientRect();
    const pts = pins.map((t) => { const r = t.getBoundingClientRect(); return [r.left - r0.left + r.width / 2, r.top - r0.top + r.height / 2]; });
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0] = pts[k - 1], [x1, y1] = pts[k];
      d += ` Q${(x0 + x1) / 2} ${Math.max(y0, y1) + 28} ${x1} ${y1}`;
    }
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "string");
    svg.innerHTML = `<path d="${d}" fill="none" stroke="#c8332b" stroke-width="2" stroke-linecap="round" opacity=".85"/>`;
    box.appendChild(svg);
  }
  window.addEventListener("resize", () => requestAnimationFrame(drawString));

  async function typeIn(root) {
    const kids = [...root.children].filter((el) => !el.classList.contains("stamp"));
    kids.forEach((el) => el.classList.add("pre"));
    let skip = false;
    root.addEventListener("click", () => { skip = true; }, { once: true });
    for (const el of kids) {
      el.classList.remove("pre"); el.classList.add("show");
      if (skip) continue;
      const n = Math.min(10, Math.ceil(el.textContent.length / 40));
      for (let k = 0; k < n; k++) { sfx.key(); await sleep(45); }
      await sleep(220);
    }
  }

  function renderArchive() {
    const done = !C ? [] : C.stages.filter((s) => S.solved[s.id] && s.id !== S.reveal && !S.solved[s.id].final);
    $("#archive").hidden = done.length === 0;
    $("#archive-list").innerHTML = done.map((s) => {
      const p = S.solved[s.id];
      return `<details><summary>${M.papierlos ? "" : `Umschlag ${s.envelope} · `}${esc(p.title)}</summary><div class="body">${fill(p.html)}</div></details>`;
    }).join("");
  }

  function idCard() {
    return `<div class="idcard">
      <div class="id-top"><span>POLIZEI</span><span>NRW</span></div>
      <div class="id-body">
        <div class="id-photo">🕵️</div>
        <div>
          <div class="id-label">Dienstausweis · Sonderermittler</div>
          <div class="id-name">${esc(S.names)}</div>
          <div class="id-meta">KK 11 · Ungelöste Fälle · seit ${new Date(S.start || Date.now()).toLocaleDateString("de-DE")}</div>
          <div class="id-meta">Zuständig für: Akte ${esc(nr())}</div>
        </div>
      </div>
    </div>`;
  }

  function renderStart() {
    app.innerHTML = `
      <div class="card">
        <div class="kicker"><span class="chip env">Dienstantritt</span><span class="chip">Cold Case</span></div>
        <h1>Ermittlungsportal</h1>
        <p class="q">Zugriff nur für die zuständigen Sonderermittler. Bitte tragt euch für das Protokoll ein.</p>
        <form id="f" autocomplete="off">
          <input type="text" class="names" id="n" placeholder="Eure Vornamen, z. B. Anna & Thomas" maxlength="60" value="${esc(S.names || "")}" required aria-label="Eure Namen" style="width:100%">
          <div class="scanner">
            <button type="button" class="finger" id="fp" aria-label="Fingerabdruck scannen: gedrückt halten">
              <svg viewBox="0 0 100 100" class="ring"><circle cx="50" cy="50" r="46" pathLength="100"/></svg>
              <svg viewBox="0 0 64 64" class="print"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 40c0-10 6-20 14-20s14 8 14 18"/><path d="M24 46c-1-4-1-8 0-11 1-5 4-9 8-9s8 4 8 10c0 5-1 9-3 13"/><path d="M32 33c-2 0-3 3-3 7 0 5 2 10 5 14"/><path d="M36 40c0 6-1 11-3 15"/><path d="M14 32c3-10 10-17 18-17 9 0 16 6 19 15"/><path d="M12 44c0-2 0-4 1-6"/><path d="M51 37c1 4 1 8 0 12"/><path d="M44 42c0 5-1 10-3 14"/><path d="M27 52c-2-3-3-7-3-11"/></g></svg>
              <span class="beam"></span>
            </button>
            <div class="scan-txt" id="st">Namen eintragen, dann Finger auflegen und gedrückt halten</div>
          </div>
        </form>
        <ul class="rules">
          <li>📂 Unterlagen werden Schritt für Schritt freigegeben. Öffnet sie erst, wenn das Portal es euch sagt.</li>
          <li>✏️ Legt Papier und Stift für eure Notizen bereit.</li>
          <li>🔍 Kommt ihr nicht weiter, gibt es zu jedem Rätsel mehrere Tipps, Schritt für Schritt.</li>
          <li>💾 Euer Fortschritt wird auf diesem Gerät gespeichert.</li>
        </ul>
      </div>`;
    const fp = $("#fp"), stx = $("#st");
    let timer = null, ticks = null, done = false;
    const stop = () => { if (done) return; clearTimeout(timer); clearInterval(ticks); fp.classList.remove("scanning"); };
    const startScan = (e) => {
      e.preventDefault();
      if (done) return;
      const v = $("#n").value.trim();
      if (!v) { stx.textContent = "Bitte zuerst eure Namen eintragen."; stx.className = "scan-txt bad"; $("#n").focus(); sfx.wrong(); return; }
      fp.classList.add("scanning"); stx.className = "scan-txt"; stx.textContent = "Scanne Fingerabdruck …";
      ticks = setInterval(sfx.scan, 180);
      timer = setTimeout(() => {
        done = true; clearInterval(ticks); fp.classList.remove("scanning"); fp.classList.add("ok");
        stx.textContent = "Identität bestätigt. Willkommen im Dienst."; stx.className = "scan-txt good"; sfx.ok();
        S.names = v; S.start = Date.now(); save();
        setTimeout(() => render(), 900);
      }, 1400);
    };
    fp.addEventListener("pointerdown", startScan);
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => fp.addEventListener(ev, () => { if (!done && fp.classList.contains("scanning")) { stop(); stx.textContent = "Zu kurz. Finger gedrückt halten, bis der Ring voll ist."; } }));
    fp.addEventListener("keydown", (e) => { if (e.repeat) return; if (e.key === "Enter" || e.key === " ") startScan(e); });
    fp.addEventListener("keyup", () => stop());
    $("#f").onsubmit = (e) => { e.preventDefault(); fp.focus(); };
  }

  // Karte „Akte öffnen“: Der Zugangscode entscheidet, welcher Fall kommt
  function renderOpen() {
    const list = begun();
    app.innerHTML = `
      ${idCard()}
      <div class="card" id="card">
        <div class="kicker"><span class="chip env">Zentrale</span><span class="chip">Archiv KK 11</span></div>
        <h1>Akte öffnen</h1>
        <p class="q">Jede Akte ist mit einem eigenen Kennwort gesichert. Gebt euer Schlüsselwort ein, dann öffnet sich der passende Fall.</p>
        <form id="f" class="field" autocomplete="off">
          <input type="text" id="a" placeholder="Schlüsselwort" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-label="Kennwort der Akte">
          <button class="btn" id="go">Öffnen</button></form>
        <div class="feedback" id="fb" role="status"></div>
        <div class="hints" id="hints"></div>
      </div>
      ${list.length ? `<section class="begun"><h2>Bereits geöffnete Akten</h2><div class="case-list">${caseBtns(list)}</div></section>` : ""}
      <button type="button" class="ghost names-b" id="nm">✏️ Namen ändern</button>`;
    $("#f").onsubmit = (e) => { e.preventDefault(); openCode($("#a").value, false); };
    $("#nm").onclick = () => renderStart();
    app.querySelectorAll("[data-case]").forEach((b) => { b.onclick = () => { sfx.key(); switchTo(b.dataset.case); }; });
    renderOpenHints();
  }

  function renderOpenHints() {
    const files = [{ nr: M1.nr, hints: C1.stages[0].hints, solve: C1.stages[0].solve }, ...LOCKED.map((b) => ({ nr: b.nr, hints: b.hints || [], solve: b.solve }))];
    if (files.length === 1) Z.file = files[0].nr;
    const f = files.find((x) => x.nr === Z.file), box = $("#hints");
    box.innerHTML = `${files.length > 1 ? `<div class="hint-head">Hilfe aus dem Präsidium</div>
      <p class="file-q" id="fq">Zu welcher Akte braucht ihr Hilfe? </p>
      <div class="files" role="group" aria-labelledby="fq">${files.map((x) => `<button type="button" class="file-b" data-nr="${esc(x.nr)}" aria-pressed="${x === f}">Akte ${esc(x.nr)}</button>`).join("")}</div>` : ""}<div id="fh" class="hints-in"></div>`;
    box.querySelectorAll(".file-b").forEach((b) => { b.onclick = () => { Z.file = b.dataset.nr; saveZ(); sfx.key(); renderOpenHints(); $(`.file-b[aria-pressed="true"]`, box)?.focus({ preventScroll: true }); }; });
    if (f && f.hints.length) hintUI($("#fh"), f.hints, () => Z.hints[f.nr] || 0, (n) => { Z.hints[f.nr] = n; saveZ(); }, () => openCode(dec(f.solve), true),
      files.length > 1 ? `Tipps zu Akte ${esc(f.nr)}` : undefined);
  }

  async function openCode(code, bySolution) {
    const fb = $("#fb");
    if (!norm(code)) { fb.className = "feedback bad"; fb.textContent = "Bitte erst etwas eingeben."; return; }
    const release = lockUI(fb);
    const [hit] = await Promise.all([findCase(code), sleep(1200)]);
    if (C || !fb.isConnected) return;
    if (!hit) {
      Z.wrong++; saveZ();
      const h = await sha("zugang|" + norm(code));
      return rejected(fb, [C1.stages[0].specials, ...LOCKED.map((b) => b.specials)].map((s) => s && s[h]).find(Boolean), release);
    }
    const { wrong, start } = Z, used = Z.hints[hit.m.nr] || 0, gate = hit.c.stages[0];
    const p = await tryUnlock(gate, code, hit.c.iter);
    activate(hit, code);
    const first = !S.solved[gate.id];
    if (first) {  // Vorarbeit aus der Zentrale zählt für diesen Fall
      S.wrong += wrong;
      if (used) S.hints[gate.id] = Math.max(used, S.hints[gate.id] || 0);
      if (!S.start) S.start = start && Date.now() - start < 12 * 3600e3 ? start : Date.now();
      if (p) { FULL[M.id + "/" + gate.id] = p; S.ans = S.ans || {}; S.ans[gate.id] = code; S.solved[gate.id] = p; S.reveal = gate.id; S.solvedBy[gate.id] = bySolution ? "tipp" : "selbst"; }
    }
    Z.wrong = 0; delete Z.hints[hit.m.nr]; delete Z.file; saveZ(); save();
    siren(); granted();
    if (first && M.boot && M.boot.length) { const s0 = S; await sleep(1150); await terminal(M.boot, 14); if (S !== s0) return; }
    render();
  }

  // ---------- Bandrauschen + Geräusche ----------
  let NOISE = null;
  function noise(on, vol = 0.025) {
    try {
      if (!on) { if (NOISE) { NOISE.g.gain.setTargetAtTime(0, ac().currentTime, 0.1); const n = NOISE; setTimeout(() => n.s.stop(), 400); NOISE = null; } return; }
      if (NOISE || !soundOn()) return;
      const a = ac(), buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = buf.getChannelData(0);
      for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * (Math.random() < 0.0008 ? 6 : 1);
      const s = a.createBufferSource(); s.buffer = buf; s.loop = true;
      const f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 2400; f.Q.value = 0.6;
      const g = a.createGain(); g.gain.value = vol;
      s.connect(f).connect(g).connect(a.destination); s.start(); NOISE = { s, g };
    } catch { /* kein Audio */ }
  }
  const beep = () => tone(1020, 0.35, "sine", 0.06);
  const steps = () => { for (let k = 0; k < 5; k++) tone(70, 0.12, "triangle", 0.25, k * 0.42); };
  const clink = () => { tone(2900, 0.5, "sine", 0.05); tone(3600, 0.45, "sine", 0.04, 0.03); tone(2950, 0.5, "sine", 0.04, 0.18); };

  // Anrufbeantworter (echte Aufnahmen)
  function abPlayer(voice, id) {
    return `<div class="ab" id="${id}">
      <div class="ab-head"><span class="ab-led"></span><b>T-Fon AB 330</b><span class="ab-count">${voice.length} NACHR.</span></div>
      ${voice.map((m, k) => `<div class="ab-msg" data-k="${k}">
        <button type="button" class="ab-play" aria-label="Nachricht ${k + 1} abspielen">▶</button>
        <div class="ab-meta"><b>Nachricht ${k + 1}</b><span>${esc(m.time)}</span><small>${esc(m.from)}</small>
          <div class="wave"><div class="wave-bar">${Array.from({ length: 34 }, () => `<i style="--h:${(20 + Math.random() * 80) | 0}%"></i>`).join("")}</div><div class="wave-pos"></div></div>
          <div class="ab-tx" hidden>${m.lines.map((l) => `<p>${esc(l)}</p>`).join("")}</div>
        </div></div>`).join("")}
      <div class="ab-foot"><button type="button" class="ghost" data-all>▶ Alle abspielen</button><button type="button" class="ghost" data-tx>📄 Abschrift zeigen</button></div>
      <p class="muted small ab-tip">🔊 Ton einschalten. Kopfhörer machen es noch echter.</p>
    </div>`;
  }
  async function wireAb(id, stageId) {
    const root = $("#" + id); if (!root) return;
    const voice = (await full(stageId)).voice;
    let cur = null, queue = [];
    const stop = () => { if (cur) { cur.a.pause(); cur.el.classList.remove("playing"); cur.el.querySelector(".ab-play").textContent = "▶"; cur = null; } queue = []; };
    const play = (k) => {
      const m = voice[k], el = root.querySelector(`.ab-msg[data-k="${k}"]`);
      if (!m.audio) { el.querySelector(".ab-tx").hidden = false; return next(); }
      exclusive(stop);
      const a = new Audio(m.audio); cur = { a, el };
      el.classList.add("playing"); el.querySelector(".ab-play").textContent = "■";
      const tx = el.querySelector(".ab-tx"); tx.hidden = false; const ps = [...tx.querySelectorAll("p")];
      ps.forEach((p) => p.classList.add("dim"));
      a.ontimeupdate = () => {
        const t = a.currentTime; el.querySelector(".wave-pos").style.width = (100 * t / (m.dur || a.duration || 1)).toFixed(1) + "%";
        ps.forEach((p, j) => { const on = t >= m.cues[j] - 0.1; p.classList.toggle("dim", !on); p.classList.toggle("now", on && (j === ps.length - 1 ? t < m.ann : t < m.cues[j + 1] - 0.1)); });
      };
      a.onended = () => { el.classList.remove("playing"); el.querySelector(".ab-play").textContent = "▶"; ps.forEach((p) => p.classList.remove("dim", "now")); cur = null; setTimeout(next, 700); };
      a.play().catch(() => { tx.hidden = false; ps.forEach((p) => p.classList.remove("dim")); });
    };
    const next = () => { if (queue.length) play(queue.shift()); };
    root.querySelectorAll(".ab-play").forEach((b) => b.onclick = () => { const k = +b.closest(".ab-msg").dataset.k; const same = cur && cur.el === b.closest(".ab-msg"); stop(); if (!same) play(k); });
    root.querySelector("[data-all]").onclick = () => { stop(); queue = voice.map((_, k) => k); next(); };
    root.querySelector("[data-tx]").onclick = () => root.querySelectorAll(".ab-tx").forEach((t) => { t.hidden = false; t.querySelectorAll("p").forEach((p) => p.classList.remove("dim")); });
    STOPS.push(stop);
  }
  const STOPS = [];
  let EXCL = null;  // nur eine Aufnahme gleichzeitig (AB oder Tonband)
  const exclusive = (pauseFn) => { if (EXCL && EXCL !== pauseFn) { try { EXCL(); } catch { /* egal */ } } EXCL = pauseFn; };
  const stopAll = () => { STOPS.splice(0).forEach((f) => { try { f(); } catch { /* egal */ } }); EXCL = null; if (TAPE) { TAPE.pause(); TAPE = null; } noise(false); };
  let TAPE = null;
  addEventListener("pagehide", () => stopAll());

  // Tastenfeld für die Abhörsperre
  function keypadInput() {
    return `<form id="f" autocomplete="off" class="abdev">
      <div class="ab-screen"><span class="ab-lbl">ABHÖRSPERRE · GEHEIMZAHL</span><div class="ab-digits" id="abd">${"<i></i>".repeat(4)}</div></div>
      <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "⌫", 0, "OK"].map((k) => `<button type="button" class="key ${k === "OK" ? "ok" : ""}" data-k="${k}">${k}</button>`).join("")}</div>
      <input type="hidden" id="a"><button id="go" hidden>Prüfen</button></form>`;
  }
  function wireKeypad() {
    let v = "";
    const upd = () => { $("#a").value = v; [...$("#abd").children].forEach((i, k) => { i.textContent = v[k] || ""; i.classList.toggle("on", !!v[k]); }); };
    app.querySelectorAll(".key").forEach((b) => b.onclick = () => {
      const k = b.dataset.k;
      if (k === "OK") { if (v.length === 4) $("#go").click(); else { sfx.wrong(); } return; }
      if (k === "⌫") v = v.slice(0, -1); else if (v.length < 4) v += k;
      tone(697 + (+k || 3) * 60, 0.09, "sine", 0.05); upd();
    });
    addEventListener("keydown", function kd(e) {
      if (!$(".abdev")) return removeEventListener("keydown", kd);
      if (e.target.closest && e.target.closest("input,textarea")) return;
      if (/^\d$/.test(e.key) && v.length < 4) { v += e.key; upd(); }
      else if (e.key === "Backspace") { v = v.slice(0, -1); upd(); }
      else if (e.key === "Enter" && v.length === 4) { e.preventDefault(); $("#go").click(); }
    });
    app._kpReset = () => { v = ""; upd(); };
    upd();
  }

  // Asservatenkammer: Tresor + Tonband (danach folgt die Freigabe mit der Wendung)
  function renderVault(p, sid = "kammer") {
    const t = p.tape;
    app.innerHTML = `
      <div class="card vault-card">
        <div class="kicker"><span class="chip env">Asservatenkammer</span><span class="chip">Kiste ${esc(M.nr)}</span></div>
        <div class="vault" id="vault"><button type="button" class="btn big" id="vopen">🔓 Tresor öffnen</button><div class="door"><div class="dial" id="dial">${Array.from({ length: 10 }, (_, k) => `<span style="--a:${k * 36}deg">${k}</span>`).join("")}<i></i></div><div class="bolt b1"></div><div class="bolt b2"></div></div></div>
        <div id="inside" hidden>
          <h1>📼 Ein Band, das nie jemand gehört hat</h1>
          <p class="q"><b>${esc(t.label)}</b><br>${esc(t.note)}</p>
          <div class="cassette" id="cas"><div class="reel r1"></div><div class="reel r2"></div><div class="cas-lbl">14.02.99 · K.A.</div><div class="cas-ctr" id="ctr">22:09</div></div>
          <div class="tape-tx" id="ttx"></div>
          <button type="button" class="btn big" id="tplay">▶ Band abspielen</button>
          <button type="button" class="ghost" id="tread">📄 Nur Abschrift lesen</button>
        </div>
      </div>`;
    const dial = $("#dial");
    $("#vopen").onclick = async () => {
      $("#vopen").remove(); ac();
      sfx.key();
      for (const [d, deg] of [[1, -36], [9, -324 + 720], [0, 0 + 360], [2, -72]]) { dial.style.transform = `rotate(${deg}deg)`; for (let k = 0; k < 4; k++) { sfx.key(); await sleep(110); } await sleep(250); }
      tone(120, 0.5, "square", 0.08); await sleep(300); $("#vault").classList.add("open"); tone(60, 0.9, "sawtooth", 0.06);
      await sleep(1100); $("#vault").hidden = true; $("#inside").hidden = false;
    };
    const out = () => { $("#tplay").textContent = "Weiter →"; $("#tplay").disabled = false; $("#tplay").onclick = () => { stopAll(); S.tapeDone = true; save(); render(); }; $("#tread")?.remove(); };
    const show = (part, cls = "") => { const d = document.createElement("p"); d.className = "tl-" + part.who + " " + cls; d.innerHTML = `<span>${esc(part.t)}</span>${esc(part.text)}`; $("#ttx").appendChild(d); d.scrollIntoView({ behavior: "smooth", block: "nearest" }); return d; };
    let playing = false;
    $("#tplay").onclick = async () => {
      if (playing) return; playing = true; ac();
      const fp = ((await full(sid)) || {}).tape || t;
      $("#tplay").textContent = "⏸ Band läuft …"; $("#tplay").disabled = true; $("#tread").hidden = true;
      $("#cas").classList.add("run"); $("#ttx").innerHTML = "";
      const shown = [];
      const finish = () => { $("#cas").classList.remove("run", "ff"); $("#tplay").disabled = false; t.parts.forEach((part, j) => { if (!shown[j]) { shown[j] = show(part, part.who === "sfx" ? "sfx" : ""); } else shown[j].classList.remove("now"); }); out(); };
      if (!fp.audio) return finish();
      const au = new Audio(fp.audio); TAPE = au;
      au.ontimeupdate = () => {
        const tt = au.currentTime;
        t.parts.forEach((part, j) => {
          if (!shown[j] && tt >= fp.cues[j] - 0.05) {
            shown.forEach((d) => d && d.classList.remove("now"));
            shown[j] = show(part, part.who === "sfx" ? "sfx" : "now"); $("#ctr").textContent = part.t;
            if (/Rauschen/.test(part.text)) { $("#cas").classList.add("ff"); shown[j].classList.add("ff"); setTimeout(() => $("#cas") && $("#cas").classList.remove("ff"), 4200); }
          }
        });
      };
      au.onended = () => { TAPE = null; finish(); };
      au.play().catch(finish);
    };
    $("#tread").onclick = () => { $("#ttx").innerHTML = ""; t.parts.forEach((part) => show(part, part.who === "sfx" ? "sfx" : "")); out(); };
  }

  // Tonband aus dem Tresor zum erneuten Abhören (Hilfsmittel im letzten Abschnitt)
  const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
  function tapeTool(t) {
    return toolCard("📼", "Tonband erneut abhören", "Das Band aus dem Tresor. Tippt auf eine Zeile, um dorthin zu spulen",
      `<div class="tp" id="tp">
        <div class="tp-deck">
          <button type="button" class="ab-play" id="tpp" aria-label="Band abspielen">▶</button>
          <button type="button" class="tp-stop" id="tps" aria-label="Band stoppen und zurückspulen">■</button>
          <div class="tp-reels" id="tpr" aria-hidden="true"><span class="reel"></span><span class="reel"></span></div>
          <div class="tp-mid">
            <div class="tp-top"><span class="tp-ctr" id="tpctr">${esc((t.parts[0] && t.parts[0].t) || "22:09")}</span><span class="tp-time" id="tptime">0:00${t.dur ? " / " + mmss(t.dur) : ""}</span></div>
            <div class="tp-bar" id="tpbar" role="slider" tabindex="0" aria-label="Bandposition" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="tpfill"></i></div>
          </div>
        </div>
        <div class="tape-tx tp-tx" id="tptx">${t.parts.map((part, j) => `<p class="tl-${esc(part.who)}${part.who === "sfx" ? " sfx" : ""}" data-j="${j}" tabindex="0"><span>${esc(part.t)}</span>${esc(part.text)}</p>`).join("")}</div>
      </div>`);
  }
  function wireTapeTool(t) {
    const root = $("#tp"); if (!root) return;
    const btn = $("#tpp"), bar = $("#tpbar"), fillEl = $("#tpfill"), time = $("#tptime"), tx = $("#tptx"), reels = $("#tpr"), ctr = $("#tpctr");
    const ps = [...tx.querySelectorAll("p")];
    let au = null, cues = t.cues || [], dur = t.dur || 0, loading = null, last = -2;
    const playing = () => au && !au.paused;
    const ui = () => {
      const tt = au ? au.currentTime : 0, d = dur || (au && au.duration) || 0;
      fillEl.style.width = d ? Math.min(100, (100 * tt) / d).toFixed(2) + "%" : "0%";
      bar.setAttribute("aria-valuenow", d ? Math.round((100 * tt) / d) : 0);
      time.textContent = mmss(tt) + (d ? " / " + mmss(d) : "");
      let cur = -1; cues.forEach((c, j) => { if (tt >= c - 0.05) cur = j; });
      if (!au || (!playing() && tt === 0)) cur = -1;
      ps.forEach((p, j) => { p.classList.toggle("now", j === cur); p.classList.toggle("dim", !!au && cur >= 0 && j > cur); });
      if (cur !== last) {
        last = cur;
        if (cur >= 0) {
          ctr.textContent = t.parts[cur].t;
          const p = ps[cur]; tx.scrollTo({ top: p.offsetTop - tx.clientHeight / 2 + p.offsetHeight / 2, behavior: "smooth" });
        }
      }
      btn.textContent = playing() ? "❚❚" : "▶";
      btn.setAttribute("aria-label", playing() ? "Band anhalten" : "Band abspielen");
      reels.classList.toggle("run", playing());
    };
    const load = () => loading || (loading = (async () => {
      btn.disabled = true; btn.textContent = "…";
      const fp = ((await full("kammer")) || {}).tape;
      btn.disabled = false;
      if (!fp || !fp.audio) { time.textContent = "Nur Abschrift verfügbar"; ps.forEach((p) => p.classList.remove("dim")); return null; }
      cues = fp.cues || cues; dur = fp.dur || dur;
      au = new Audio(fp.audio); au.preload = "auto";
      au.ontimeupdate = ui; au.onplay = ui; au.onpause = ui;
      au.onended = () => { au.currentTime = 0; ps.forEach((p) => p.classList.remove("dim", "now")); last = -2; ui(); };
      return au;
    })());
    const pause = () => { if (au) au.pause(); };
    const start = async (at) => {
      const a = await load(); if (!a) return;
      exclusive(pause); ac();
      if (typeof at === "number") a.currentTime = Math.max(0, at);
      a.play().catch(() => { time.textContent = "Wiedergabe blockiert. Nochmal tippen"; });
      ui();
    };
    btn.onclick = () => (playing() ? pause() : start());
    $("#tps").onclick = () => { if (!au) return; au.pause(); au.currentTime = 0; last = -2; ps.forEach((p) => p.classList.remove("dim", "now")); ui(); };
    const seekTo = (ratio) => load().then((a) => { if (!a) return; const d = dur || a.duration || 0; start(ratio * d); });
    bar.onclick = (e) => { const r = bar.getBoundingClientRect(); seekTo(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))); };
    bar.onkeydown = (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault(); load().then((a) => { if (!a) return; a.currentTime = Math.max(0, a.currentTime + (e.key === "ArrowRight" ? 5 : -5)); ui(); });
    };
    ps.forEach((p, j) => {
      const go = () => { if (cues[j] != null) start(cues[j]); else load().then(() => cues[j] != null && start(cues[j])); };
      p.onclick = go; p.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
    });
    STOPS.push(() => { if (au) { au.pause(); au.src = ""; } au = null; });
  }

  // Draggbare Lochschablone
  function wireStencilDrag() {
    const svg = $(".letter-svg"), g = $("#grille"); if (!svg || !g) return;
    const st = $("#gst");
    let off = S.stencilOk ? [0, 0] : [26, 19], drag = null, locked = !!S.stencilOk, rot = S.stencilOk ? 0 : 180;
    const vb = svg.viewBox.baseVal;
    const pos = () => { g.setAttribute("transform", `translate(${off[0].toFixed(2)} ${off[1].toFixed(2)}) rotate(${rot} ${vb.width / 2} ${vb.height / 2})`); };
    const near = () => rot === 0;
    const pt = (e) => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
    const lock = () => { locked = true; off = [0, 0]; pos(); g.classList.add("locked"); S.stencilOk = true; save(); st.className = "t-lab good"; sfx.ok();
      const t = S.solved.obduktion.letterTool; st.innerHTML = `Eingerastet. In den Fenstern steht:<br><b class="gw">${t.wins.map((w) => esc(t.lines[w.row].substr(w.col, w.len))).join(" · ")}</b>`; };
    g.addEventListener("pointerdown", (e) => { if (locked) return; e.preventDefault(); g.setPointerCapture(e.pointerId); const p = pt(e); drag = [p.x - off[0], p.y - off[1]]; g.classList.add("drag"); });
    g.addEventListener("pointermove", (e) => { if (!drag) return; const p = pt(e); off = [p.x - drag[0], p.y - drag[1]]; pos(); const d = Math.hypot(...off); st.textContent = d < 12 ? "Fast … die Eckwinkel genau übereinanderlegen" : "Zieht die Schablone über den Brief"; });
    const up = () => { if (!drag) return; drag = null; g.classList.remove("drag"); if (Math.hypot(...off) < 3.2) { if (near()) lock(); else { st.textContent = "Die Ecken liegen richtig, aber die Fenster zeigen nur Unsinn. Liegt die Schablone richtig herum? Achtet auf das Herz."; st.className = "t-lab"; } } };
    g.addEventListener("pointerup", up); g.addEventListener("pointercancel", up);
    const nudge = (dx, dy) => { if (locked) return; off = [off[0] + dx, off[1] + dy]; pos(); sfx.key(); if (Math.hypot(...off) < 1.2 && near()) lock(); };
    const rb = $("#grot"); if (rb) rb.onclick = () => { if (locked) return; rot = (rot + 180) % 360; g.classList.add("spin"); pos(); sfx.key(); setTimeout(() => g.classList.remove("spin"), 500); if (Math.hypot(...off) < 3.2 && near()) lock(); };
    app.querySelectorAll("[data-nudge]").forEach((b) => b.onclick = () => { const [dx, dy] = b.dataset.nudge.split(",").map(Number); nudge(dx, dy); });
    if (locked) g.classList.add("locked");
    pos();
  }

  // ---------- Mini-Spiele (Freigabe vor jedem Abschnitt) ----------
  const GAMES = {
    zeugin: { icon: "🧤", title: "Beweismittel sichern", sub: "Die Kisten aus dem Keller von 1999 wurden durcheinandergeworfen. Findet die zusammengehörigen Beweisstück-Paare, um die Kisten zu versiegeln.", init: memoryGame },
    obduktion: { icon: "🔬", title: "Fingerabdruck-Abgleich", sub: "Bevor die Rechtsmedizin ihre Akte herausgibt: Gleicht drei Abdrücke aus der alten Kartei ab. Nur einer ist jeweils exakt identisch, achtet auf jede Unterbrechung der Linien.", init: fingerGame },
    brief: { icon: "🧩", title: "Das zerrissene Foto", sub: "In Adlers Schreibtisch lag ein zerschnittenes Polaroid. Schiebt die Teile zurecht. Tippt dazu auf ein Teil neben der Lücke.", init: slideGame },
    anklage: { icon: "📷", title: "Retuschiertes Tatortfoto", sub: "Bei der Leichenschau 1999 wurde der Keller fotografiert. Vom selben Negativ gibt es zwei Abzüge, einer wurde später verändert. Findet die 5 Unterschiede und tippt sie im unteren Bild an.", init: diffGame },
  };
  const gameOf = (st) => {
    if (st.game) { const init = (X.games || {})[st.game.type]; return init ? { ...st.game, init: (box, win, say) => init(box, win, say, st.game.data || {}, ctx) } : null; }
    return (isF1() && GAMES[st.id]) || null;
  };
  function gameDone(st) { return !gameOf(st) || (S.games && S.games[st.id]); }
  function renderGame(st) {
    const g = gameOf(st), i = C.stages.indexOf(st);
    app.innerHTML = `
      <div class="card game" id="card">
        <div class="kicker"><span class="chip env">${M.papierlos ? "Freigabe" : `Freigabe für Umschlag ${st.envelope}`}</span><span class="chip">Schritt ${i + 1} von ${C.stages.length}</span></div>
        <h1>${g.icon || ""} ${g.title}</h1>
        <p class="q">${g.sub || ""}</p>
        <div id="game"></div>
        <div class="feedback" id="gfb" role="status"></div>
        <button type="button" class="ghost skip" id="skip">Spiel überspringen</button>
      </div>`;
    const win = (msg) => {
      if (!$("#skip")) return;
      S.games = S.games || {}; S.games[st.id] = "ok"; save();
      sfx.ok(); setTimeout(sfx.stamp, 250);
      const fb = $("#gfb"); fb.className = "feedback good"; fb.innerHTML = `<b>Freigabe erteilt.</b> ${[msg, g.win].filter(Boolean).join(" ")}`;
      $("#skip").remove();
      $("#game").insertAdjacentHTML("afterend", `<div class="stamp-ok">FREIGEGEBEN</div><button class="btn big" id="gon">Weiter zur Akte →</button>`);
      $("#gon").onclick = () => render();
    };
    g.init($("#game"), win, (t) => { const fb = $("#gfb"); fb.className = "feedback hint"; fb.textContent = t; });
    const sk = $("#skip"); let armed = false;
    sk.onclick = () => {
      if (!armed) { armed = true; sk.classList.add("armed"); sk.textContent = "Sicher? Steht am Ende in der Statistik. Nochmal tippen"; return; }
      S.games = S.games || {}; S.games[st.id] = "skip"; save(); render();
    };
  }
  const shuffle = (a) => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };

  // 1) Memory
  function memoryGame(box, win, say) {
    const items = [["🍷", "Weinflasche"], ["🔑", "Kellerschlüssel"], ["🕯️", "Kerze"], ["📜", "Brief"], ["👣", "Schuhabdruck"], ["🕰️", "Taschenuhr"], ["🧤", "Handschuh"], ["🚗", "Reifenspur"]];
    const cards = shuffle([...items, ...items].map((it, k) => ({ it, k })));
    box.innerHTML = `<div class="mem">${cards.map((c, k) => `<button type="button" class="mc" data-k="${k}" aria-label="Verdeckte Karte"><span class="mf">AKTE<br>${esc(M.nr)}</span><span class="mb"><i>${c.it[0]}</i><small>${c.it[1]}</small></span></button>`).join("")}</div><div class="g-stat" id="gs">Züge: 0 · Paare: 0/8</div>`;
    let open = [], moves = 0, pairs = 0, lock = false;
    box.querySelectorAll(".mc").forEach((b) => b.onclick = () => {
      if (lock || b.classList.contains("up")) return;
      b.classList.add("up"); sfx.key(); open.push(b);
      if (open.length < 2) return;
      moves++; const [a, c] = open; open = [];
      if (cards[a.dataset.k].it[1] === cards[c.dataset.k].it[1]) {
        pairs++; a.classList.add("got"); c.classList.add("got"); sfx.ok();
        if (pairs === 8) return win(`Alle 8 Beweisstücke in ${moves} Zügen gesichert.`);
      } else { lock = true; setTimeout(() => { a.classList.remove("up"); c.classList.remove("up"); lock = false; }, 850); }
      $("#gs").textContent = `Züge: ${moves} · Paare: ${pairs}/8`;
    });
  }

  // 2) Fingerabdruck-Abgleich
  function fpMake() {
    const br = []; for (let r = 0; r < 11; r++) { const n = Math.random() < 0.35 ? 0 : Math.random() < 0.6 ? 1 : 2; br.push(Array.from({ length: n }, () => Math.floor(Math.random() * 12) * 30)); }
    return { br, dot: [Math.floor(Math.random() * 11), Math.floor(Math.random() * 12) * 30] };
  }
  function fpVary(p) {
    const q = JSON.parse(JSON.stringify(p)); const r = 2 + Math.floor(Math.random() * 8);
    const m = Math.random();
    if (m < 0.4 && q.br[r].length) q.br[r][0] = (q.br[r][0] + 90 + Math.floor(Math.random() * 6) * 30) % 360;
    else if (m < 0.75) { if (q.br[r].length < 2) q.br[r].push((q.br[r][0] ?? 0) + 150); else q.br[r].pop(); }
    else q.dot = [(q.dot[0] + 3) % 11, (q.dot[1] + 120) % 360];
    return JSON.stringify(q) === JSON.stringify(p) ? fpVary(p) : q;
  }
  function fpSvg(p) {
    const cx = 50, cy = 54, pt = (rx, ry, a) => [cx + rx * Math.cos(a * Math.PI / 180), cy + ry * Math.sin(a * Math.PI / 180)];
    let d = "";
    p.br.forEach((b, r) => {
      const rx = 4 + r * 3.4, ry = rx * 1.3, gaps = [...b].sort((x, y) => x - y);
      if (!gaps.length) { d += `M${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}`; return; }
      gaps.forEach((g, k) => {
        const from = g + 14, to = (gaps[(k + 1) % gaps.length] - 14 + (k + 1 === gaps.length ? 360 : 0));
        if (to <= from) return;
        const [x1, y1] = pt(rx, ry, from), [x2, y2] = pt(rx, ry, to);
        d += `M${x1.toFixed(1)} ${y1.toFixed(1)}A${rx} ${ry} 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      });
    });
    const [dx, dy] = pt(4 + p.dot[0] * 3.4 + 1.7, (4 + p.dot[0] * 3.4 + 1.7) * 1.3, p.dot[1]);
    return `<svg viewBox="0 0 100 108" class="fp"><ellipse cx="50" cy="54" rx="40" ry="50" class="fp-bg"/><g><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="1.6" fill="currentColor"/></g></svg>`;
  }
  function fingerGame(box, win, say) {
    let round = 0, miss = 0;
    const next = () => {
      const base = fpMake(), opts = shuffle([base, fpVary(base), fpVary(base), fpVary(base)]);
      box.innerHTML = `<div class="fp-wrap"><div class="fp-target"><small>Spur vom Weinglas</small>${fpSvg(base)}</div>
        <div class="fp-opts">${opts.map((o, k) => `<button type="button" class="fp-o" data-k="${k}"><small>Kartei ${String.fromCharCode(65 + k)}</small>${fpSvg(o)}</button>`).join("")}</div></div>
        <div class="g-stat">Abgleich ${round + 1} von 3</div>`;
      box.querySelectorAll(".fp-o").forEach((b) => b.onclick = () => {
        if (opts[b.dataset.k] === base) {
          b.classList.add("hit"); sfx.ok(); round++;
          if (round === 3) return win(`Drei Treffer${miss ? `, ${miss} Fehlgriff${miss > 1 ? "e" : ""}` : " ohne Fehlgriff"}. Die Rechtsmedizin gibt die Akte frei.`);
          say("Treffer! Nächster Abdruck …"); setTimeout(next, 900);
        } else { miss++; b.classList.add("miss"); sfx.wrong(); say("Kein Treffer. Vergleicht die Lücken in den Linien und den kleinen Punkt."); }
      });
    };
    next();
  }

  // 3) Schiebepuzzle
  const PHOTO = `<rect width="300" height="300" fill="#2b2118"/><rect x="0" y="0" width="300" height="70" fill="#1b1510"/>
    <rect x="30" y="18" width="240" height="40" rx="4" fill="#5a1f1f" stroke="#c9a24a" stroke-width="3"/>
    <text x="150" y="46" text-anchor="middle" font-family="Georgia,serif" font-size="22" font-style="italic" fill="#f1d98b">Weinbar Rebstock</text>
    <rect x="0" y="70" width="300" height="230" fill="#6b4a33"/>${Array.from({ length: 12 }, (_, k) => `<line x1="0" y1="${82 + k * 19}" x2="300" y2="${82 + k * 19}" stroke="#57392a" stroke-width="2"/>`).join("")}
    <rect x="22" y="95" width="140" height="120" fill="#f2c46b" stroke="#2a1d14" stroke-width="6"/>
    <line x1="92" y1="95" x2="92" y2="215" stroke="#2a1d14" stroke-width="4"/><line x1="22" y1="155" x2="162" y2="155" stroke="#2a1d14" stroke-width="4"/>
    ${[40, 58, 110, 128].map((x) => `<rect x="${x}" y="118" width="9" height="32" rx="3" fill="#4a1420"/><rect x="${x + 2.5}" y="108" width="4" height="12" fill="#4a1420"/>`).join("")}
    <path d="M45 200 l8 -22 l8 22 z M115 200 l8 -22 l8 22z" fill="#8a2433" opacity=".8"/>
    <rect x="190" y="105" width="80" height="195" fill="#3a2416" stroke="#1d140d" stroke-width="5"/><circle cx="256" cy="205" r="5" fill="#c9a24a"/>
    <rect x="200" y="118" width="60" height="50" fill="#f2c46b" opacity=".8"/>
    <path d="M206 160 q24 -38 48 0" fill="none" stroke="#3a2416" stroke-width="3"/>
    <text x="230" y="250" text-anchor="middle" font-family="Georgia,serif" font-size="11" fill="#c9a24a">Nr. 17</text>
    <path d="M0 300 L0 285 Q150 270 300 285 L300 300Z" fill="#1b1510"/>
    <text x="288" y="292" text-anchor="end" font-family="Courier New,monospace" font-size="13" font-weight="bold" fill="#ff9a3c">'99 2 12</text>
    <text x="16" y="262" font-family="Brush Script MT,cursive" font-size="20" fill="#fff" opacity=".85">K. ♥ S.</text>`;
  function slideGame(box, win) {
    let t = [0, 1, 2, 3, 4, 5, 6, 7, 8], moves = 0;
    const nb = (e) => [e - 3, e + 3, e % 3 ? e - 1 : -1, e % 3 < 2 ? e + 1 : -1].filter((x) => x >= 0 && x < 9);
    do { let e = t.indexOf(8), prev = -1; for (let k = 0; k < 240; k++) { const c = nb(e).filter((x) => x !== prev); const n = pick(c); [t[e], t[n]] = [t[n], t[e]]; prev = e; e = n; } } while (t.every((v, k) => v === k));
    const draw = (done) => {
      box.innerHTML = `<div class="slide ${done ? "done" : ""}">${t.map((v, k) => v === 8 && !done ? `<div class="sl empty"></div>` :
        `<button type="button" class="sl" data-k="${k}" aria-label="Fototeil"><svg viewBox="${(v % 3) * 100} ${Math.floor(v / 3) * 100} 100 100">${PHOTO}</svg></button>`).join("")}</div>
        <div class="g-stat">Züge: ${moves}</div><details class="peek"><summary>Vorlage ansehen</summary><svg viewBox="0 0 300 300" class="peek-img">${PHOTO}</svg></details>`;
      if (done) return;
      box.querySelectorAll(".sl[data-k]").forEach((b) => b.onclick = () => {
        const k = +b.dataset.k, e = t.indexOf(8);
        if (!nb(e).includes(k)) return;
        [t[e], t[k]] = [t[k], t[e]]; moves++; sfx.key();
        if (t.every((v, j) => v === j)) { draw(true); return win(`Foto in ${moves} Zügen zusammengesetzt. Auf der Rückseite: „12.2.99, unser Abend. K. ♥ S.“ Konstantin hatte also eine Geliebte.`); }
        draw(false);
      });
    };
    draw(false);
  }

  // 4) Unterschiede finden
  function cellar(v) {
    const B = (on, a, b) => on ? a : b;
    return `<rect width="300" height="200" fill="#2a2420"/>
      <path d="M0 200 V60 Q75 0 150 60 Q225 0 300 60 V200Z" fill="#3b322b"/>
      ${Array.from({ length: 6 }, (_, r) => Array.from({ length: 10 }, (_, c) => `<rect x="${c * 30 + (r % 2) * 15 - 15}" y="${70 + r * 14}" width="28" height="12" fill="none" stroke="#2e2620" stroke-width="1"/>`).join("")).join("")}
      <rect x="18" y="70" width="70" height="100" fill="#4a3424" stroke="#2a1c12" stroke-width="3"/>
      ${[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => (v && r === 1 && c === 2) ? "" : `<circle cx="${32 + c * 21}" cy="${86 + r * 22}" r="7" fill="#1c0d12" stroke="#61202e" stroke-width="2"/>`).join("")).join("")}
      <ellipse cx="240" cy="160" rx="36" ry="30" fill="#6b4526" stroke="#3a2412" stroke-width="3"/><path d="M206 150 H274 M206 172 H274" stroke="#3a2412" stroke-width="4"/>
      <ellipse cx="240" cy="160" rx="10" ry="9" fill="#3a2412"/>
      <rect x="110" y="140" width="90" height="8" fill="#5a3b22"/><rect x="118" y="148" width="6" height="45" fill="#5a3b22"/><rect x="186" y="148" width="6" height="45" fill="#5a3b22"/>
      <rect x="128" y="104" width="12" height="36" rx="4" fill="#1c0d12"/><rect x="131" y="94" width="6" height="12" fill="#1c0d12"/>
      ${B(v, "", `<rect x="129" y="114" width="10" height="12" fill="#e9dcc0"/>`)}
      <path d="M152 124 h12 l-2 10 h-8z" fill="#7a1b2a" opacity=".85"/><rect x="157" y="134" width="2" height="6" fill="#ccc"/>
      <rect x="176" y="122" width="6" height="18" fill="#eee5cf"/><path d="M179 122 q-4 -6 0 -12 q4 6 0 12z" fill="#ffc35a"/>
      <circle cx="150" cy="40" r="14" fill="#d8cdb6" stroke="#4a3424" stroke-width="3"/><path d="M150 40 V30 M150 40 ${B(v, "L158 46", "L159 40")}" stroke="#222" stroke-width="2"/>
      <rect x="225" y="62" width="44" height="34" fill="#8a7350" stroke="#4a3424" stroke-width="3"/>
      ${B(v, `<path d="M229 92 l12 -16 l8 10 l6 -6 l10 12z" fill="#4c6a3a"/>`, `<path d="M229 92 l12 -16 l8 10 l6 -6 l10 12z" fill="#4c6a3a"/><circle cx="258" cy="72" r="4" fill="#f2d16b"/>`)}
      ${B(v, "", `<path d="M95 190 l6 -14 l6 14z" fill="#6b4526"/>`)}`;
  }
  function diffGame(box, win, say) {
    const D = [[74, 108], [134, 120], [156, 40], [258, 72], [101, 184]], found = new Set();
    let miss = 0;
    box.innerHTML = `<div class="diff"><div><small>Abzug A · Original</small><svg viewBox="0 0 300 200">${cellar(false)}</svg></div>
      <div><small>Abzug B · Hier antippen</small><svg viewBox="0 0 300 200" id="dB">${cellar(true)}<g id="marks"></g></svg></div></div>
      <div class="g-stat" id="gs">Gefunden: 0/5</div>`;
    const svg = $("#dB");
    svg.addEventListener("click", (e) => {
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const { x, y } = pt.matrixTransform(svg.getScreenCTM().inverse());
      const k = D.findIndex(([a, b]) => Math.hypot(a - x, b - y) < 17);
      if (k === -1 || found.has(k)) { if (k === -1) { miss++; sfx.wrong(); say(miss > 4 ? "Tipp: Achtet auf das Weinregal, das Etikett, die Uhr, das Bild an der Wand und den Boden." : "Da ist alles gleich. Sucht weiter."); } return; }
      found.add(k); sfx.ok();
      $("#marks").insertAdjacentHTML("beforeend", `<circle cx="${D[k][0]}" cy="${D[k][1]}" r="15" class="dmark"/>`);
      $("#gs").textContent = `Gefunden: ${found.size}/5`;
      if (found.size === 5) win("Alle 5 Retuschen gefunden. Und noch etwas fällt auf: Auf dem Original steht auf dem Tisch nur ein Glas. Wer hat das zweite weggeräumt?");
    });
  }

  function renderPuzzle(st) {
    if (!gameDone(st)) return renderGame(st);
    const i = C.stages.indexOf(st);
    const single = st.type === "suspects" && (st.single || st.max === 1);
    const xt = (X.types || {})[st.type];
    const textInput = () => `<form id="f" class="field" autocomplete="off">
        <input type="text" id="a" placeholder="${esc(st.placeholder || "")}" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-label="Antwort">
        <button class="btn" id="go">${esc(st.button || "Prüfen")}</button></form>`;
    let input = "", ext = false;
    if (xt) {
      try { input = xt.html(st, ctx); ext = true; } catch (e) { console.error(e); input = textInput(); }
    } else if (st.type === "text") {
      input = textInput();
    } else if (st.type === "suspects") {
      input = `<form id="f"><div class="suspects${single ? " single" : ""}" data-n="${st.suspects.length}" ${single ? 'role="radiogroup" aria-label="Verdächtige"' : ""}>${st.suspects.map((p) => `
        <button type="button" class="sus" data-id="${p.id}" aria-pressed="false">
          <div class="mug"><span>${esc(initials(p.name))}</span><i>${esc(M.nr)}</i></div>
          <div class="n">${esc(p.name)}</div><div class="r">${esc(p.role)}</div>
        </button>`).join("")}</div>
        <button class="btn big" id="go">${esc(st.button || (single ? "Festnahme anordnen" : "Anklage erheben"))}</button></form>`;
    } else if (st.type === "phone") {
      input = keypadInput();
    } else if (st.type === "interrogation") {
      input = vernUI(st);
    } else if (st.type === "arrest") {
      input = arrestUI(st);
    } else if (st.type === "code") {
      input = `<form id="f" autocomplete="off"><div class="lock">${[0, 1, 2, 3].map((k) =>
        `<input inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" aria-label="Ziffer ${k + 1}" data-k="${k}">`).join("")}</div>
        <button class="btn big" id="go">${esc(st.button || (isF1() ? "Asservatenkammer öffnen" : "Öffnen"))}</button></form>`;
    } else input = textInput();
    app.innerHTML = `
      ${i === 0 ? idCard() : ""}
      <div class="card" id="card">
        <div class="kicker"><span class="chip env">${M.papierlos ? "Ermittlung" : `Umschlag ${st.envelope}`}</span><span class="chip">Schritt ${i + 1} von ${C.stages.length}</span></div>
        <h1>${esc(st.label)}</h1>
        ${st.open ? `<p class="open-env">✉️ <b>${esc(st.open)}</b></p>` : ""}
        <p class="q">${esc(st.question)}</p>
        ${X.brief ? X.brief(st) : ""}
        ${input}
        <div class="feedback" id="fb" role="status"></div>
        <div class="hints" id="hints"></div>
      </div>
      ${X.notiz ? X.notiz(st) : ""}
      <div id="tools"></div>`;
    renderHints(st);
    syncFolder();
    renderTools(st);
    if (isF1() && (st.id === "kammer" || st.id === "taeter") && S.deadline) {
      $("#card").insertAdjacentHTML("afterbegin", `<div class="deadline">⏳ Frist des Haftrichters <b id="dl">23:12:00</b></div>`);
      const tick = () => { const el = $("#dl"); if (!el) return clearInterval(iv); const s = Math.min(23 * 3600 + 12 * 60 + Math.floor((Date.now() - S.deadline) / 1000), 23 * 3600 + 57 * 60 + 59); el.textContent = [s / 3600, (s % 3600) / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":"); };
      const iv = setInterval(tick, 1000); tick();
    }

    if (ext) { xt.wire(st, ctx, (ans) => check(st, String(ans), false)); return; }
    const getAnswer = () => {
      if ($("#a")) return $("#a").value;
      if (st.type === "suspects") return [...app.querySelectorAll(".sus[aria-pressed=true]")].map((b) => b.dataset.id).sort().join("+");
      return [...app.querySelectorAll(".lock input")].map((x) => x.value).join("");
    };
    if (st.type === "suspects") {
      app.querySelectorAll(".sus").forEach((b) => b.onclick = () => {
        const on = b.getAttribute("aria-pressed") !== "true";
        if (single) app.querySelectorAll(".sus").forEach((o) => o.setAttribute("aria-pressed", "false"));
        b.setAttribute("aria-pressed", on ? "true" : "false"); sfx.key();
      });
    }
    if (st.type === "phone") wireKeypad();
    if (st.type === "interrogation") return wireVern(st);
    if (st.type === "arrest") return wireArrest(st);
    if (st.type === "code") {
      const ins = [...app.querySelectorAll(".lock input")];
      ins.forEach((inp, k) => {
        inp.oninput = () => { inp.value = inp.value.replace(/\D/g, "").slice(-1); if (inp.value && ins[k + 1]) ins[k + 1].focus(); };
        inp.onkeydown = (e) => { if (e.key === "Backspace" && !inp.value && ins[k - 1]) ins[k - 1].focus(); };
        inp.onfocus = () => inp.select();
        inp.onpaste = (e) => { e.preventDefault(); [...e.clipboardData.getData("text").replace(/\D/g, "")].slice(0, 4).forEach((d, j) => { if (ins[j]) ins[j].value = d; }); };
      });
    }

    $("#f").onsubmit = async (e) => {
      e.preventDefault();
      await check(st, getAnswer(), false);
    };
  }

  async function check(st, ans, bySolution) {
    const fb = $("#fb");
    if (!norm(ans)) { fb.className = "feedback bad"; fb.textContent = st.type === "suspects" ? (st.single || st.max === 1 ? "Wählt eine Person aus." : "Wählt mindestens eine Person aus.") : "Bitte erst etwas eingeben."; return; }
    const s0 = S, release = lockUI(fb);
    const [res] = await Promise.all([tryUnlock(st, ans), sleep(1200)]);
    if (S !== s0) return;  // inzwischen wurde die Akte gewechselt
    if (res) {
      FULL[M.id + "/" + st.id] = res; S.ans = S.ans || {}; S.ans[st.id] = ans;
      S.solved[st.id] = res; S.reveal = st.id; S.solvedBy[st.id] = bySolution ? "tipp" : "selbst";
      if (res.final) S.end = Date.now();
      save(); siren();
      if (!res.final) granted();
      render(); return;
    }
    S.wrong++; save();
    if (st.type === "phone" && app._kpReset) { const d = $("#abd"); if (d) { d.classList.add("bad"); setTimeout(() => { d.classList.remove("bad"); app._kpReset(); }, 900); } }
    const special = st.type === "arrest" ? await arrestFb(st, ans) : (st.specials || {})[await sha(st.id + "|" + norm(ans))];
    rejected(fb, [special, await partsFb(st, ans)].filter(Boolean).join(" "), release);
  }

  // Teilweise richtig: „5 von 9 stimmen bereits“
  async function partsFb(st, ans) {
    const f = (X.partsOf || {})[st.type];
    if (!f || !st.parts || !st.parts.length) return null;
    const got = f(ans), n = st.parts.length;
    const ok = (await Promise.all(st.parts.map((h, i) => sha(`${st.id}|${i}|${got[i]}`).then((x) => x === h)))).filter(Boolean).length;
    return ok ? `Noch nicht ganz: ${ok} von ${n} ${ok === 1 ? "stimmt" : "stimmen"} bereits.` : `Davon stimmt noch nichts (0 von ${n}).`;
  }

  // Gemeinsames Verhalten beim Prüfen (Stationen und „Akte öffnen“)
  function lockUI(fb) {
    const bs = [...app.querySelectorAll("button")].filter((b) => !b.disabled);
    bs.forEach((b) => { b.disabled = true; });
    fb.className = "feedback";
    fb.innerHTML = `<span class="checking"><span class="spin"></span>${pick(["Abgleich mit der Beweisdatenbank …", "Prüfe gegen die Akte …", "Spurensicherung wertet aus …"])}</span>`;
    return () => bs.forEach((b) => { b.disabled = false; });
  }
  function granted() {
    const ov = document.createElement("div"); ov.className = "access"; ov.innerHTML = "<span>ZUGRIFF GEWÄHRT</span>";
    document.body.appendChild(ov); setTimeout(() => ov.remove(), 1400);
  }
  function rejected(fb, special, release) {
    sfx.wrong();
    fb.className = "feedback " + (special ? "hint" : "bad");
    fb.textContent = special || pick([
      "Kein Treffer in der Datenbank. Prüft eure Ermittlungen noch einmal.",
      "Negativ. Das passt nicht zur Beweislage.",
      "Zugriff verweigert. Ein guter Ermittler gibt nicht auf.",
      "Falsche Spur. Lest die Unterlagen noch einmal ganz genau.",
    ]);
    fb.scrollIntoView({ behavior: "smooth", block: "nearest" });
    const card = $("#card");
    card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
    release();
  }

  function renderHints(st) {
    hintUI($("#hints"), st.hints, () => S.hints[st.id] || 0, (n) => { S.hints[st.id] = n; save(); }, () => check(st, dec(st.solve), true));
  }
  function hintUI(box, hints, get, set, solve, head = "Hilfe aus dem Präsidium") {
    const used = Math.min(get(), hints.length), n = hints.length;
    let html = `<div class="hint-head">${head} <span>${used}/${n}</span></div>`;
    for (let k = 0; k < used; k++) {
      const last = k === n - 1;
      html += `<div class="hintbox ${last ? "solution" : ""}"><b>${last ? "Lösung" : "Tipp " + (k + 1)}:</b> ${esc(dec(hints[k]))}</div>`;
    }
    if (used === n) html += `<button type="button" class="btn big" id="solve">Lösung eintragen und weiter →</button>`;
    else html += `<button type="button" class="ghost" id="hb">${used === n - 1 ? "🗝️ Lösung anzeigen" : `🔍 Tipp ${used + 1} anfordern`}</button>`;
    box.innerHTML = html;
    const hb = $("#hb");
    if (hb) {
      let armed = false;
      hb.onclick = () => {
        if (!armed) { armed = true; hb.classList.add("armed"); hb.textContent = used === n - 1 ? "Wirklich die Lösung? Nochmal tippen" : "Sicher? Nochmal tippen"; return; }
        set(used + 1); hintUI(box, hints, get, set, solve, head);
        box.lastElementChild.previousElementSibling.scrollIntoView({ behavior: "smooth", block: "center" });
      };
    }
    const sv = $("#solve");
    if (sv) sv.onclick = solve;
  }

  // ---------- Vernehmung (Aussagen + Vorhalt) ----------
  const initials = (n) => n.replace(/(Prof|Dr)\. /g, "").split(" ").map((w) => w[0]).join("");
  const firstName = (n) => n.replace(/(Prof|Dr)\. /g, "").split(" ")[0];
  const evTag = (id) => (/^B\d+$/.test(id) ? id.slice(1) : id === "O" ? "Obd" : id);
  const evLabel = (V, id) => { const e = V.evidence.find((x) => x.id === id); return e ? e.label : id; };
  const evChips = (V, cls = "") => V.evidence.map((e) => `<button type="button" class="vr-chip ${cls}" data-e="${esc(e.id)}"><b>${esc(evTag(e.id))}</b>${esc(e.label)}</button>`).join("");
  const vernBroken = (pid) => Object.keys(S.vern || {}).some((k) => k.startsWith(pid + "|"));

  function vernUI(st) {
    const V = st.vern;
    S.vern = S.vern || {}; S.vernTried = S.vernTried || {};
    if (!S.vernT0) { S.vernT0 = Date.now(); save(); }
    return `<div class="vr" id="vr">
      <div class="vr-head"><span class="vr-rec" aria-hidden="true"><i></i>REC</span><b>Vernehmungsraum 2</b><span class="vr-ctr" id="vrc">00:00:00</span></div>
      <div class="vr-people" role="tablist" aria-label="Vorgeladene Personen">${V.persons.map((p) => `
        <button type="button" role="tab" class="vr-p" data-p="${p.id}" aria-selected="false">
          <span class="vr-mug">${esc(initials(p.name))}</span><span class="vr-n">${esc(firstName(p.name))}</span><small>${p.age} J.</small><em class="vr-lie">Lüge</em>
        </button>`).join("")}</div>
      <div class="vr-file" id="vrf" role="tabpanel"></div>
      <div class="vr-sum" id="vrs" role="status"></div>
    </div>`;
  }

  async function vernTry(st, p, i, e) {
    const pair = `${p.id}|${i}|${e}`;
    const hit = st.vern.hits[await sha("vern|" + pair)];
    if (hit) {
      const kb = await crypto.subtle.digest("SHA-256", te.encode("vernk|" + pair));
      const k = await crypto.subtle.importKey("raw", kb, "AES-GCM", false, ["decrypt"]);
      const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(hit.iv) }, k, ub64(hit.ct));
      return { hit: true, text: td.decode(pt) };
    }
    const r = st.vern.reacts[await sha("vernr|" + pair)];
    if (r) return { hit: false, text: dec(r) };
    const c = p.claims[i];
    return { hit: false, text: dec(c.else || pick(p.deflect)) };
  }

  function wireVern(st) {
    const V = st.vern;
    let cur = S.vernP && V.persons.some((p) => p.id === S.vernP) ? S.vernP : V.persons[0].id;
    let open = -1, busy = false, ready = null;
    const ctr = $("#vrc");
    const tickRec = () => { if (!$("#vrc")) return clearInterval(iv); const t = Math.floor((Date.now() - S.vernT0) / 1000); ctr.textContent = [t / 3600, (t % 3600) / 60, t % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":"); };
    const iv = setInterval(tickRec, 1000); tickRec();

    const tabs = () => app.querySelectorAll(".vr-p").forEach((b) => {
      b.setAttribute("aria-selected", b.dataset.p === cur ? "true" : "false");
      b.classList.toggle("broken", vernBroken(b.dataset.p));
      b.tabIndex = b.dataset.p === cur ? 0 : -1;
    });
    const summary = () => {
      const broken = V.persons.filter((p) => vernBroken(p.id));
      const sophieTries = Object.entries(S.vernTried).filter(([k]) => k.startsWith("SOPHIE|")).reduce((a, [, v]) => a + v.length, 0);
      let h = broken.length
        ? `<span>Der Lüge überführt:</span> ${broken.map((p) => `<b>${esc(firstName(p.name))}</b>`).join(" · ")}`
        : `<span>Noch niemand der Lüge überführt.</span>`;
      if (ready) h += `<div class="vr-done"><div class="stamp-ok">PROTOKOLL KOMPLETT</div><button type="button" class="btn big" id="vgo">📁 Protokoll an die Staatsanwaltschaft →</button></div>`;
      $("#vrs").innerHTML = h;
      const g = $("#vgo"); if (g) g.onclick = () => check(st, ready, false);
      return sophieTries;
    };
    const probe = async () => {  // Ergeben die überführten Personen die Lösung? (nur über den Schlüssel prüfbar)
      const ids = V.persons.filter((p) => vernBroken(p.id)).map((p) => p.id).sort().join("+");
      if (!ids || ids.split("+").length < 2) return;
      const s0 = S, hit = await tryUnlock(st, ids);
      if (hit && S === s0) { ready = ids; summary(); sfx.ok(); setTimeout(sfx.stamp, 200); $("#vrs").scrollIntoView({ behavior: "smooth", block: "center" }); }
    };

    const paper = () => {
      const p = V.persons.find((x) => x.id === cur);
      const tries = summary();
      $("#vrf").innerHTML = `<div class="vr-paper" data-p="${p.id}">
        <div class="vr-ph"><div><b>${esc(p.name)}</b><small>heute ${p.age} · ${esc(p.role)}</small></div><span class="vr-tag">Aussage<br>1999</span></div>
        <ol class="vr-claims">${p.claims.map((c, i) => {
          const b = S.vern[`${p.id}|${i}`];
          return `<li class="vr-c${b ? " broken" : ""}" data-i="${i}">
            <button type="button" class="vr-say" aria-expanded="false"${b ? ' aria-disabled="true"' : ""}><span class="vr-q">„${esc(c.text)}“</span>${b ? "" : `<span class="vr-act">Vorhalten ›</span>`}</button>
            ${b ? `<div class="vr-conf"><span class="vr-wst">Widerspruch!</span><small>Vorgehalten: ${esc(evLabel(V, b.e))}</small><p>${esc(b.t)}</p></div>` : ""}
          </li>`;
        }).join("")}</ol>
        ${p.id === "SOPHIE" && tries >= 3 ? `<p class="vr-note">Sophie Brandt hält jedem Vorhalt stand. Vorerst.</p>` : ""}
      </div>`;
      open = -1;
      app.querySelectorAll(".vr-say").forEach((b) => b.onclick = () => {
        const li = b.closest(".vr-c"), i = +li.dataset.i;
        if (li.classList.contains("broken") || busy) return;
        sfx.key();
        if (open === i) return closeTray();
        openTray(li, i);
      });
    };
    const closeTray = () => {
      app.querySelectorAll(".vr-tray,.vr-bub").forEach((t) => t.remove());
      app.querySelectorAll(".vr-say").forEach((b) => b.setAttribute("aria-expanded", "false"));
      app.querySelectorAll(".vr-c").forEach((l) => l.classList.remove("open"));
      open = -1;
    };
    const openTray = (li, i) => {
      closeTray(); open = i;
      const p = V.persons.find((x) => x.id === cur), key = `${p.id}|${i}`, tried = S.vernTried[key] || [];
      li.classList.add("open"); li.querySelector(".vr-say").setAttribute("aria-expanded", "true");
      li.insertAdjacentHTML("beforeend", `<div class="vr-tray"><div class="vr-tl">Was haltet ihr ${esc(firstName(p.name))} vor?</div><div class="vr-chips">${evChips(V)}</div></div>`);
      li.querySelectorAll(".vr-chip").forEach((c) => {
        if (tried.includes(c.dataset.e)) c.classList.add("tried");
        c.onclick = () => confront(li, p, i, c);
      });
      li.querySelector(".vr-tray").scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
    const bubble = (li, p, html, cls = "") => {
      li.querySelector(".vr-bub")?.remove();
      li.querySelector(".vr-tray").insertAdjacentHTML("beforebegin", `<div class="vr-bub ${cls}"><span class="vr-bm">${esc(initials(p.name))}</span><p>${html}</p></div>`);
      const bb = li.querySelector(".vr-bub"); if (bb.getBoundingClientRect().top < 60) bb.scrollIntoView({ behavior: "smooth", block: "center" });
    };
    const confront = async (li, p, i, chip) => {
      if (busy) return; busy = true;
      const e = chip.dataset.e, key = `${p.id}|${i}`;
      chip.classList.add("pressed"); sfx.key();
      li.querySelectorAll(".vr-chip").forEach((c) => c.disabled = true);
      bubble(li, p, `<span class="vr-dots"><i></i><i></i><i></i></span>`, "wait");
      const s0 = S, [res] = await Promise.all([vernTry(st, p, i, e), sleep(700)]);
      if (S !== s0) return;
      busy = false;
      if (!res.hit) {
        S.vernTried[key] = [...new Set([...(S.vernTried[key] || []), e])]; save();
        chip.classList.remove("pressed"); chip.classList.add("tried");
        li.querySelectorAll(".vr-chip").forEach((c) => c.disabled = false);
        bubble(li, p, esc(res.text));
        tone(220, 0.12, "triangle", 0.05);
        li.classList.remove("nope"); void li.offsetWidth; li.classList.add("nope");
        if (p.id === "SOPHIE" && summary() >= 3 && !app.querySelector(".vr-note")) app.querySelector(".vr-paper").insertAdjacentHTML("beforeend", `<p class="vr-note">Sophie Brandt hält jedem Vorhalt stand. Vorerst.</p>`);
        return;
      }
      const first = !vernBroken(p.id);
      S.vern[key] = { e, t: res.text }; save();
      closeTray();
      li.classList.add("broken", "hit");
      li.querySelector(".vr-act")?.remove();
      li.querySelector(".vr-say").setAttribute("aria-disabled", "true");
      li.insertAdjacentHTML("beforeend", `<div class="vr-conf"><span class="vr-wst">Widerspruch!</span><small>Vorgehalten: ${esc(evLabel(V, e))}</small><p>${esc(res.text)}</p></div>`);
      sfx.stamp(); setTimeout(sfx.ok, 250);
      const ov = document.createElement("div"); ov.className = "vr-flash"; ov.innerHTML = "<span>Widerspruch!</span>"; document.body.appendChild(ov); setTimeout(() => ov.remove(), 1300);
      const paperEl = app.querySelector(".vr-paper"); paperEl.classList.remove("jolt"); void paperEl.offsetWidth; paperEl.classList.add("jolt");
      tabs(); summary();
      if (first) await probe();
    };

    app.querySelectorAll(".vr-p").forEach((b, k, all) => {
      b.onclick = () => { if (busy) return; cur = b.dataset.p; S.vernP = cur; save(); sfx.key(); tabs(); paper(); const f = app.querySelector(".vr-paper"); f.classList.add("flip"); };
      b.onkeydown = (e) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return;
        e.preventDefault(); const n = all[(k + d + all.length) % all.length]; n.focus(); n.click();
      };
    });
    tabs(); paper(); probe();
  }

  // Protokoll der Vernehmung als Hilfsmittel für Anklage und Festnahme
  function protoTool() {
    const st = C.stages.find((s) => s.vern); if (!st) return "";
    const V = st.vern;
    const rows = V.persons.map((p) => {
      const got = p.claims.map((c, i) => [c, S.vern[`${p.id}|${i}`]]).filter(([, b]) => b);
      return `<div class="pr-p"><b>${esc(p.name)}</b>${got.length ? got.map(([c, b]) => `<p><s>„${esc(c.text)}“</s><br><small>${esc(evLabel(V, b.e))}:</small> ${esc(b.t)}</p>`).join("") : `<p class="muted">Kein Widerspruch.</p>`}</div>`;
    }).join("");
    return toolCard("🎙️", "Vernehmungsprotokoll", "Was ihr im Vernehmungsraum aufgedeckt habt", `<div class="proto">${rows}</div>`);
  }

  // ---------- Begründete Festnahme ----------
  function arrestUI(st) {
    const A = st.arrest;
    S.arrest = S.arrest || {};
    return `<form id="f" autocomplete="off" class="arrest">
      <div class="ar-step"><span>1</span>Wer war die Frau auf dem Band?</div>
      <div class="suspects single" data-n="${st.suspects.length}" role="radiogroup" aria-label="Tatverdächtige Person">${st.suspects.map((p) => `
        <button type="button" class="sus" role="radio" data-id="${p.id}" aria-pressed="${S.arrest.p === p.id}" aria-checked="${S.arrest.p === p.id}">
          <div class="mug"><span>${esc(initials(p.name))}</span><i>${esc(M.nr)}</i></div>
          <div class="n">${esc(p.name)}</div><div class="r">${esc(p.role)}</div>
        </button>`).join("")}</div>
      <div class="ar-step"><span>2</span>Drei Beweise für den Haftbefehl</div>
      <div class="warrant" id="war">
        <div class="w-head"><b>Antrag auf Erlass eines Haftbefehls</b><small>Staatsanwaltschaft Bielefeld · Az. ${esc(M.nr)} · Eilt!</small></div>
        <div class="w-who">Beschuldigt: <b id="wwho">…</b></div>
        ${A.slots.map((s, k) => `<div class="w-slot" data-s="${s.id}">
          <button type="button" class="w-btn" aria-expanded="false"><span class="w-n">${k + 1}</span><span class="w-l"><b>${esc(s.label)}</b><small>${esc(s.sub)}</small></span><span class="w-v" data-v></span></button>
        </div>`).join("")}
        <div class="w-seal" aria-hidden="true">KK 11</div>
      </div>
      <button class="btn big" id="go">⚖️ Haftbefehl beantragen</button></form>`;
  }

  function wireArrest(st) {
    const A = st.arrest;
    let openS = null;
    const upd = () => {
      const p = st.suspects.find((x) => x.id === S.arrest.p);
      $("#wwho").textContent = p ? p.name : "noch niemand ausgewählt";
      $("#wwho").classList.toggle("empty", !p);
      app.querySelectorAll(".w-slot").forEach((el) => {
        const v = S.arrest[el.dataset.s];
        el.classList.toggle("filled", !!v);
        el.querySelector("[data-v]").innerHTML = v ? `<i class="vr-chip on"><b>${esc(evTag(v))}</b>${esc(evLabel(A, v))}</i>` : `<em>Beweis wählen</em>`;
      });
    };
    const close = () => { app.querySelectorAll(".w-tray").forEach((t) => t.remove()); app.querySelectorAll(".w-btn").forEach((b) => b.setAttribute("aria-expanded", "false")); app.querySelectorAll(".w-slot").forEach((b) => b.classList.remove("open")); openS = null; };
    const openSlot = (el) => {
      close(); openS = el.dataset.s; el.classList.add("open");
      el.querySelector(".w-btn").setAttribute("aria-expanded", "true");
      const s = A.slots.find((x) => x.id === openS);
      el.insertAdjacentHTML("beforeend", `<div class="w-tray"><div class="vr-tl">${esc(s.label)}: Welches Beweismittel belegt es?</div><div class="vr-chips">${evChips(A)}</div></div>`);
      el.querySelectorAll(".vr-chip").forEach((c) => {
        if (S.arrest[openS] === c.dataset.e) c.classList.add("on");
        c.onclick = () => {
          S.arrest[openS] = c.dataset.e; save(); sfx.key(); el.classList.remove("bad", "ok");
          upd(); close();
          const nxt = [...app.querySelectorAll(".w-slot")].find((x) => !S.arrest[x.dataset.s]);
          if (nxt) openSlot(nxt); else $("#go").scrollIntoView({ behavior: "smooth", block: "nearest" });
        };
      });
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
    app.querySelectorAll(".w-btn").forEach((b) => b.onclick = () => { const el = b.closest(".w-slot"); sfx.key(); if (openS === el.dataset.s) close(); else openSlot(el); });
    app.querySelectorAll(".sus").forEach((b) => b.onclick = () => {
      app.querySelectorAll(".sus").forEach((o) => { o.setAttribute("aria-pressed", "false"); o.setAttribute("aria-checked", "false"); });
      b.setAttribute("aria-pressed", "true"); b.setAttribute("aria-checked", "true");
      S.arrest.p = b.dataset.id; save(); sfx.key(); upd();
    });
    upd();
    $("#f").onsubmit = async (e) => {
      e.preventDefault();
      const fb = $("#fb");
      if (!S.arrest.p) { fb.className = "feedback bad"; fb.textContent = "Wählt zuerst die Person aus, die ihr festnehmen wollt."; return; }
      const miss = A.slots.filter((s) => !S.arrest[s.id]);
      if (miss.length) { fb.className = "feedback bad"; fb.textContent = `Die Staatsanwältin braucht alle drei Beweise. Es fehlt: ${miss.map((s) => s.label).join(", ")}.`; openSlot(app.querySelector(`.w-slot[data-s="${miss[0].id}"]`)); return; }
      close();
      await check(st, [S.arrest.p, ...A.slots.map((s) => S.arrest[s.id])].join("+"), false);
    };
  }

  // Rückmeldung bei falscher Festnahme: falsche Person (Spezialtext) oder welches Beweisfeld nicht trägt
  async function arrestFb(st, ans) {
    const [p, ...ev] = norm(ans).split("+");
    const sp = st.specials[await sha(st.id + "|" + p)];
    if (sp) return sp;
    if ((await sha(`${st.id}|person|${p}`)) !== st.arrest.pk) return null;
    const bad = [];
    for (const [k, s] of st.arrest.slots.entries()) {
      const ok = s.ok.includes(await sha(`${st.id}|${s.id}|${ev[k]}`));
      const el = app.querySelector(`.w-slot[data-s="${s.id}"]`);
      if (el) { el.classList.toggle("bad", !ok); el.classList.toggle("ok", ok); }
      if (!ok) bad.push(dec(s.bad));
    }
    return bad.length ? `Die Person stimmt, aber der Antrag hält noch nicht. ${bad.join(" ")}` : null;
  }

  // ---------- Hilfsmittel je Abschnitt ----------
  const AL = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  function toolCard(icon, title, sub, body) {
    return `<details class="tool" open><summary><span class="t-ic">${icon}</span><span><b>${title}</b><small>${sub}</small></span></summary><div class="t-body">${body}</div></details>`;
  }
  function notesTool(st) {
    S.notes = S.notes || {};
    return toolCard("📝", "Notizblock", "Wird auf diesem Gerät gespeichert",
      `<textarea class="notes" id="notes" rows="4" placeholder="Eure Notizen zu diesem Abschnitt …">${esc(S.notes[st.id] || "")}</textarea>`);
  }
  function renderTools(st) {
    const box = $("#tools");
    if (!box) return;
    let html = "";
    const f1 = isF1();
    const xs = (st.tools || []).map((t) => ({ t, x: (X.tools || {})[t.type] })).filter(({ x }) => x);
    if (f1) {
      if (st.id === "obduktion") html += wheelTool();
      if (st.id === "brief") html += stencilTool();
      if (st.id === "taeter" && S.solved.kammer && S.solved.kammer.tape) html += tapeTool(S.solved.kammer.tape);
      if (st.id === "anklage" || st.id === "taeter") html += timelineTool();
      if (st.id === "kammer") html += bogenTool();
    }
    xs.forEach((o) => {
      try { const card = toolCard(o.t.icon || "🔎", o.t.title, o.t.sub || "", o.x.html(o.t, st, ctx)); html += o.t.open === false ? card.replace(" open>", ">") : card; o.ok = true; } catch (e) { console.error(e); }
    });
    if (st.id !== "zugang") html += notesTool(st);
    box.innerHTML = html ? `<div class="tools-head">🧰 Hilfsmittel der Spurensicherung</div>${html}` : "";
    const n = $("#notes");
    if (n) n.oninput = () => { S.notes[st.id] = n.value; save(); };
    xs.forEach((o) => { if (o.ok && o.x.wire) try { o.x.wire(o.t, st, ctx); } catch (e) { console.error(e); } });
    if (!f1) return;
    if (st.id === "obduktion") wireWheel();
    if (st.id === "brief") wireStencilDrag();
    if (st.id === "anklage" || st.id === "taeter") { wireTimeline(); if (S.solved.mobilbox && S.solved.mobilbox.voice) wireAb("abt", "mobilbox"); }
    if (st.id === "taeter" && S.solved.kammer && S.solved.kammer.tape) wireTapeTool(S.solved.kammer.tape);
    if (st.id === "kammer") wireBogen();
  }

  // Chiffrierscheibe
  function ringSvg(r1, r2, fs, cls) {
    return AL.split("").map((c, i) => {
      const a = (i / 26) * 2 * Math.PI - Math.PI / 2, a0 = a - Math.PI / 26, rm = (r1 + r2) / 2;
      const x = 100 + rm * Math.cos(a), y = 100 + rm * Math.sin(a);
      return `<line x1="${100 + r2 * Math.cos(a0)}" y1="${100 + r2 * Math.sin(a0)}" x2="${100 + r1 * Math.cos(a0)}" y2="${100 + r1 * Math.sin(a0)}" class="sep"/>` +
        `<text x="${x}" y="${y}" class="${cls}" font-size="${fs}" transform="rotate(${(a * 180) / Math.PI + 90} ${x} ${y})" text-anchor="middle" dominant-baseline="central">${c}</text>`;
    }).join("");
  }
  function wheelTool() {
    S.wheel = S.wheel || 0;
    return toolCard("🎯", "Chiffrierscheibe", "Dreht die innere Scheibe. Außen: Geheimtext, innen: Klartext",
      `<div class="wheel-wrap"><svg viewBox="0 0 200 200" class="wheel">
        <circle cx="100" cy="100" r="97" class="outer-bg"/>${ringSvg(97, 76, 11, "o")}
        <g id="inner" style="transform-origin:100px 100px"><circle cx="100" cy="100" r="74" class="inner-bg"/>${ringSvg(74, 55, 10, "i")}</g>
        <circle cx="100" cy="100" r="53" class="hub"/>
        <path d="M100 2 L95 -6 L105 -6 Z" class="mark"/>
        <text x="100" y="96" class="hubt" text-anchor="middle">Inneres A</text><text x="100" y="110" class="hubt big" text-anchor="middle" id="wk">unter A</text>
      </svg>
      <div class="wheel-btns"><button type="button" class="ghost" id="wl">◀</button><button type="button" class="ghost" id="wr">▶</button></div></div>
      <label class="t-lab">Übersetzer: Geheimtext eintippen, Klartext erscheint mit der aktuellen Einstellung</label>
      <input type="text" id="wt" class="w-in" placeholder="z. B. SFGHS" autocapitalize="characters" autocorrect="off" spellcheck="false">
      <div class="w-out" id="wo">…</div>`);
  }
  function wireWheel() {
    const upd = () => {
      const k = ((S.wheel % 26) + 26) % 26;
      $("#inner").style.transform = `rotate(${(S.wheel * 360) / 26}deg)`;
      $("#wk").textContent = "unter " + AL[k];
      const v = norm($("#wt").value).replace(/[^A-Z]/g, "");
      const raw = $("#wt").value.toUpperCase();
      $("#wo").textContent = v ? [...raw].map((c) => { const i = AL.indexOf(c); return i < 0 ? c : AL[(i - k + 26) % 26]; }).join("") : "…";
    };
    $("#wl").onclick = () => { S.wheel--; save(); sfx.key(); upd(); };
    $("#wr").onclick = () => { S.wheel++; save(); sfx.key(); upd(); };
    $("#wt").oninput = upd;
    upd();
  }

  // Lochschablone
  const corners = (W, H, c) => [[1.2, 1.2, 1, 1], [W - 1.2, 1.2, -1, 1], [1.2, H - 1.2, 1, -1], [W - 1.2, H - 1.2, -1, -1]]
    .map(([x, y, sx, sy]) => `<path d="M${x} ${y + sy * 5}V${y}H${x + sx * 5}" fill="none" stroke="${c}" stroke-width=".7"/>`).join("");
  function stencilTool() {
    const t = S.solved.obduktion && S.solved.obduktion.letterTool;
    if (!t) return "";
    const W = 54 * t.cw + 8, H = t.lines.length * t.lh + 6;
    const lines = t.lines.map((l, r) => `<text x="4" y="${3 + r * t.lh + t.fs * 0.78 + 1.3}" font-size="${t.fs}" textLength="${l.length ? (l.length * t.cw).toFixed(2) : 0}" lengthAdjust="spacingAndGlyphs" xml:space="preserve">${esc(l)}</text>`).join("");
    const holes = t.wins.map((w) => `M${(4 + w.col * t.cw - 1).toFixed(2)} ${(3 + w.row * t.lh + 0.4).toFixed(2)}h${(w.len * t.cw + 2).toFixed(2)}v${(t.lh - 1.2).toFixed(2)}h-${(w.len * t.cw + 2).toFixed(2)}z`).join("");
    return toolCard("🕳️", "Digitale Lochschablone", "Das Blatt aus dem Geheimfach, eingescannt. Mit dem Finger auf den Brief ziehen.",
      `<div class="stencil"><svg viewBox="0 0 ${W} ${H}" class="letter-svg">
        <rect width="${W}" height="${H}" fill="#fffdf8"/>${lines}${corners(W, H, "#1d1a15")}
        <g id="grille" class="grille"><path d="M0 0H${W}V${H}H0Z ${holes}" fill-rule="evenodd" class="g-fill"/>${corners(W, H, "#e0453a")}<text x="${W - 11}" y="13" font-size="9" fill="#e0453a" text-anchor="middle">♥</text>${t.wins.map((w) => `<rect x="${(4 + w.col * t.cw - 1).toFixed(2)}" y="${(3 + w.row * t.lh + 0.4).toFixed(2)}" width="${(w.len * t.cw + 2).toFixed(2)}" height="${(t.lh - 1.2).toFixed(2)}" class="g-hole"/>`).join("")}</g>
      </svg></div>
      <p class="t-lab" id="gst">Zieht die Schablone über den Brief, bis die roten Eckwinkel auf den schwarzen liegen.</p>
      <div class="nudge"><button type="button" class="ghost" data-nudge="-1,0" aria-label="links">◀</button><button type="button" class="ghost" data-nudge="0,-1" aria-label="hoch">▲</button><button type="button" class="ghost" data-nudge="0,1" aria-label="runter">▼</button><button type="button" class="ghost" data-nudge="1,0" aria-label="rechts">▶</button><button type="button" class="ghost" id="grot" aria-label="Schablone drehen">⟳ Drehen</button></div>`);
  }
  function wireStencil() {
    const b = $("#gt"); if (!b) return;
    b.onclick = () => {
      const g = $("#grille"), on = g.classList.toggle("on");
      b.textContent = on ? "Schablone abnehmen" : "Schablone auflegen";
      sfx.key();
    };
  }

  // Zeitleiste
  const PEOPLE = [
    ["HELENA", "Helena Adler", "Stadttheater, „Vorstellung bis kurz vor 23 Uhr“", 18, 22.9],
    ["SOPHIE", "Sophie Brandt", "Weinbar, „den ganzen Abend“", 18, 24],
    ["KESSLER", "Richard Kessler", "Düsseldorf, Geschäftsessen + Hotel", 18, 24],
    ["JONAS", "Jonas Adler", "Autofahrt nach Frankfurt", 20.58, 24],
    ["WENDT", "Dr. Paul Wendt", "Hausbesuch 21:45–23:30 Uhr", 21.75, 23.5],
  ];
  function timelineTool() {
    S.tl = S.tl || {};
    const x = (h) => ((h - 18) / 6) * 100;
    const rows = PEOPLE.map(([id, n, claim, a, b]) => `
      <div class="tl-row">
        <div class="tl-name">${n}<small>${claim}</small></div>
        <div class="tl-track"><div class="tl-bar" data-id="${id}" style="left:${x(a)}%;width:${x(b) - x(a)}%"></div></div>
        <button type="button" class="tl-st" data-id="${id}"></button>
      </div>`).join("");
    return toolCard("🕰️", "Zeitleiste der Tatnacht", "Behauptete Alibis. Tippt rechts: ? → hält → widerlegt",
      `<div class="tl" style="--c0:${x(22.5)}%;--cw:${x(23.25) - x(22.5)}%">
        <div class="tl-axis"><span></span><div class="tl-track">${[18, 19, 20, 21, 22, 23, 24].map((h) => `<i style="left:${x(h)}%">${h}</i>`).join("")}<div class="tl-crime" style="left:${x(22.5)}%;width:${x(23.25) - x(22.5)}%"><span>Tatzeit</span></div></div><span></span></div>
        ${rows}
        <p class="tl-cap">Rot markiert: Tatzeit laut Obduktion, 22:30 bis 23:15 Uhr</p>
      </div>`);
  }
  function wireTimeline() {
    const lab = { "": "?", ok: "hält ✓", no: "widerlegt ✗" };
    const upd = () => app.querySelectorAll(".tl-st").forEach((b) => {
      const v = S.tl[b.dataset.id] || ""; b.textContent = lab[v]; b.className = "tl-st " + v;
      app.querySelector(`.tl-bar[data-id="${b.dataset.id}"]`).className = "tl-bar " + v;
    });
    app.querySelectorAll(".tl-st").forEach((b) => b.onclick = () => {
      const v = S.tl[b.dataset.id] || ""; S.tl[b.dataset.id] = v === "" ? "ok" : v === "ok" ? "no" : ""; save(); sfx.key(); upd();
    });
    upd();
  }

  // Digitaler Ermittlungsbogen
  function bogenTool() {
    const d = {};
    C.stages.forEach((s) => { const p = S.solved[s.id]; if (p && p.digit) d[p.digit.pos] = p.digit.val; });
    const lies = Object.values(S.tl || {}).filter((v) => v === "no").length;
    return toolCard("📋", "Ermittlungsbogen", "Was ihr bisher gesichert habt",
      `<div class="bogen">${[1, 2, 3, 4].map((k) => `<div class="b-cell ${d[k] ? "got" : ""}"><b>${d[k] || "?"}</b><span>Ziffer ${k}<br>${["Obduktion", "Brief", "Aussagen", "Gläser"][k - 1]}</span></div>`).join("")}</div>
      <p class="t-lab">Angeklagt: <b>Helena Adler, Dr. Paul Wendt</b>${lies ? ` · In eurer Zeitleiste als widerlegt markiert: <b>${lies}</b>` : ""}</p>
      <button type="button" class="ghost" id="bfill">Ziffer 1 und 2 ins Schloss übernehmen</button>`);
  }
  function wireBogen() {
    const b = $("#bfill"); if (!b) return;
    b.onclick = () => {
      const ins = [...app.querySelectorAll(".lock input")];
      C.stages.forEach((s) => { const p = S.solved[s.id]; if (p && p.digit && ins[p.digit.pos - 1]) ins[p.digit.pos - 1].value = p.digit.val; });
      ins[2].focus(); sfx.key();
    };
  }

  // Tonaufnahme einer Freigabe über den Abspieler aus ext.js. Die Tondaten kommen erst bei Bedarf aus full().
  const hasAudio = (p) => p.audio && typeof p.audio === "object" && X.player;
  const audioHtml = (p, id) => (hasAudio(p) ? X.player(p.audio, id, ctx) : "");
  const audioWire = (p, id, sid) => { if (hasAudio(p) && X.wirePlayer) X.wirePlayer(id, async () => ((await full(sid)) || {}).audio, ctx); };

  function renderReveal(st) {
    const p = S.solved[st.id];
    app.innerHTML = `
      <div class="reveal">
        <div class="stamp">FREIGEGEBEN</div>
        <h1>${esc(p.title)}</h1>
        ${fill(p.html)}
        ${p.next ? `<div class="next">${p.next}</div>` : ""}
      </div>
      ${audioHtml(p, "aur")}
      ${p.voice ? abPlayer(p.voice, "abr") : ""}
      ${p.pin ? `<p class="muted center">📌 Neue Erkenntnis an der Ermittlungswand: <b>${esc(p.pin.title)}</b></p>` : ""}
      <div style="margin-top:12px"><button class="btn big" id="cont">Weiter ermitteln →</button></div>`;
    $("#cont").onclick = () => { stopAll(); S.reveal = null; if (isF1() && st.id === "anklage" && !S.deadline) S.deadline = Date.now(); save(); render(); };
    if (p.voice) wireAb("abr", st.id);
    audioWire(p, "aur", st.id);
    setTimeout(sfx.stamp, 350);
    typeIn(app.querySelector(".reveal"));
  }

  function stats() {
    const hints = Object.values(S.hints).reduce((a, b) => a + b, 0), skips = Object.values(S.games || {}).filter((v) => v === "skip").length, used = hints + skips;
    const self = C.stages.filter((s) => S.solvedBy[s.id] !== "tipp").length;
    const dur = (S.end || Date.now()) - S.start;
    const rank = used === 0 && S.wrong <= 3 ? "Legende des KK 11 🏅"
      : used <= Math.round(C.stages.length * 4 / 9) && self === C.stages.length ? "Erste Kriminalhauptkommissare 🕵️"
      : self >= (isF1() ? 4 : Math.ceil(C.stages.length * 0.55)) ? "Spürnasen mit Ausdauer 🔎"
      : "Hartnäckige Ermittler, Fall trotzdem gelöst 👏";
    return { hints, skips, dur, rank, self };
  }

  function giftHtml(p, g) {
    return `<div class="ticket">
        <div class="main">
          <div class="ad">Euer nächster Einsatz</div>
          <div class="show">${g.show}</div>
          <div class="who">${g.artists}</div>
          <div class="row"><i>📅</i><b>${g.date}</b></div>
          <div class="row"><i>🕗</i>${g.time}</div>
          <div class="row"><i>📍</i>${g.place}</div>
          <div class="row"><i>💺</i><b>${g.seats}</b></div>
        </div>
        <div class="stub"><span>ZUTRITT · 2 PERSONEN</span></div>
      </div>
      <div class="reveal">${fill(g.text)}<div class="next">${p.next}</div></div>
      <div class="realticket">
        <div class="rt-head">🎟️ Asservat: eure Eintrittskarten</div>
        <img src="${g.ticketImg}" alt="Eure Tickets: Block C, Reihe 2, Plätze 15 und 16" id="tix">
        <p class="muted">${esc(g.ticketNote)}</p>
      </div>`;
  }

  function renderFinal() {
    const fin = C.stages[C.stages.length - 1];
    const p = S.solved[fin.id];
    const g = p.gift;
    const st = stats();
    app.innerHTML = `
      <div class="solved"><div class="big-stamp">FALL GELÖST</div></div>
      <div class="reveal" style="margin-top:22px">
        <h1>${esc(p.title)}</h1>
        ${fill(p.html)}
      </div>
      ${g ? giftHtml(p, g) : `${audioHtml(p, "auf")}
      ${p.next ? `<div class="reveal"><div class="next">${fill(p.next)}</div></div>` : ""}
      ${X.finale ? X.finale(p, { ...st, wrong: S.wrong, time: fmtTime(st.dur) }, ctx) || "" : ""}`}
      <div class="stats">
        <div class="stat"><b>${fmtTime(st.dur)}</b><span>Ermittlungszeit</span></div>
        <div class="stat"><b>${st.hints}</b><span>Tipps genutzt</span></div>
        ${st.skips ? `<div class="stat"><b>${st.skips}</b><span>${st.skips === 1 ? "Spiel" : "Spiele"} übersprungen</span></div>` : ""}
        <div class="stat"><b>${S.wrong}</b><span>Fehlversuche</span></div>
      </div>
      <p class="rank">Rang: ${st.rank}</p>
      <button class="ghost big" id="cert" type="button">📜 Ermittler-Urkunde anzeigen</button>
      <button class="btn big new-case" id="newc" type="button">🗄️ Neue Akte öffnen</button>`;
    $("#newc").onclick = toHub;
    if (!g) { audioWire(p, "auf", fin.id); if (X.wireFinale) X.wireFinale(p, ctx); }
    if (g) $("#tix").onclick = () => {
      const o = document.createElement("div");
      o.className = "zoom-wrap";
      o.innerHTML = `<button class="ghost zoom-x" type="button">Schließen ✕</button><div class="zoom-scroll"><img src="${g.ticketImg}" alt="Tickets groß"></div>`;
      document.body.appendChild(o); document.body.style.overflow = "hidden";
      const close = () => { o.remove(); document.body.style.overflow = ""; };
      o.querySelector(".zoom-x").onclick = close;
    };
    setTimeout(sfx.stamp, 250);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const cols = ["#e2a93b", "#f3cf7a", "#c8332b", "#efe6d2", "#4a7bd0"];
      for (let k = 0; k < 70; k++) {
        const s = document.createElement("i"); s.className = "spark";
        s.style.cssText = `left:${Math.random() * 100}vw;background:${pick(cols)};--dx:${(Math.random() - .5) * 160}px;--rot:${Math.random() * 900 - 450}deg;animation-duration:${2.6 + Math.random() * 2.4}s;animation-delay:${Math.random() * 1.2}s`;
        document.body.appendChild(s); setTimeout(() => s.remove(), 6000);
      }
    }
    $("#cert").onclick = showCert;
  }

  function showCert() {
    const st = stats();
    const o = document.createElement("div");
    o.className = "cert-wrap";
    o.innerHTML = `<div class="cert">
      <div class="cert-badge">★</div>
      <div class="cert-org">Polizeipräsidium Bielefeld · Kriminalkommissariat 11</div>
      <h2>Urkunde</h2>
      <p>Hiermit wird bestätigt, dass</p>
      <div class="cert-name">${esc(S.names)}</div>
      <p>${(M.certLine || `die <b>Akte ${esc(M.nr)} – „${esc(M.title)}“</b><br>am {DATUM} nach {DAUER} Ermittlungsarbeit aufgeklärt haben.`).replaceAll("{DATUM}", today()).replaceAll("{DAUER}", fmtTime(st.dur)).replaceAll("{JAHRE}", M.years || "")}</p>
      <p class="cert-rank">${st.rank}</p>
      <div class="cert-sign"><span>Kriminalhauptkommissare</span><span class="sig">${C.khk || ""}</span></div>
      <div class="cert-btns">${M.papierlos ? "" : `<button class="btn" id="cp" type="button">Drucken</button>`}<button class="ghost" id="cc" type="button">Schließen</button></div>
    </div>`;
    document.body.appendChild(o);
    o.querySelector("#cc").onclick = () => o.remove();
    const cp = o.querySelector("#cp"); if (cp) cp.onclick = () => window.print();
    o.onclick = (e) => { if (e.target === o) o.remove(); };
  }

  setInterval(() => {
    $("#clock").textContent = C && S.start ? (S.end ? "Ermittlungsdauer " : "Ermittlung läuft seit ") + fmtTime((S.end || Date.now()) - S.start) : "";
  }, 1000);

  // ---------- Einstellungen: Design, Ton, Neustart ----------
  const mqLight = matchMedia("(prefers-color-scheme: light)");
  const themePref = () => { try { return localStorage.getItem(THEME_KEY) || "dark"; } catch { return "dark"; } };
  function applyTheme(pref = themePref(), animate = false) {
    const d = document.documentElement, t = pref === "auto" ? (mqLight.matches ? "light" : "dark") : pref === "light" ? "light" : "dark";
    if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) { d.classList.add("theme-anim"); clearTimeout(applyTheme.t); applyTheme.t = setTimeout(() => d.classList.remove("theme-anim"), 450); }
    d.setAttribute("data-theme", t); d.setAttribute("data-theme-pref", pref);
    const m = $('meta[name="theme-color"]'); if (m) m.setAttribute("content", t === "light" ? "#efe7d6" : "#0e1116");
    document.querySelectorAll("[data-theme-opt]").forEach((b) => { const on = b.dataset.themeOpt === pref; b.setAttribute("aria-checked", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; });
    requestAnimationFrame(drawString);
  }
  mqLight.addEventListener?.("change", () => { if (themePref() === "auto") applyTheme("auto", true); });

  function wireSettings() {
    const btn = $("#cfg"), panel = $("#cfg-panel"), sheet = panel && panel.querySelector(".cfg-sheet");
    if (!btn || !panel) return;
    const confirmBox = $("#cfg-confirm"), resetBtn = $("#cfg-reset");
    const disarm = () => { confirmBox.hidden = true; resetBtn.hidden = false; };
    const focusables = () => [...sheet.querySelectorAll("button:not([hidden]):not([disabled])")].filter((b) => b.offsetParent !== null && b.tabIndex !== -1);
    let hideT = null;
    const files = () => {
      const list = begun();
      $("#cfg-cases").innerHTML = list.length ? caseBtns(list) : `<p class="cfg-sub">Auf diesem Gerät ist noch keine Akte geöffnet.</p>`;
      $("#cfg-cases").querySelectorAll("[data-case]").forEach((b) => { b.onclick = () => { close(); switchTo(b.dataset.case); }; });
      $("#cfg-new").hidden = !C;
      $("#cfg-reset-sec").hidden = !C;
    };
    $("#cfg-new").onclick = () => { close(false); toHub(); };
    const isOpen = () => !panel.hidden && panel.classList.contains("in");
    const open = () => {
      if (isOpen()) return;
      clearTimeout(hideT); disarm(); files(); applyTheme(); syncSoundBtn();
      panel.hidden = false; btn.setAttribute("aria-expanded", "true");
      requestAnimationFrame(() => { panel.classList.add("in"); (sheet.querySelector('[data-theme-opt][aria-checked="true"]') || $("#cfg-x")).focus({ preventScroll: true }); });
      sfx.key();
    };
    const close = (refocus = true) => {
      if (!isOpen()) return;
      panel.classList.remove("in"); btn.setAttribute("aria-expanded", "false");
      hideT = setTimeout(() => { panel.hidden = true; disarm(); }, 220);
      if (refocus) btn.focus({ preventScroll: true });
    };
    btn.onclick = () => (isOpen() ? close() : open());
    $("#cfg-x").onclick = () => close();
    panel.addEventListener("click", (e) => { if (e.target === panel) close(false); });
    document.addEventListener("keydown", (e) => {
      if (!isOpen()) return;
      if (e.key === "Escape") { e.preventDefault(); return close(); }
      if (e.key === "Tab") {
        const f = focusables(); if (!f.length) return;
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    // Design
    const opts = [...panel.querySelectorAll("[data-theme-opt]")];
    opts.forEach((b, k) => {
      b.onclick = () => { try { localStorage.setItem(THEME_KEY, b.dataset.themeOpt); } catch { /* privat */ } applyTheme(b.dataset.themeOpt, true); sfx.key(); };
      b.onkeydown = (e) => {
        const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!d) return; e.preventDefault(); const n = opts[(k + d + opts.length) % opts.length]; n.focus(); n.click();
      };
    });
    // Ton
    $("#cfg-snd").onclick = () => setSound(!soundOn());
    // Neustart, zweistufig
    resetBtn.onclick = () => { resetBtn.hidden = true; confirmBox.hidden = false; $("#cfg-cancel").focus(); confirmBox.scrollIntoView({ block: "end" }); sfx.wrong(); };
    $("#cfg-cancel").onclick = () => { disarm(); resetBtn.focus(); };
    $("#cfg-yes").onclick = async () => {
      const y = $("#cfg-yes"); y.disabled = true; $("#cfg-cancel").disabled = true; y.textContent = "Akte wird geschlossen …";
      RESETTING = true; stopAll();
      try { wipe(M.id); sessionStorage.clear(); } catch { /* egal */ }
      // Neueste Dateien am Browser-Cache vorbei holen, dann frisch laden
      const urls = [location.pathname, "index.html", ...[...document.querySelectorAll("script[src],link[rel=stylesheet]")].map((el) => el.src || el.href).filter((u) => u.startsWith(location.origin))];
      await Promise.race([Promise.all(urls.map((u) => fetch(u, { cache: "reload" }).catch(() => null))), sleep(4000)]);
      location.replace(location.pathname + "?v=" + Date.now());
    };
  }

  // Schnittstelle für ext.js. S und C zeigen immer auf den aktiven Fall.
  const ctx = {
    get S() { return S; }, get C() { return C; },
    save, sfx, tone, noise, ac, esc, dec, sha, norm, sleep, pick, shuffle, app, $, toolCard, full, exclusive, STOPS, soundOn,
  };

  applyTheme();
  wireSettings();
  syncSoundBtn();
  $("#snd").onclick = () => setSound(!soundOn());
  // Letzten Fall wieder aufnehmen, sonst Zentrale
  const wake = async () => { if (aktiv && !Z.open && !(await resume(aktiv.id))) Z.open = true; };
  Promise.all([boot(), wake()]).then(() => render(false));
})();
