(() => {
  "use strict";
  const C = window.CASE;
  const KEY = "akte-0214-99";
  const $ = (s, el = document) => el.querySelector(s);
  const app = $("#app");
  const te = new TextEncoder(), td = new TextDecoder();

  if (new URLSearchParams(location.search).has("reset")) {
    localStorage.removeItem(KEY);
    sessionStorage.clear();
    history.replaceState(null, "", location.pathname);
  }

  let S = load();
  function load() {
    try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch { return fresh(); }
  }
  function fresh() { return { names: null, start: null, end: null, solved: {}, hints: {}, wrong: 0, reveal: null, solvedBy: {} }; }
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fill = (html) => html.replaceAll("{NAMEN}", S.names ? esc(S.names) : "Sonderermittler");
  const norm = (s) => String(s).toUpperCase()
    .replace(/Ä/g, "AE").replace(/Ö/g, "OE").replace(/Ü/g, "UE").replace(/ß/g, "SS")
    .replace(/[^A-Z0-9+]/g, "");
  const ub64 = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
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
  function syncSoundBtn() { const b = $("#snd"); if (b) { b.textContent = soundOn() ? "🔊" : "🔇"; b.setAttribute("aria-label", soundOn() ? "Ton aus" : "Ton an"); } }

  async function sha(s) {
    const h = await crypto.subtle.digest("SHA-256", te.encode(s));
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  async function tryUnlock(stage, answer) {
    const a = norm(answer);
    if (!a) return null;
    const base = await crypto.subtle.importKey("raw", te.encode(a), "PBKDF2", false, ["deriveKey"]);
    for (const w of stage.wraps) {
      try {
        const k = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: ub64(w.salt), iterations: C.iter, hash: "SHA-256" },
          base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
        const raw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(w.iv) }, k, ub64(w.ct));
        const ck = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
        const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(stage.content.iv) }, ck, ub64(stage.content.ct));
        return JSON.parse(td.decode(pt));
      } catch { /* falsches Kennwort */ }
    }
    return null;
  }

  const current = () => C.stages.findIndex((s) => !S.solved[s.id]);
  const fmtTime = (ms) => {
    const m = Math.max(0, Math.floor(ms / 60000)), h = Math.floor(m / 60);
    return h ? `${h} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`;
  };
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
    const lines = [
      "POLIZEI NRW · INPOL-Terminal 4.2",
      "Verbindung zum Polizeipräsidium Bielefeld … OK",
      "Lade Akte 0214/99 „Tod im Weinkeller“ …",
      "Status: WIEDERAUFNAHME angeordnet",
      "Freigabe für Sonderermittler … ausstehend",
    ];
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
      for (const ch of l) { if (skip) break; p.textContent += ch; await sleep(18); }
      if (skip) break;
      await sleep(260);
    }
    if (!skip) await sleep(500);
    o.classList.add("out");
    await sleep(400);
    o.remove();
  }

  // ---------- Rendering ----------
  function render(scroll = true) {
    renderProgress();
    renderWall();
    renderArchive();
    if (scroll) window.scrollTo({ top: 0, behavior: "smooth" });
    if (!S.names) return renderStart();
    if (S.reveal) {
      const st = C.stages.find((s) => s.id === S.reveal);
      if (S.solved[st.id].final) return renderFinal();
      return renderReveal(st);
    }
    const i = current();
    if (i === -1) return renderFinal();
    renderPuzzle(C.stages[i]);
  }

  function renderProgress() {
    const i = current();
    $("#progress").innerHTML = C.stages.map((s, k) =>
      `<div class="tab ${S.solved[s.id] ? "done" : k === i && S.names ? "now" : ""}" title="${esc(s.label)}"></div>`).join("");
  }

  function renderWall() {
    const pins = C.stages.filter((s) => S.solved[s.id] && S.solved[s.id].pin).map((s) => S.solved[s.id].pin);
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
    const done = C.stages.filter((s) => S.solved[s.id] && s.id !== S.reveal && !S.solved[s.id].final);
    $("#archive").hidden = done.length === 0;
    $("#archive-list").innerHTML = done.map((s) => {
      const p = S.solved[s.id];
      return `<details><summary>Umschlag ${s.envelope} · ${esc(p.title)}</summary><div class="body">${fill(p.html)}</div></details>`;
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
          <div class="id-meta">KK 11 · Ungelöste Fälle · seit ${new Date(S.start).toLocaleDateString("de-DE")}</div>
          <div class="id-meta">Zuständig für: Akte 0214/99</div>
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
          <input type="text" class="names" id="n" placeholder="Eure Vornamen, z. B. Anna & Thomas" maxlength="60" required aria-label="Eure Namen" style="width:100%">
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
          <li>📨 Öffnet jeden Umschlag erst, wenn das Portal es euch sagt.</li>
          <li>✂️ Legt Schere und Stift bereit.</li>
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
        setTimeout(render, 900);
      }, 1400);
    };
    fp.addEventListener("pointerdown", startScan);
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => fp.addEventListener(ev, () => { if (!done && fp.classList.contains("scanning")) { stop(); stx.textContent = "Zu kurz. Finger gedrückt halten, bis der Ring voll ist."; } }));
    fp.addEventListener("keydown", (e) => { if (e.repeat) return; if (e.key === "Enter" || e.key === " ") startScan(e); });
    fp.addEventListener("keyup", () => stop());
    $("#f").onsubmit = (e) => { e.preventDefault(); fp.focus(); };
  }

  function renderPuzzle(st) {
    const i = C.stages.indexOf(st);
    let input = "";
    if (st.type === "text") {
      input = `<form id="f" class="field" autocomplete="off">
        <input type="text" id="a" placeholder="${esc(st.placeholder)}" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-label="Antwort">
        <button class="btn" id="go">Prüfen</button></form>`;
    } else if (st.type === "suspects") {
      input = `<form id="f"><div class="suspects">${st.suspects.map((p) => `
        <button type="button" class="sus" data-id="${p.id}" aria-pressed="false">
          <div class="mug"><span>${p.name.replace("Dr. ", "").split(" ").map((w) => w[0]).join("")}</span><i>0214/99</i></div>
          <div class="n">${esc(p.name)}</div><div class="r">${esc(p.role)}</div>
        </button>`).join("")}</div>
        <button class="btn big" id="go">Anklage erheben</button></form>`;
    } else {
      input = `<form id="f" autocomplete="off"><div class="lock">${[0, 1, 2, 3].map((k) =>
        `<input inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" aria-label="Ziffer ${k + 1}" data-k="${k}">`).join("")}</div>
        <button class="btn big" id="go">Asservatenkammer öffnen</button></form>`;
    }
    app.innerHTML = `
      ${i === 0 ? idCard() : ""}
      <div class="card" id="card">
        <div class="kicker"><span class="chip env">Umschlag ${st.envelope}</span><span class="chip">Schritt ${i + 1} von ${C.stages.length}</span></div>
        <h1>${esc(st.label)}</h1>
        <p class="q">${esc(st.question)}</p>
        ${input}
        <div class="feedback" id="fb" role="status"></div>
        <div class="hints" id="hints"></div>
      </div>
      <div id="tools"></div>`;
    renderHints(st);
    renderTools(st);

    const getAnswer = () => {
      if (st.type === "text") return $("#a").value;
      if (st.type === "suspects") return [...app.querySelectorAll(".sus[aria-pressed=true]")].map((b) => b.dataset.id).sort().join("+");
      return [...app.querySelectorAll(".lock input")].map((x) => x.value).join("");
    };
    if (st.type === "suspects") {
      app.querySelectorAll(".sus").forEach((b) => b.onclick = () =>
        b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true"));
    }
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
    if (!norm(ans)) { fb.className = "feedback bad"; fb.textContent = st.type === "suspects" ? "Wählt mindestens eine Person aus." : "Bitte erst etwas eingeben."; return; }
    app.querySelectorAll("button").forEach((b) => b.disabled = true);
    fb.className = "feedback";
    fb.innerHTML = `<span class="checking"><span class="spin"></span>${pick(["Abgleich mit der Beweisdatenbank …", "Prüfe gegen die Akte …", "Spurensicherung wertet aus …"])}</span>`;
    const [res] = await Promise.all([tryUnlock(st, ans), sleep(1200)]);
    if (res) {
      S.solved[st.id] = res; S.reveal = st.id; S.solvedBy[st.id] = bySolution ? "tipp" : "selbst";
      if (res.final) S.end = Date.now();
      save(); siren(); render(); return;
    }
    S.wrong++; save(); sfx.wrong();
    const special = st.specials[await sha(st.id + "|" + norm(ans))];
    fb.className = "feedback " + (special ? "hint" : "bad");
    fb.textContent = special || pick([
      "Kein Treffer in der Datenbank. Prüft eure Ermittlungen noch einmal.",
      "Negativ. Das passt nicht zur Beweislage.",
      "Zugriff verweigert. Ein guter Ermittler gibt nicht auf.",
      "Falsche Spur. Lest die Unterlagen noch einmal ganz genau.",
    ]);
    const card = $("#card");
    card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
    app.querySelectorAll("button").forEach((b) => b.disabled = false);
  }

  function renderHints(st) {
    const used = S.hints[st.id] || 0;
    const n = st.hints.length;
    const box = $("#hints");
    let html = `<div class="hint-head">Hilfe aus dem Präsidium <span>${used}/${n}</span></div>`;
    for (let k = 0; k < used; k++) {
      const last = k === n - 1;
      html += `<div class="hintbox ${last ? "solution" : ""}"><b>${last ? "Lösung" : "Tipp " + (k + 1)}:</b> ${esc(dec(st.hints[k]))}</div>`;
    }
    if (used === n) html += `<button type="button" class="btn big" id="solve">Lösung eintragen und weiter →</button>`;
    else html += `<button type="button" class="ghost" id="hb">${used === n - 1 ? "🗝️ Lösung anzeigen" : `🔍 Tipp ${used + 1} anfordern`}</button>`;
    box.innerHTML = html;
    const hb = $("#hb");
    if (hb) {
      let armed = false;
      hb.onclick = () => {
        if (!armed) { armed = true; hb.classList.add("armed"); hb.textContent = used === n - 1 ? "Wirklich die Lösung? Nochmal tippen" : "Sicher? Nochmal tippen"; return; }
        S.hints[st.id] = used + 1; save(); renderHints(st);
        box.lastElementChild.previousElementSibling.scrollIntoView({ behavior: "smooth", block: "center" });
      };
    }
    const sv = $("#solve");
    if (sv) sv.onclick = () => check(st, dec(st.solve), true);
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
    if (st.id === "obduktion") html += wheelTool();
    if (st.id === "brief") html += stencilTool();
    if (st.id === "anklage") html += timelineTool();
    if (st.id === "kammer") html += bogenTool();
    if (st.id !== "zugang") html += notesTool(st);
    box.innerHTML = html ? `<div class="tools-head">🧰 Hilfsmittel der Spurensicherung</div>${html}` : "";
    const n = $("#notes");
    if (n) n.oninput = () => { S.notes[st.id] = n.value; save(); };
    if (st.id === "obduktion") wireWheel();
    if (st.id === "brief") wireStencil();
    if (st.id === "anklage") wireTimeline();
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
  function stencilTool() {
    const t = S.solved.obduktion && S.solved.obduktion.letterTool;
    if (!t) return "";
    const W = 54 * t.cw + 8, H = t.lines.length * t.lh + 6;
    const lines = t.lines.map((l, r) => `<text x="4" y="${3 + r * t.lh + t.fs * 0.78 + 1.3}" font-size="${t.fs}" textLength="${l.length ? (l.length * t.cw).toFixed(2) : 0}" lengthAdjust="spacingAndGlyphs" xml:space="preserve">${esc(l)}</text>`).join("");
    const holes = t.wins.map((w) => `M${(4 + w.col * t.cw - 1).toFixed(2)} ${(3 + w.row * t.lh + 0.4).toFixed(2)}h${(w.len * t.cw + 2).toFixed(2)}v${(t.lh - 1.2).toFixed(2)}h-${(w.len * t.cw + 2).toFixed(2)}z`).join("");
    return toolCard("🕳️", "Digitale Lochschablone", "Der Brief aus Umschlag 4, mit Schablone zum Auflegen",
      `<div class="stencil"><svg viewBox="0 0 ${W} ${H}" class="letter-svg">
        <rect width="${W}" height="${H}" fill="#fffdf8"/>${lines}
        <g id="grille" class="grille"><path d="M0 0H${W}V${H}H0Z ${holes}" fill-rule="evenodd" class="g-fill"/>${t.wins.map((w) => `<rect x="${(4 + w.col * t.cw - 1).toFixed(2)}" y="${(3 + w.row * t.lh + 0.4).toFixed(2)}" width="${(w.len * t.cw + 2).toFixed(2)}" height="${(t.lh - 1.2).toFixed(2)}" class="g-hole"/>`).join("")}</g>
      </svg></div>
      <button type="button" class="btn big" id="gt">Schablone auflegen</button>`);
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
    ["HELENA", "Helena Adler", "Theater, „bis kurz vor 23 Uhr“", 18, 22.9],
    ["SOPHIE", "Sophie Brandt", "Weinbar, „den ganzen Abend“", 18, 24],
    ["KESSLER", "Richard Kessler", "Düsseldorf, Geschäftsessen + Hotel", 18, 24],
    ["JONAS", "Jonas Adler", "Autofahrt nach Frankfurt", 20, 24],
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
      `<div class="tl">
        <div class="tl-axis"><span></span><div class="tl-track">${[18, 19, 20, 21, 22, 23, 24].map((h) => `<i style="left:${x(h)}%">${h}</i>`).join("")}<div class="tl-crime" style="left:${x(22)}%;width:${x(23) - x(22)}%">Tatzeit</div></div><span></span></div>
        ${rows}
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
      `<div class="bogen">${[1, 2, 3, 4].map((k) => `<div class="b-cell ${d[k] ? "got" : ""}"><b>${d[k] || "?"}</b><span>Ziffer ${k}<br>${["Obduktion", "Brief", "Alibi-Akte", "Alibi-Akte"][k - 1]}</span></div>`).join("")}</div>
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

  function renderReveal(st) {
    const p = S.solved[st.id];
    app.innerHTML = `
      <div class="reveal">
        <div class="stamp">FREIGEGEBEN</div>
        <h1>${esc(p.title)}</h1>
        ${fill(p.html)}
        <div class="next">${p.next}</div>
      </div>
      ${p.pin ? `<p class="muted center">📌 Neue Erkenntnis an der Ermittlungswand: <b>${esc(p.pin.title)}</b></p>` : ""}
      <div style="margin-top:12px"><button class="btn big" id="cont">Weiter ermitteln →</button></div>`;
    $("#cont").onclick = () => { S.reveal = null; save(); render(); };
    setTimeout(sfx.stamp, 350);
    typeIn(app.querySelector(".reveal"));
  }

  function stats() {
    const hints = Object.values(S.hints).reduce((a, b) => a + b, 0);
    const self = C.stages.filter((s) => S.solvedBy[s.id] !== "tipp").length;
    const dur = (S.end || Date.now()) - S.start;
    const rank = hints === 0 && S.wrong <= 3 ? "Legende des KK 11 🏅"
      : hints <= 4 && self === C.stages.length ? "Erste Kriminalhauptkommissare 🕵️"
      : self >= 4 ? "Spürnasen mit Ausdauer 🔎"
      : "Hartnäckige Ermittler, Fall trotzdem gelöst 👏";
    return { hints, dur, rank, self };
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
      <div class="ticket">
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
      </div>
      <div class="stats">
        <div class="stat"><b>${fmtTime(st.dur)}</b><span>Ermittlungszeit</span></div>
        <div class="stat"><b>${st.hints}</b><span>Tipps genutzt</span></div>
        <div class="stat"><b>${S.wrong}</b><span>Fehlversuche</span></div>
      </div>
      <p class="rank">Rang: ${st.rank}</p>
      <button class="ghost big" id="cert" type="button">📜 Ermittler-Urkunde anzeigen</button>`;
    $("#tix").onclick = () => {
      const o = document.createElement("div");
      o.className = "zoom-wrap";
      o.innerHTML = `<button class="ghost zoom-x" type="button">Schließen ✕</button><div class="zoom-scroll"><img src="${g.ticketImg}" alt="Tickets groß"></div>`;
      document.body.appendChild(o); document.body.style.overflow = "hidden";
      const close = () => { o.remove(); document.body.style.overflow = ""; };
      o.querySelector(".zoom-x").onclick = close;
    };
    setTimeout(sfx.stamp, 250);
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
      <p>den seit 27 Jahren ungeklärten Mordfall<br><b>Akte 0214/99 – „Tod im Weinkeller“</b><br>am ${today()} nach ${fmtTime(st.dur)} Ermittlungsarbeit aufgeklärt haben.</p>
      <p class="cert-rank">${st.rank}</p>
      <div class="cert-sign"><span>Kriminalhauptkommissar</span><span class="sig">${esc(C.khk || "")}</span></div>
      <div class="cert-btns"><button class="btn" id="cp" type="button">Drucken</button><button class="ghost" id="cc" type="button">Schließen</button></div>
    </div>`;
    document.body.appendChild(o);
    o.querySelector("#cc").onclick = () => o.remove();
    o.querySelector("#cp").onclick = () => window.print();
    o.onclick = (e) => { if (e.target === o) o.remove(); };
  }

  setInterval(() => {
    $("#clock").textContent = S.start ? (S.end ? "Ermittlungsdauer " : "Ermittlung läuft seit ") + fmtTime((S.end || Date.now()) - S.start) : "";
  }, 1000);

  syncSoundBtn();
  $("#snd").onclick = () => { S.sound = !soundOn(); save(); syncSoundBtn(); if (soundOn()) sfx.ok(); };
  boot().then(() => render(false));
})();
