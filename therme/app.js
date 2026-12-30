(() => {
  "use strict";
  // Alle Inhalte der Akte liegen verschlüsselt in data.js. Hier steht nur die Mechanik.
  const BOX = window.AKTE3, KEY = "akte-3012-10";
  const app = document.getElementById("app"), melder = document.getElementById("melder");
  const te = new TextEncoder(), td = new TextDecoder();
  const RUHIG = matchMedia("(prefers-reduced-motion: reduce)");
  const ub64 = (b) => { const s = atob(b), u = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k); return u; };
  const norm = (s) => String(s).toUpperCase().replace(/Ä/g, "AE").replace(/Ö/g, "OE").replace(/Ü/g, "UE").replace(/ß|ẞ/g, "SS").replace(/[^A-Z0-9]/g, "");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fett = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  const weich = (s) => s.replace(/(schafts|ungs|Einzel|schlepp)(?=[a-z])/g, "$1\u00AD"); // Trennstellen für schmale Bildschirme
  const klemm = (v, a, b) => Math.min(b, Math.max(a, v));
  const wart = (ms) => new Promise((r) => setTimeout(r, ms));
  const misch = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const zeit = (s) => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const uhr = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  const minuten = (t) => { const [a, b] = t.split(":").map(Number); return a * 60 + b; };

  // ---------- kleine DOM-Helfer ----------
  function h(tag, p, ...kinder) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(p || {})) {
      if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k === "html") e.innerHTML = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k in e && typeof v !== "string" && k !== "style") e[k] = v;
      else e.setAttribute(k, v === true ? "" : v);
    }
    for (const c of kinder.flat(3)) if (c != null && c !== false) e.append(c);
    return e;
  }
  const aus = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const ICON = {
    haus: '<path d="M3 11l9-7 9 7M5.500 9.500V20h13V9.500M9.500 20v-6h5v6"/>', leute: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6M15.500 4.800a3.500 3.500 0 010 6.400M18 14.500c2 .8 3.200 2.700 3.500 5.500"/>',
    faden: '<circle cx="5" cy="5" r="2.200"/><circle cx="19" cy="12" r="2.200"/><circle cx="6" cy="19" r="2.200"/><path d="M7.200 5.300c6 .6 9 2 10.300 4.700M17.200 13.300C15 16.500 11.500 18 8.200 18.700"/>',
    buch: '<path d="M6 3h12v18H6zM9.500 3v18M12.500 8h3M12.500 11.500h3M3.500 7H6M3.500 12H6M3.500 17H6"/>', menue: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    haken: '<path d="M4.500 12.500l5 5 10-11"/>', zurueck: '<path d="M14.500 5l-7 7 7 7"/>', weiter: '<path d="M9.500 5l7 7-7 7"/>', zu: '<path d="M6 6l12 12M18 6L6 18"/>',
    play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>', schloss: '<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3"/>', blatt: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>', tipp: '<path d="M9 18h6M10 21h4M8.500 15C6.500 13.500 6 11.500 6 10a6 6 0 0112 0c0 1.500-.5 3.500-2.500 5z"/>', ton: '<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11"/>',
    hoch: '<path d="M5 15l7-7 7 7"/>', runter: '<path d="M5 9l7 7 7-7"/>',
  };
  const icon = (n) => aus(`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`);
  const knopf = (text, onclick, klasse = "k", p = {}) => h("button", { type: "button", class: klasse, onclick, ...p }, text);
  const SIEGEL = (t = "") => `<svg viewBox="0 0 120 120" aria-hidden="true" class="siegel"><circle cx="60" cy="60" r="56"/><circle cx="60" cy="60" r="41"/><path d="M34 72q8.700-9 17.300 0t17.300 0 17.300 0M34 82q8.700-9 17.300 0t17.300 0 17.300 0M49 60q-7-7 0-14t0-14M61 60q-7-7 0-14t0-14M73 60q-7-7 0-14t0-14"/><path id="sgb${t}" d="M60 60m-46 0a46 46 0 1192 0a46 46 0 11-92 0" class="ohne"/><text><textPath href="#sgb${t}" startOffset="2">MORDKOMMISSION QUELLE · AZ. 3012/10 ·</textPath></text></svg>`;

  // ---------- Spielstand ----------
  // Jeder Name hat seinen eigenen Stand: localStorage "KEY/name". Wer gerade spielt, merkt sich nur dieser Tab.
  const frisch = () => ({ v: 1, name: "", zuletzt: 0, code: "", start: 0, ende: 0, sek: 0, gruss: false, orte: {}, akten: {}, schritte: {}, notiz: "", ton: true, atmo: false, finale: 0 });
  const sauber = (n) => String(n).normalize("NFC").replace(/\s+/g, " ").trim().slice(0, 24).trim(), fach = (n) => KEY + "/" + sauber(n).toLowerCase();
  const liesFach = (k) => {
    try {
      const s = JSON.parse(localStorage.getItem(k)); if (!s || s.v !== 1) return null;
      for (const t of ["orte", "akten", "schritte"]) { if (!s[t] || typeof s[t] !== "object") s[t] = {}; for (const i in s[t]) if (!s[t][i] || typeof s[t][i] !== "object") delete s[t][i]; }
      return s;
    } catch { return null; }
  };
  const lies = (n) => liesFach(fach(n));
  let speicher = false; try { localStorage.setItem(KEY + ":probe", "1"); localStorage.removeItem(KEY + ":probe"); speicher = true; } catch { /* kein Speicher */ }
  const spieler = () => { try { return Object.keys(localStorage).filter((k) => k.startsWith(KEY + "/")).map(liesFach).filter((s) => s && s.name).sort((a, b) => b.zuletzt - a.zuletzt); } catch { return []; } };
  const merke = (n) => { try { n ? sessionStorage.setItem(KEY, n) : sessionStorage.removeItem(KEY); } catch { /* privat */ } };
  const werSpielt = () => { try { return sessionStorage.getItem(KEY) || ""; } catch { return ""; } };
  try { const alt = JSON.parse(localStorage.getItem(KEY)); if (alt && alt.v === 1) { if (alt.code) localStorage.setItem(fach("Bisheriger Stand"), JSON.stringify({ ...alt, name: "Bisheriger Stand", zuletzt: Date.now() })); localStorage.removeItem(KEY); } } catch { /* privat */ }
  const q = new URLSearchParams(location.search);
  if (q.has("reset")) { try { Object.keys(localStorage).filter((k) => k === KEY || k.startsWith(KEY + "/")).forEach((k) => localStorage.removeItem(k)); } catch { /* privat */ } merke(""); history.replaceState(null, "", location.pathname); }
  let S = Object.assign(frisch(), werSpielt() && lies(werSpielt())), stumm = false;
  // Derselbe Name in zwei Fenstern: Der neuere Stand gewinnt, das ältere Fenster hört auf zu speichern.
  let fremd = "";
  const besetzt = () => {
    const weg = !lies(S.name), art = weg ? "weg" : "an"; if ((stumm && !fremd) || fremd === art) return; stumm = true; fremd = art; if (weg) merke("");
    document.querySelectorAll("dialog").forEach((d) => d.remove());
    const d = h("dialog", { class: "menue", "aria-label": "Anderes Fenster" }, h("header", {}, h("h2", {}, "In einem anderen Fenster geöffnet")), h("div", { class: "dinhalt" }, h("p", {}, weg ? `Der Stand von „${S.name}“ wurde in einem anderen Fenster neu gestartet.` : `„${S.name}“ spielt gerade in einem anderen Fenster weiter. Dort liegt der neueste Stand.`), knopf(weg ? "Zur Anmeldung" : "Hier weiterspielen", () => location.reload(), "k")));
    d.addEventListener("cancel", (e) => e.preventDefault()); document.body.append(d); d.showModal();
  };
  addEventListener("storage", (e) => { if (S.name && (!stumm || fremd) && (e.key === null || e.key === fach(S.name)) && e.newValue !== JSON.stringify(S)) besetzt(); });
  addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });
  const sichern = () => { if (stumm || !S.name) return; if (speicher && S.zuletzt) { const da = lies(S.name); if (!da || da.zuletzt > S.zuletzt) { besetzt(); return; } } S.zuletzt = Date.now(); try { localStorage.setItem(fach(S.name), JSON.stringify(S)); } catch { /* privater Modus: läuft ohne Speichern weiter */ } };
  const ortS = (id) => (S.orte[id] ||= { tipps: 0, vers: 0 });
  const akteS = (id) => (S.akten[id] ||= { wahl: [], zu: false, tz: 0, satz: null, beleg: 0, tl: 0, fertig: false });
  const schrittS = (id) => (S.schritte[id] ||= { tipps: 0 });
  let D = null, K = null; // Klartext und Schlüssel, nur im Speicher
  setInterval(() => { if (D && !document.hidden && S.start && !S.ende) { S.sek += 5; sichern(); } }, 5000);

  const ableiten = async (a) => crypto.subtle.deriveKey({ name: "PBKDF2", salt: ub64(BOX.salt), iterations: BOX.iter, hash: "SHA-256" }, await crypto.subtle.importKey("raw", te.encode(a), "PBKDF2", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  async function entsperre(code) {
    let a = norm(code).replace(/^(DAS|DER|DIE|IM|INS|IN|ZUM|ZUR)(?=.{6})/, "").replace(/^(DER|DIE)(?=.{6})/, ""); if (!a) return false;
    try {
      let k = await ableiten(a);
      for (const n of BOX.neben || []) try { a = td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(n.iv) }, k, ub64(n.ct))); k = await ableiten(a); break; } catch { /* anderer Name */ }
      D = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(BOX.iv) }, k, ub64(BOX.ct)))); K = k;
      return a;
    } catch { return false; }
  }

  // ---------- Klang ----------
  let AC = null;
  const ac = () => { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); return AC; };
  function pling(f, dauer, vol = 0.05, wann = 0, f2 = f, typ = "sine") {
    if (!S.ton) return;
    try {
      const a = ac(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + wann;
      o.type = typ; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dauer * 0.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dauer + 0.05);
    } catch { /* ohne Ton */ }
  }
  const klang = {
    tropfen: () => pling(520, 0.12, 0.035, 0, 1100), klack: () => pling(240, 0.05, 0.05, 0, 150, "triangle"),
    richtig: () => { pling(523, 0.5, 0.05); pling(784, 0.7, 0.045, 0.13); pling(1046, 0.9, 0.03, 0.27); }, falsch: () => pling(170, 0.3, 0.07, 0, 110, "triangle"),
    tuer: () => { pling(90, 0.4, 0.12, 0, 60, "triangle"); pling(1300, 0.08, 0.02, 0.05, 900, "square"); },
  };
  let atmoKn = null;
  function atmo() { // leises Wasserrauschen, nur auf Wunsch
    if (atmoKn) { atmoKn.stop(); atmoKn = null; }
    if (!S.atmo) return;
    const a = ac(), n = a.sampleRate * 6, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < n; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 2.4 * Math.min(1, i / 9000, (n - i) / 9000); }
    const q1 = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); q1.buffer = b; q1.loop = true; f.type = "lowpass"; f.frequency.value = 620; g.gain.value = 0.1;
    q1.connect(f).connect(g).connect(a.destination); q1.start(); atmoKn = q1;
  }

  let meldT;
  function melde(text, art = "") { melder.textContent = ""; melder.className = "melder an " + art; requestAnimationFrame(() => { melder.textContent = text; }); clearTimeout(meldT); meldT = setTimeout(() => (melder.className = "melder"), 4600); }

  // ---------- Tonaufnahmen ----------
  const tonC = {};
  async function tonLaden(k) {
    const t = D.ton[k]; if (!t || !BOX.ton[t.i]) return null;
    if (tonC[k]) return tonC[k];
    try {
      const b = BOX.ton[t.i], roh = await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(b.iv) }, K, ub64(b.ct));
      return (tonC[k] = { roh, dur: t.dur, cues: t.cues, url: URL.createObjectURL(new Blob([roh], { type: "audio/mpeg" })) });
    } catch { return null; }
  }
  async function dekodiere(t) {
    if (t.puffer) return t.puffer;
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    return (t.puffer = await new OC(1, 1, 44100).decodeAudioData(t.roh.slice(0)));
  }
  function spitzen(puffer, n) {
    const d = puffer.getChannelData(0), w = Math.floor(d.length / n) || 1, r = []; let max = 0;
    for (let i = 0; i < n; i++) { let m = 0; for (let j = i * w; j < (i + 1) * w; j += 3) m = Math.max(m, Math.abs(d[j] || 0)); r.push(m); max = Math.max(max, m); }
    return r.map((v) => v / (max || 1));
  }
  // Absätze in Sätze zerlegen und Zeiten darauf verteilen
  function satzZeiten(text, cues, dur) {
    const laenge = text.reduce((a, t) => a + t.length, 0); let c0 = 0;
    return text.map((t, i) => {
      const von = cues && cues[i] != null ? cues[i] : (c0 / laenge) * dur; c0 += t.length;
      const bis = cues && cues[i + 1] != null ? cues[i + 1] : i === text.length - 1 ? dur : (c0 / laenge) * dur;
      let z = 0; const teile = t.match(/[^.!?]+(?:[.!?]+[“"]?\s*|$)/g) || [t];
      return { von, bis, saetze: teile.map((s) => { const a = von + ((bis - von) * z) / t.length; z += s.length; return { s, von: a, bis: von + ((bis - von) * z) / t.length }; }) };
    });
  }
  let laeuft = null; // nur eine Aufnahme gleichzeitig
  const stillAlles = () => { if (laeuft) { laeuft.pause(); laeuft = null; } };

  // Abspieler mit Wellenform und mitlaufender Abschrift. Ohne Ton bleibt die Abschrift.
  function abspieler(k, opt = {}) {
    const a = D.audio[k], el = h("section", { class: "spieler" + (opt.gross ? " gross" : ""), "aria-label": `Sprachnachricht: ${a.wer}` });
    const kopf = h("header", {}, h("b", {}, a.wer), h("span", {}, a.label));
    const abschrift = h("div", { class: "abschrift" });
    el.append(kopf, abschrift);
    let zeilen = [];
    const setzText = (dur, cues) => {
      zeilen = []; abschrift.replaceChildren(...satzZeiten(a.text, cues, dur).map((p) => h("p", {}, p.saetze.map((s) => { const e = h("span", {}, s.s); zeilen.push({ e, von: s.von, bis: s.bis }); return e; }))));
    };
    setzText(1, null);
    tonLaden(k).then((t) => {
      if (!t) { kopf.append(h("em", {}, "Abschrift")); return; }
      const au = new Audio(t.url); au.preload = "metadata"; let peaks = null, raf = 0;
      const dur = () => (isFinite(au.duration) && au.duration) || t.dur || 1;
      setzText(dur(), t.cues);
      const cv = h("canvas", { class: "welle" }), tz = h("span", { class: "tz" }, `0:00 / ${zeit(dur())}`);
      const schieb = h("input", { type: "range", min: 0, max: 1000, value: 0, step: 5, "aria-label": "Stelle in der Aufnahme", class: "schieb" });
      const bt = h("button", { type: "button", class: "play", "aria-label": "Abspielen" }, icon("play"));
      const male = () => {
        const w = cv.clientWidth, ho = cv.clientHeight; if (!w) return; const dp = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * dp)) { cv.width = w * dp; cv.height = ho * dp; }
        const c = cv.getContext("2d"); c.setTransform(dp, 0, 0, dp, 0, 0); c.clearRect(0, 0, w, ho);
        const n = Math.floor(w / 5), f = au.currentTime / dur(), st = getComputedStyle(el); const f1 = st.getPropertyValue("--w1"), f2 = st.getPropertyValue("--w2");
        for (let i = 0; i < n; i++) { const v = peaks ? peaks[Math.floor((i / n) * peaks.length)] : 0.15, y = Math.max(2, v * (ho - 6)); c.fillStyle = i / n <= f ? f1 : f2; c.fillRect(i * 5, (ho - y) / 2, 3, y); }
      };
      const stand = () => {
        const x = au.currentTime; tz.textContent = `${zeit(x)} / ${zeit(dur())}`; schieb.value = (x / dur()) * 1000;
        for (const z of zeilen) z.e.classList.toggle("jetzt", !au.paused && x >= z.von && x < z.bis);
        male();
      };
      const lauf = () => { stand(); if (!au.paused) raf = requestAnimationFrame(lauf); };
      const sym = () => { const p = !au.paused; bt.replaceChildren(icon(p ? "pause" : "play")); bt.setAttribute("aria-label", p ? "Pause" : "Abspielen"); el.classList.toggle("spielt", p); };
      bt.onclick = () => { if (au.paused) { if (laeuft && laeuft !== au) laeuft.pause(); laeuft = au; au.play().catch(() => melde("Die Aufnahme ließ sich nicht starten. Die Abschrift steht darunter.")); } else au.pause(); };
      schieb.oninput = () => { au.currentTime = (schieb.value / 1000) * dur(); stand(); };
      au.onplay = () => { sym(); lauf(); }; au.onpause = au.onended = () => { cancelAnimationFrame(raf); sym(); stand(); };
      au.onloadedmetadata = () => { setzText(dur(), t.cues); stand(); };
      kopf.after(h("div", { class: "pult" }, bt, h("div", { class: "wellebox" }, cv, schieb), tz));
      requestAnimationFrame(male); dekodiere(t).then((b) => { peaks = spitzen(b, 160); male(); }).catch(() => {});
    });
    return el;
  }

  // ---------- Schnee ----------
  function schnee(cv, dichte = 1) {
    const c = cv.getContext("2d"); let w, ho, fl = [], raf = 0, tot = false;
    const gross = () => { const dp = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; ho = cv.clientHeight; cv.width = w * dp; cv.height = ho * dp; c.setTransform(dp, 0, 0, dp, 0, 0); const n = Math.round(((w * ho) / 9000) * dichte); fl = Array.from({ length: Math.min(n, 190) }, () => ({ x: Math.random() * w, y: Math.random() * ho, r: 0.7 + Math.random() ** 2 * 2.8, p: Math.random() * 7 })); };
    const bild = (t) => {
      if (tot) return; if (!cv.isConnected) return stopp(); c.clearRect(0, 0, w, ho); c.fillStyle = "#fff";
      for (const f of fl) { f.y += 0.25 + f.r * 0.32; f.x += Math.sin(t / 1900 + f.p) * 0.3; if (f.y > ho) { f.y = -4; f.x = Math.random() * w; } c.globalAlpha = 0.25 + f.r * 0.2; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); c.fill(); }
      if (!RUHIG.matches) raf = requestAnimationFrame(bild);
    };
    const stopp = () => { tot = true; cancelAnimationFrame(raf); removeEventListener("resize", gross); };
    addEventListener("resize", gross); requestAnimationFrame((t) => { gross(); bild(t); }); return stopp;
  }

  // ---------- Eingang ----------
  const baum = (x, y, g, f = "#0b2226") => `<g transform="translate(${x} ${y}) scale(${g})"><path d="M0-120L26-78H14L40-38H20L52 6H-52L-20-38H-40L-14-78H-26z" fill="${f}"/><path d="M0-120L26-78Q8-84-4-74-14-82-26-78zM14-78M40-38Q20-46 2-34-18-44-40-38L-28-56Q-6-62 28-56zM52 6Q28-6 0 6-28-6-52 6L-36-16Q0-26 36-16z" fill="#cfdfe0" opacity=".8"/></g>`;
  const fenster = (x, n, y, w, ho, d) => Array.from({ length: n }, (_, i) => `<rect x="${x + i * d}" y="${y}" width="${w}" height="${ho}" fill="url(#licht)"/><path d="M${x + i * d + w / 2} ${y}v${ho}M${x + i * d} ${y + ho * 0.35}h${w}" stroke="#5b3d1c" stroke-width="2"/>`).join("");
  const NACHT = `<svg class="nacht" viewBox="0 0 1200 760" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
    <linearGradient id="himmel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#061518"/><stop offset=".55" stop-color="#0d2b30"/><stop offset="1" stop-color="#245258"/></linearGradient>
    <linearGradient id="licht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8b566"/><stop offset="1" stop-color="#ffe2a6"/></linearGradient>
    <radialGradient id="becken"><stop offset="0" stop-color="#b8f1e8"/><stop offset=".5" stop-color="#4fb9b7"/><stop offset="1" stop-color="#1f6e74"/></radialGradient>
    <radialGradient id="schein"><stop offset="0" stop-color="#7fe3da" stop-opacity=".55"/><stop offset="1" stop-color="#7fe3da" stop-opacity="0"/></radialGradient>
    <radialGradient id="warm"><stop offset="0" stop-color="#ffd489" stop-opacity=".45"/><stop offset="1" stop-color="#ffd489" stop-opacity="0"/></radialGradient>
    <linearGradient id="feld" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fa3a8"/><stop offset="1" stop-color="#c9dcdd"/></linearGradient>
    <filter id="weich" x="-50%" y="-80%" width="200%" height="260%"><feGaussianBlur stdDeviation="16"/></filter></defs>
    <rect width="1200" height="760" fill="url(#himmel)"/>
    ${Array.from({ length: 46 }, (_, i) => `<circle cx="${(i * 263) % 1200}" cy="${(i * 97) % 330}" r="${0.6 + (i % 4) * 0.3}" fill="#dfeeee" opacity="${0.25 + (i % 5) * 0.12}"/>`).join("")}
    <g stroke="#0a2125" stroke-width="5" fill="none"><path d="M196 470L226 330H262L300 470M212 400H278M206 436L282 400M280 436L212 400M226 330H330L300 470"/><circle cx="236" cy="322" r="16"/><circle cx="266" cy="322" r="16"/></g>
    <path d="M0 470Q60 440 130 462T300 452 470 462 640 450 830 462 1010 448 1200 464V540H0z" fill="#0b2529"/>
    <rect y="500" width="1200" height="260" fill="url(#feld)"/><path d="M0 512Q300 486 600 506T1200 500V560H0z" fill="#8fb0b4"/>
    <ellipse cx="600" cy="520" rx="520" ry="120" fill="url(#warm)"/>
    <path d="M320 420H880V552H320z" fill="#3a2f2a"/><path d="M320 420H880V430H320zM320 470h560M320 500h560" stroke="#2a211d" fill="#2a211d"/>
    <path d="M470 330L600 262 730 330V552H470z" fill="#46382f"/><path d="M520 392h160v160H520z" fill="url(#licht)"/><path d="M520 392h160M560 330v222M600 300v252M640 330v222M520 440h160M520 500h160" stroke="#5b3d1c" stroke-width="4"/><path d="M520 392L600 338 680 392z" fill="url(#licht)"/><path d="M520 392L600 338 680 392zM560 365v27M600 338v54M640 365v27" fill="none" stroke="#5b3d1c" stroke-width="4"/>
    ${fenster(342, 3, 446, 30, 70, 42)}${fenster(745, 3, 446, 30, 70, 42)}
    <path d="M300 424Q310 398 340 400H474V424zM726 424V400H862Q892 398 900 424z" fill="#e3eded"/><path d="M448 340Q452 322 474 318L594 252Q600 248 606 252L728 318Q750 322 752 340L734 338 600 268 466 338z" fill="#eef5f4"/>
    <path d="M905 552V446Q960 402 1015 446V552z" fill="#dcb978" opacity=".55"/><path d="M905 552V446Q960 402 1015 446V552M932 552V424M960 552V415M988 552V424M905 480H1015" fill="none" stroke="#e9f1f0" stroke-width="3"/>
    <path d="M0 566Q200 540 420 560T820 556 1200 570V760H0z" fill="#d5e4e4"/><path d="M0 640Q260 600 520 640T1200 630V760H0z" fill="#e4eeed"/>
    <ellipse cx="600" cy="650" rx="430" ry="110" fill="url(#schein)"/>
    <ellipse cx="600" cy="652" rx="292" ry="54" fill="#f4f9f8"/><ellipse cx="600" cy="654" rx="270" ry="44" fill="#7d6d5c"/><ellipse cx="600" cy="658" rx="258" ry="39" fill="url(#becken)"/>
    <g fill="none" stroke="#e6fffb" stroke-width="2.500" opacity=".6"><path d="M430 654q24-8 48 0t48 0M620 642q20-7 40 0t40 0M560 676q24-8 48 0t48 0M730 662q16-6 32 0"/></g>
    <g class="dampf" filter="url(#weich)" fill="#eef7f6"><ellipse cx="470" cy="600" rx="90" ry="24"/><ellipse cx="620" cy="580" rx="120" ry="26"/><ellipse cx="740" cy="606" rx="80" ry="22"/><ellipse cx="560" cy="540" rx="70" ry="22"/></g>
    ${baum(120, 640, 1.35)}${baum(30, 690, 1.7)}${baum(236, 590, 0.8)}${baum(1080, 640, 1.4)}${baum(1176, 700, 1.75)}${baum(1000, 588, 0.7)}
    </svg>`;

  const fertigN = (o) => Object.values(o || {}).filter((x) => x.fertig).length;
  const standText = (s) => (s.ende ? "Fall gelöst" : `${fertigN(s.orte)} von 8 Orten, ${fertigN(s.akten)} von 8 Akten`) + (s.zuletzt ? ", zuletzt " + new Date(s.zuletzt).toLocaleString("de-DE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) + " Uhr" : "");
  const abmelden = () => { sichern(); stumm = true; merke(""); location.replace(location.pathname); };

  function eingang() {
    document.body.className = "dunkel"; let n = 0;
    const feld = h("input", { id: "kennwort", type: "text", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", "aria-describedby": "kwmeldung" });
    const meld = h("p", { id: "kwmeldung", class: "meldung", role: "alert" }), tipps = h("ol", { class: "tippliste" });
    const wer = h("input", { id: "name", type: "text", autocomplete: "off", autocapitalize: "words", spellcheck: "false", maxlength: "24", class: "wer", "aria-describedby": "kwmeldung" });
    const da = spieler(), hinein = async () => { merke(S.name); sichern(); klang.tuer(); document.body.classList.add("oeffnet"); await wart(RUHIG.matches ? 0 : 700); stoppSchnee(); starte(); };
    const weiter = async (alt) => { const s = lies(alt.name) || alt; if (!(await entsperre(s.code))) return false; S = Object.assign(frisch(), s); await hinein(); return true; };
    const los = async (e) => {
      e && e.preventDefault(); const name = sauber(wer.value); if (!name) { meld.textContent = "Tippt zuerst euren Namen ein."; wer.focus(); return; }
      const alt = lies(name); if (alt && alt.code && !auf.disabled) { auf.disabled = true; if (await weiter(alt)) return; auf.disabled = false; }
      if (!norm(feld.value)) { meld.textContent = "Jetzt fehlt noch das Kennwort."; feld.focus(); return; }
      auf.disabled = true; auf.textContent = "Akte wird geöffnet …"; meld.textContent = "";
      const code = await entsperre(feld.value); if (code) { S = Object.assign(frisch(), { name, code, start: Date.now() }); await hinein(); return; }
      auf.disabled = false; auf.textContent = "Akte öffnen"; meld.textContent = "Dieses Kennwort passt nicht. Nehmt den Namen, der auf dem Lageplan zuerst steht, ohne den Zusatz in Klammern. Groß- und Kleinschreibung ist egal."; klang.falsch(); feld.select();
    };
    const auf = h("button", { class: "k messing", type: "submit" }, "Akte öffnen");
    const tippK = knopf("Tipp 1 von 3", () => {
      const t = td.decode(ub64(BOX.tipps[n])); n++; tipps.append(h("li", {}, t)); klang.tropfen();
      if (n < 3) tippK.textContent = `Tipp ${n + 1} von 3`; else { tippK.remove(); feld.value = t; los(); }
    }, "k geist");
    const cv = h("canvas", { class: "flocken", "aria-hidden": "true" });
    app.replaceChildren(h("main", { class: "eingang", id: "inhalt" }, aus(NACHT), cv,
      h("div", { class: "tafel" }, h("p", { class: "az" }, "Akte 3012/10"), h("h1", {}, "Die letzte Runde"), h("p", { class: "ortz" }, "Therme Wersequell, Ahlen in Westfalen"),
        da.length ? h("section", { class: "bekannt" }, h("h2", {}, "Weiterspielen als"), h("ul", {}, da.map((s) => h("li", {}, h("button", { type: "button", onclick: async (e) => { const b = e.currentTarget; b.disabled = true; if (!(await weiter(s))) { b.disabled = false; meld.textContent = "Dieser Stand passt nicht mehr zur Akte. Meldet euch mit Namen und Kennwort neu an."; } } }, h("b", {}, s.name), h("small", {}, standText(s)), icon("weiter")))))) : null,
        h("form", { onsubmit: los }, h("h2", {}, da.length ? "Neu anmelden" : "Anmelden"), h("label", { for: "name" }, "Dein Name"), wer, h("label", { for: "kennwort" }, "Kennwort"), h("div", { class: "reihe" }, feld, auf), meld), h("div", { class: "tippb" }, tippK, tipps))));
    const stoppSchnee = schnee(cv);
  }

  function gruss() {
    const g = D.web.gruss; document.body.className = "dunkel";
    const cv = h("canvas", { class: "flocken", "aria-hidden": "true" });
    app.replaceChildren(h("main", { class: "eingang gruss", id: "inhalt" }, aus(NACHT), cv, h("div", { class: "tafel breit" }, h("p", { class: "az" }, g.vor), h("h1", { tabindex: -1 }, g.titel), g.text.map((t) => h("p", {}, t)),
      h("dl", { class: "wege" }, g.wege.map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b)))), knopf(g.knopf, () => { S.gruss = true; sichern(); klang.tuer(); stopp(); location.hash = "#therme"; zeige(); }, "k messing gross"))));
    const stopp = schnee(cv); $("h1").focus({ preventScroll: true }); scrollTo(0, 0);
  }
  const $ = (s, e = document) => e.querySelector(s);

  // ---------- Fortschritt ----------
  const ORTIDS = () => Object.keys(D.orte), ortFertig = (id) => !!(S.orte[id] && S.orte[id].fertig), akteFertig = (id) => !!(S.akten[id] && S.akten[id].fertig), schrittFertig = (id) => !!(S.schritte[id] && S.schritte[id].fertig);
  const nOrte = () => ORTIDS().filter(ortFertig).length, nAkten = () => D.personen.filter((p) => akteFertig(p.id)).length;
  const viele = (n, eins, mehr) => (n === 1 ? `noch 1 ${eins}` : `noch ${n} ${mehr}`);
  function fehlt(id) { // was für einen Schluss noch fehlt
    const r = [];
    if (id === "tatzeit" && nOrte() < 4) r.push(viele(4 - nOrte(), "Ort", "Orte"));
    if (id === "alibi") { if (!schrittFertig("tatzeit")) r.push("zuerst der erste Schluss"); if (nAkten() < 8) r.push(viele(8 - nAkten(), "Akte", "Akten")); }
    if (id === "anklage") { if (!schrittFertig("alibi")) r.push("zuerst der zweite Schluss"); if (nOrte() < 8) r.push(viele(8 - nOrte(), "Ort", "Orte") + ", damit ihr jede Frage beantworten könnt"); }
    return r;
  }
  const SCHRITTIDS = ["tatzeit", "alibi", "anklage"];
  const schrittTitel = (id) => (schrittFertig(id) || !fehlt(id).length ? D.schritte[id].titel : D.web.schrittNeutral[id]);

  // ---------- Rahmen und Navigation ----------
  const TABS = [["therme", "Therme", "haus"], ["verdaechtige", "Verdächtige", "leute"], ["leitfaden", "Leitfaden", "faden"]];
  let raeumAuf = [];
  const beiEnde = (f) => raeumAuf.push(f);
  function rahmen(tab, ...inhalt) {
    document.body.className = "hell";
    const nav = h("nav", { class: "reiter", "aria-label": "Bereiche" }, TABS.map(([id, t, i]) => h("a", { href: "#" + id, "aria-current": tab === id ? "page" : null }, icon(i), h("span", {}, t))), h("button", { type: "button", class: "nb", onclick: notizbuch }, icon("buch"), h("span", {}, "Notizbuch")));
    app.replaceChildren(h("header", { class: "kopf" }, h("a", { class: "marke", href: "#therme" }, h("small", {}, "Akte " + D.meta.nr), h("b", {}, D.meta.title)), nav, h("button", { type: "button", class: "menu", "aria-label": "Menü", onclick: menue }, icon("menue"))), h("main", { id: "inhalt", tabindex: -1 }, inhalt));
  }
  addEventListener("hashchange", () => { if (location.hash === "#inhalt") return; zeige(); });
  function zeige() {
    if (!D) return; stillAlles(); melder.className = "melder"; raeumAuf.forEach((f) => f()); raeumAuf = [];
    document.querySelectorAll("dialog").forEach((d) => d.remove());
    if (!S.gruss) return gruss();
    const [a, b] = location.hash.slice(1).split("/");
    if (a === "ort" && D.orte[b]) seiteOrt(b); else if (a === "akte" && D.akten[b]) seiteAkte(b);
    else if (a === "schritt" && D.schritte[b] && (!fehlt(b).length || schrittFertig(b))) seiteSchritt(b);
    else if (a === "finale" && schrittFertig("anklage")) return finale();
    else if (a === "verdaechtige") seiteLeute(); else if (a === "leitfaden" || a === "schritt") seiteLeitfaden(); else seiteTherme();
    scrollTo(0, 0); const t = $("main h1"); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
  }
  const hinweg = (href, text) => h("a", { class: "zurueck", href }, icon("zurueck"), text);

  function dialog(titel, klasse, ...inhalt) {
    const vorher = document.activeElement;
    const d = h("dialog", { class: klasse, "aria-label": titel }, h("header", {}, h("h2", {}, titel), h("button", { type: "button", class: "schliess", "aria-label": "Schließen", onclick: () => d.close() }, icon("zu"))), h("div", { class: "dinhalt" }, inhalt));
    d.addEventListener("close", () => { stillAlles(); d.remove(); vorher && vorher.isConnected && vorher.focus(); }); d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
    document.body.append(d); d.showModal(); return d;
  }
  function schalter(text, unter, an, setz) {
    const b = h("button", { type: "button", role: "switch", class: "schalter", "aria-checked": String(an), onclick: () => { an = !an; b.setAttribute("aria-checked", String(an)); setz(an); sichern(); } }, h("span", {}, h("b", {}, text), h("small", {}, unter)), h("i", {})); return b;
  }
  function menue() {
    const frage = h("div", { class: "neufrage", hidden: true }, h("p", {}, `Wirklich von vorn beginnen? Alle Zuordnungen, Erkenntnisse und Notizen von „${S.name}“ werden gelöscht. Die Stände anderer Namen bleiben erhalten.`),
      h("div", { class: "reihe" }, knopf("Ja, alles löschen", () => { stumm = true; try { localStorage.removeItem(fach(S.name)); } catch { /* privat */ } merke(""); location.replace(location.pathname); }, "k rot"), knopf("Nein, weiterermitteln", () => { frage.hidden = true; neu.hidden = false; neu.focus(); }, "k geist")));
    const neu = knopf("Fall neu starten", () => { neu.hidden = true; frage.hidden = false; $("button", frage).focus(); }, "k geist");
    dialog("Menü", "menue", h("div", { class: "werda" }, h("p", {}, "Angemeldet als ", h("b", {}, S.name), h("small", {}, speicher ? "Euer Stand ist gespeichert." : "Achtung: Dieser Browser speichert nichts. Lasst dieses Fenster offen, sonst geht euer Stand verloren.")), speicher && knopf("Pause oder Name wechseln", abmelden, "k")), h("hr"), schalter("Klänge", "Kleine Geräusche beim Bedienen", S.ton, (v) => { S.ton = v; if (v) klang.tropfen(); }), schalter("Wasserrauschen", "Leise Atmosphäre im Hintergrund", S.atmo, (v) => { S.atmo = v; atmo(); }), h("hr"), neu, frage);
  }
  function notizbuch() {
    const ok = ORTIDS().filter(ortFertig), ak = D.personen.filter((p) => akteFertig(p.id)), sch = SCHRITTIDS.filter(schrittFertig);
    const stimmen = [...(ortFertig(ORTIDS()[0]) ? [Object.keys(D.audio)[0]] : []), ...ak.map((p) => p.id), ...(S.finale > 1 ? [Object.keys(D.audio).pop()] : [])];
    const feld = h("textarea", { id: "eigene", rows: 7, placeholder: "Wer war wann wo? Was passt nicht zusammen?" }); feld.value = S.notiz; feld.oninput = () => { S.notiz = feld.value; sichern(); };
    const teil = (t, n, auf, ...k) => h("details", { open: auf }, h("summary", {}, t, n != null && h("span", { class: "zahl" }, String(n))), h("div", {}, k));
    dialog("Notizbuch", "buch", teil("Eigene Notizen", null, true, h("label", { for: "eigene", class: "nurlaut" }, "Eigene Notizen"), feld),
      teil("Erkenntnisse", ok.length + sch.length, ok.length + sch.length > 0, ok.length + sch.length ? [...ok.map((id) => h("article", {}, h("h3", {}, D.orte[id].ort), h("p", { html: fett(D.orte[id].erkenntnis) }))), ...sch.filter((i) => D.schritte[i].erkenntnis).map((id) => h("article", {}, h("h3", {}, D.schritte[id].titel), h("p", { html: fett(D.schritte[id].erkenntnis) })))] : h("p", { class: "leer" }, "Löst einen Ort in der Therme, dann steht hier, was ihr daraus wisst.")),
      teil("Geklärte Aussagen", ak.length, false, ak.length ? ak.map((p) => h("article", {}, h("h3", {}, p.name), h("p", {}, D.akten[p.id].aufloesung))) : h("p", { class: "leer" }, "Hier sammeln sich die Akten, die ihr geklärt habt.")),
      teil("Sprachnachrichten", stimmen.length, false, stimmen.length ? stimmen.map((k) => abspieler(k)) : h("p", { class: "leer" }, "Zu jeder geklärten Akte gehört eine Nachricht vom Hinweistelefon.")));
  }

  // ---------- Grundriss (gleiche Anordnung wie der gedruckte Lageplan) ----------
  const RAUM = { // x, y, Breite, Höhe
    wintergarten: [40, 470, 240, 160], massage: [740, 470, 190, 160], flur: [40, 630, 890, 72], technik: [40, 702, 180, 210], umkleide: [325, 702, 150, 210], empfang: [475, 772, 165, 140], arztzimmer: [640, 702, 180, 210], grotte: [560, 50, 330, 210],
  };
  const NEBEN = [["Bistro", 280, 470, 200, 160], ["Ruheraum", 580, 470, 160, 160], ["Werkstatt", 220, 702, 105, 210], ["Foyer", 475, 702, 165, 70], ["Büro", 820, 702, 110, 210]];
  const blume = (x, y) => `<g transform="translate(${x} ${y})">${[0, 60, 120, 180, 240, 300].map((a) => `<path d="M0 0q8-7 17 0" transform="rotate(${a})"/>`).join("")}<circle r="4"/></g>`;
  const MOEBEL = {
    wintergarten: '<path d="M52 484H268M76 472v12M108 472v12M140 472v12M172 472v12M204 472v12M236 472v12"/>' + blume(66, 604) + blume(250, 512) + '<path d="M250 574h14v40h-14z"/>',
    massage: '<rect x="756" y="486" width="62" height="30" rx="8"/><circle cx="768" cy="501" r="6"/><path d="M880 484h38v44h-38z"/><ellipse cx="891" cy="497" rx="5" ry="3.500"/><ellipse cx="907" cy="499" rx="5" ry="3.500"/><ellipse cx="892" cy="514" rx="5" ry="3.500"/><ellipse cx="906" cy="516" rx="5" ry="3.500"/>',
    flur: '<path d="M842 654h30v26h-30zM846 680v11M852 680v11M858 680v11M864 680v11M70 648h50M70 648v9M120 648v9"/>',
    technik: '<path d="M54 860h64v40H54zM64 870h44M64 880h44M64 890h44"/><circle cx="186" cy="880" r="19"/><path d="M186 861v38M167 880h38"/>',
    umkleide: '<path d="M335 868h130v32H335zM351 868v32M367 868v32M383 868v32M399 868v32M415 868v32M431 868v32M447 868v32"/>',
    empfang: '<path d="M486 900v-24h66v12h-54v12z"/>',
    arztzimmer: '<rect x="656" y="866" width="78" height="32" rx="6"/><path d="M676 866v32M778 866v30M763 881h30"/>', grotte: "",
  };
  const NEBENM = '<circle cx="312" cy="500" r="11"/><circle cx="294" cy="500" r="4"/><circle cx="330" cy="500" r="4"/><circle cx="440" cy="500" r="11"/><circle cx="422" cy="500" r="4"/><circle cx="458" cy="500" r="4"/><path d="M296 594h42v16h-42z"/><circle cx="440" cy="600" r="11"/><circle cx="422" cy="600" r="4"/><circle cx="458" cy="600" r="4"/>' + [594, 628, 662, 696].map((x) => `<rect x="${x}" y="484" width="25" height="44" rx="5"/><path d="M${x} 497h25"/>`).join("") + '<path d="M232 870h82v26h-82zM246 883h20M286 876l14 14M300 876l-14 14M836 862h78v34h-78zM846 870h24v16h-24z"/><circle cx="875" cy="848" r="8"/><circle cx="612" cy="737" r="17"/><circle cx="612" cy="737" r="6"/>';
  const tanne = (x, y, g) => `<g transform="translate(${x} ${y}) scale(${g})"><path d="M-3 0h6v9h-6z" fill="#6f5436"/><path d="M0-64L16-37H10L23-17H15L30 3H-30L-15-17H-23L-10-37H-16z" fill="#2d5a5c"/><path d="M0-64L16-37Q4-42-5-35L-16-37zM23-17Q8-24-3-16L-23-17-14-29Q0-32 14-29zM30 3Q14-4 0 2-16-4-30 3L-20-10Q0-14 20-10z" fill="#f4f9f9"/></g>`;
  const rand = Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * 6.2832, x = 725 + Math.cos(a) * 153, y = 155 + Math.sin(a) * 93; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${15 + (i % 3) * 2}" ry="12" transform="rotate(${(i * 47) % 180} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }).join("");
  const AUSSEN = `<g class="aussen"><path d="M24 26${"q15-20 30 0".repeat(30)}" fill="none" stroke="#2d5a5c" stroke-width="7" stroke-linecap="round"/>
    <path d="M94 178V104H226V178z" fill="#8a6643"/><path d="M94 122H226M94 140H226M94 159H226" stroke="#5b3d1c" stroke-width="2"/><path d="M186 44h20v40h-20z" fill="#7a5a3a"/><path d="M144 130h32v48h-32z" fill="#4a3219"/><path d="M106 128h24v20h-24zM190 128h24v20h-24z" fill="#ffd98f"/><path d="M70 112L160 46 250 112Q236 122 222 112 200 124 178 113 156 124 134 113 112 124 96 112 82 121 70 112z" fill="#f4f9f9" stroke="#6e8f94" stroke-width="2"/>
    <path d="M362 112h100l-14 42h-72z" fill="#7fb9bd" stroke="#35595e" stroke-width="3"/><path d="M400 154h24v18h-24z" fill="#5c6d70"/><path d="M366 112l14-20 15 10 13-21 16 18 14-10 20 23z" fill="#f4fbfb" stroke="#6e8f94" stroke-width="2"/><path d="M411 80V58q0-13 14-12h9v11" fill="none" stroke="#35595e" stroke-width="6"/>
    <circle cx="150" cy="318" r="46" fill="#8a6643"/><circle cx="150" cy="318" r="37" fill="#4fa3a6" stroke="#5b3d1c" stroke-width="2"/><path d="M126 306q8-6 16 0t16 0 16 0M130 332q8-6 16 0t16 0" fill="none" stroke="#d3f4f0" stroke-width="3"/>
    <path d="M806 330v68M910 330v68M836 334v62M880 334v62" stroke="#6b4c2c" stroke-width="6"/><path d="M790 396h136v12H790z" fill="#8a6643"/><path d="M778 332L858 266 938 332Q924 342 906 333 882 345 858 334 834 345 812 333 794 342 778 332z" fill="#f4f9f9" stroke="#6e8f94" stroke-width="2"/><circle cx="858" cy="262" r="6" fill="#b9813f"/>
    ${tanne(42, 140, 0.9)}${tanne(292, 160, 0.95)}${tanne(516, 130, 0.85)}${tanne(44, 392, 0.95)}${tanne(300, 330, 0.8)}${tanne(420, 386, 0.7)}${tanne(934, 236, 0.8)}${tanne(700, 380, 0.75)}${tanne(560, 330, 0.65)}
    <path d="M110 432H900V470H110z" fill="#dfe6e2" stroke="#7c9599" stroke-width="2" stroke-dasharray="8 5"/><path d="M110 451H900${Array.from({ length: 25 }, (_, i) => `M${140 + i * 30} 432v38`).join("")}" stroke="#a9babb" stroke-width="1.500"/>
    <text x="160" y="208">Saunahütte</text><text x="412" y="200">Eisbrunnen</text><text x="150" y="392">Kaltbecken</text><text x="858" y="426">Ruhepavillon</text><text x="505" y="458" class="klein">Terrasse</text></g>`;
  function grundriss() {
    const ids = ORTIDS();
    const raum = (id) => {
      const [x, y, w, ho] = RAUM[id], f = ortFertig(id), n = ids.indexOf(id) + 1, o = D.orte[id], flach = id === "flur", cx = x + w / 2, mx = flach ? 485 : cx, my = flach ? y + 36 : id === "grotte" ? 134 : id === "empfang" ? y + 42 : ho > 200 ? y + 62 : y + 62;
      const boden = id === "grotte" ? `<g class="stein">${rand}</g><ellipse class="boden wasser" cx="725" cy="155" rx="146" ry="86"/><path class="wellen" d="M620 118q14-9 28 0t28 0M770 100q14-9 28 0t28 0M640 214q14-9 28 0t28 0 28 0M770 206q14-9 28 0t28 0"/><g class="dunst"><ellipse cx="670" cy="110" rx="62" ry="14"/><ellipse cx="780" cy="190" rx="66" ry="15"/><ellipse cx="730" cy="70" rx="50" ry="12"/></g>` : `<rect class="boden" x="${x}" y="${y}" width="${w}" height="${ho}"/>`;
      return `<a href="#ort/${id}" class="raum${f ? " an" : ""}" data-ort="${id}" aria-label="${esc(o.ort)}, ${f ? "gelöst" : "noch offen"}">${boden}<g class="moebel">${MOEBEL[id]}</g><g class="marke" transform="translate(${mx} ${my})"><g><circle r="25"/>${f ? '<path d="M-11 1l7 8L12-9"/>' : `<text y="9">${n}</text>`}</g></g><text class="rn" x="${flach ? mx + 44 : cx}" y="${flach ? my + 10 : my + 62}" ${flach ? 'style="text-anchor:start"' : ""}>${esc(o.ort)}</text></a>`;
    };
    return aus(`<svg class="plan" viewBox="0 0 970 970" role="group" aria-label="Grundriss der Therme"><defs><pattern id="kachel" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#fff" stroke-opacity=".07"/></pattern><linearGradient id="pschnee" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#94b1b5"/><stop offset="1" stop-color="#cfdedf"/></linearGradient></defs>
      <rect width="970" height="970" fill="url(#pschnee)"/><path d="M0 250q150-26 300 6t330 10 340-22v60q-180 26-340 6T300 290 0 306zM0 930q300-20 520-6t450-8v54H0z" fill="#eef5f5" opacity=".55"/>${AUSSEN}
      <path d="M520 912h76v58h-76z" fill="#a9b9ba"/><path d="M480 470h100v160H480z" fill="#2b5b61"/><g class="neben">${NEBEN.map(([t, x, y, w, ho]) => `<rect class="boden" x="${x}" y="${y}" width="${w}" height="${ho}"/><text class="n-${t.length}" x="${t === "Foyer" ? x + 62 : x + w / 2}" y="${t === "Foyer" ? y + 44 : y + ho / 2 + 8}">${t}</text>`).join("")}<g class="moebel">${NEBENM}</g><text x="530" y="530" class="tuert">Außen-</text><text x="530" y="556" class="tuert">tür</text></g>
      ${["flur", ...ids.filter((x) => x !== "flur")].map(raum).join("")}<rect x="40" y="470" width="890" height="442" fill="url(#kachel)" pointer-events="none"/>
      <g class="wand"><path d="M500 470H40V912H520M596 912H930V470H560"/><path d="M280 470V630M480 470V512M480 584V630M580 470V512M580 584V630M740 470V630M40 630H140M184 630H360M404 630H480M580 630H640M684 630H810M854 630H930M40 702H100M144 702H250M294 702H378M422 702H500M612 702H706M750 702H854M898 702H930M220 702V912M325 702V912M475 702V912M640 702V912M820 702V912M475 772H496M612 772H640"/></g><path d="M504 470v26M556 470v26" stroke="#e0a860" stroke-width="6"/><path d="M40 470V630M40 470H280" stroke="#bfe6e3" stroke-width="4"/>
      <path d="M558 934v-18M550 924l8-10 8 10" fill="none" stroke="#0d2b30" stroke-width="4"/><text x="558" y="960" class="aust">Haupteingang</text><g transform="translate(930 64)" class="nord"><circle r="24"/><path d="M0-18L8 11 0 5-8 11z"/><text y="48">N</text></g></svg>`);
  }
  function seiteTherme() {
    const t = D.web.therme, n = nOrte();
    rahmen("therme", h("div", { class: "seitenkopf" }, h("div", {}, h("h1", {}, t.titel), h("p", {}, t.text)), h("p", { class: "stand" }, h("b", {}, `${n} von 8`), " Orten gelöst")),
      h("div", { class: "planreihe" }, h("div", { class: "planbox" }, grundriss()),
      h("ol", { class: "ortliste" }, ORTIDS().map((id, i) => { const o = D.orte[id], f = ortFertig(id); return h("li", {}, h("a", { href: "#ort/" + id, class: f ? "an" : "" }, h("span", { class: "nr" }, f ? icon("haken") : String(i + 1)), h("span", { class: "ot" }, h("b", {}, o.ort), h("small", {}, o.titel)), h("em", {}, f ? "gelöst" : S.orte[id] && (S.orte[id].spiel || S.orte[id].vers) ? "begonnen" : "offen"))); }))));
  }

  // ---------- Tipps ----------
  // art: Objekt mit get/set für die Zahl der gezeigten Tipps
  function tippkasten(tipps, stand, setz, loesen, beiTipp) {
    const box = h("section", { class: "tipps", "aria-label": "Tipps" });
    const male = (neu) => {
      const n = stand(); box.replaceChildren(h("div", { class: "tk" }, icon("tipp"), n < 3 ? knopf(`Tipp ${n + 1} von 3 zeigen`, () => { setz(n + 1); sichern(); klang.tropfen(); male(true); beiTipp && beiTipp(n + 1); }, "k geist tippk") : knopf("Lösung übernehmen", loesen, "k messing loesung"), n === 2 && h("small", {}, "Der nächste Tipp verrät die Lösung.")),
        ...(n > 0 ? [h("ol", {}, tipps.slice(0, n).map((t) => h("li", {}, t)))] : [])); if (neu) box.lastElementChild.lastElementChild.classList.add("neu");
    }; male(); return box;
  }

  // ---------- Ort ----------
  function pruefe(o, wert) {
    let a = norm(wert); if (o.eingabe === "uhrzeit") a = a.replace(/UHR$/, "").replace(/^(CA|UM|GEGEN)/, "");
    if (o.eingabe === "zahl") a = a.replace(/^(BAND|NR|NUMMER)+/, "").replace(/^0+(?=\d)/, "");
    return !!a && o.antworten.some((x) => norm(x) === a);
  }
  function seiteOrt(id) {
    const o = D.orte[id], st = ortS(id), T = D.web.spiele[o.spiel], Sp = SPIELE[o.spiel], nr = ORTIDS().indexOf(id) + 1;
    const kopf = [hinweg("#therme", "Zum Grundriss"), h("header", { class: "ortkopf" }, h("p", { class: "ortmarke" }, h("span", {}, String(nr)), o.ort), h("h1", {}, o.titel))];
    if (st.fertig) {
      const box = h("div", { class: "spiel fertig" }); rahmen("therme", h("article", { class: "ort" }, kopf, erkenntnis(o), box, naechstes())); Sp.nach && Sp.nach(box, { o, st, T }); if (!box.childNodes.length) box.remove(); return;
    }
    const box = h("div", { class: "spiel " + o.spiel }), fragebox = h("div", { class: "fragebox" }), unten = h("div", { class: "spielfuss" });
    const papier = h("aside", { class: "papier" }, icon("blatt"), h("p", {}, h("small", {}, "Dieses Papier hilft euch"), o.papier));
    let game = null, skip = null, sek = 0;
    const loese = () => { st.fertig = st.spiel = true; sichern(); klang.richtig(); zeige(); if (nOrte() === 4 && !schrittFertig("tatzeit")) melde("Vier Orte sind gelöst. Im Leitfaden ist jetzt der erste Schluss möglich.", "gut"); };
    const frage = (hin) => {
      if (fragebox.childNodes.length) return; const meld = h("p", { class: "meldung", role: "alert" }); let hole;
      const send = (e) => { e.preventDefault(); const w = hole(); if (!w) { meld.textContent = "Wählt oder schreibt zuerst eine Antwort."; return; } if (pruefe(o, w)) return loese(); st.vers++; sichern(); klang.falsch(); meld.textContent = "Das passt noch nicht. Fehlversuche kosten nichts, und unten warten Tipps."; fragebox.classList.remove("wackel"); void fragebox.offsetWidth; fragebox.classList.add("wackel"); };
      let feld;
      if (o.eingabe === "wahl") { feld = h("div", { class: "wahl", role: "radiogroup", "aria-label": o.frage }, o.wahl.map((w) => h("label", {}, h("input", { type: "radio", name: "antwort", value: w }), h("span", {}, w)))); hole = () => (feld.querySelector("input:checked") || {}).value; }
      else { const i = h("input", { id: "antwort", type: "text", inputmode: "numeric", autocomplete: "off", placeholder: o.eingabe === "uhrzeit" ? "z. B. 14:00" : "Nummer" }); feld = i; hole = () => i.value.trim(); if (o.eingabe === "uhrzeit") i.setAttribute("inputmode", "text"); }
      const f = h("form", { onsubmit: send }, h(o.eingabe === "wahl" ? "p" : "label", { class: "frage", for: o.eingabe === "wahl" ? null : "antwort" }, o.frage), feld, h("button", { class: "k", type: "submit" }, "Antwort prüfen"), meld);
      fragebox.append(f); if (hin) setTimeout(() => fragebox.scrollIntoView({ block: "center", behavior: RUHIG.matches ? "auto" : "smooth" }), 500);
    };
    const ctx = { o, st, T, box, ende: beiEnde, versuch() { st.vers++; sichern(); if (st.vers >= 3) zeigSkip(); }, fertig() { if (skip) { skip.remove(); skip = null; } unten.remove(); if (o.eingabe === "keine") return loese(); if (st.spiel) return frage(true); st.spiel = true; sichern(); klang.richtig(); frage(true); } };
    const zeigSkip = () => { if (skip || st.spiel || !unten.isConnected) return; skip = knopf("Spiel überspringen", () => { game && game.aufdecken && game.aufdecken(); ctx.fertig(); }, "k geist skip"); unten.append(h("small", {}, "Klemmt es? Ihr könnt auch gleich zum Ergebnis springen."), skip); };
    const tk = tippkasten(o.hints, () => st.tipps, (n) => { st.tipps = n; }, loese, (n) => game && game.tipp && game.tipp(n));
    rahmen("therme", h("article", { class: "ort" }, kopf, h("p", { class: "intro" }, o.intro), papier, h("p", { class: "anleitung" }, T.kurz), box, unten, fragebox, tk));
    game = Sp(box, ctx) || {}; if (st.tipps && game.tipp) game.tipp(st.tipps);
    if (st.spiel) { frage(false); unten.remove(); } else if (st.vers >= 3) zeigSkip();
    const iv = setInterval(() => { if (++sek >= 45) { zeigSkip(); clearInterval(iv); } }, 1000); beiEnde(() => clearInterval(iv));
  }
  const erkenntnis = (o) => h("section", { class: "erkenntnis" }, h("h2", {}, "Was ihr jetzt wisst"), h("p", { html: fett(o.erkenntnis) }), o.merk && h("p", { class: "merk" }, icon("faden"), h("span", {}, h("small", {}, "Notiert im Leitfaden"), o.merk)));
  const naechstes = () => h("nav", { class: "naechstes", "aria-label": "Weiter" }, h("a", { class: "k", href: "#leitfaden" }, "Zum Leitfaden"), h("a", { class: "k geist", href: "#therme" }, "Zum Grundriss"), h("a", { class: "k geist", href: "#verdaechtige" }, "Zu den Akten"));

  // ---------- Verdächtige ----------
  // Dieselben Zeichnungen wie auf der gedruckten Personenkartei (kommen aus dem Build)
  function portraet(p) { const e = aus(D.web.portraet[p.id]); e.setAttribute("class", "portraet"); e.setAttribute("aria-hidden", "true"); return e; }
  const aktenStand = (id) => { const a = S.akten[id]; return !a || !a.zu ? [0, "Beweise zuordnen"] : a.fertig ? [2, "geklärt"] : [1, "Aussage prüfen"]; };
  function seiteLeute() {
    const t = D.web.verdaechtige;
    rahmen("verdaechtige", h("div", { class: "seitenkopf" }, h("div", {}, h("h1", {}, t.titel), h("p", {}, t.text)), h("p", { class: "stand" }, h("b", {}, `${nAkten()} von 8`), " Akten geklärt")),
      h("section", { class: "opferz" }, portraet({ id: "opfer" }), h("div", {}, h("p", { class: "ortmarke" }, "Das Opfer"), h("h2", {}, `${D.opfer.name}, ${D.opfer.alter}`), h("p", {}, D.opfer.rolle))),
      h("ul", { class: "leute" }, D.personen.map((p) => { const [s, txt] = aktenStand(p.id); return h("li", {}, h("a", { href: "#akte/" + p.id, class: "karte s" + s, "data-akte": p.id }, h("span", { class: "lasche" }, "Band " + p.band), portraet(p), h("span", { class: "kt" }, h("b", {}, p.name), h("small", {}, p.rolle)), h("em", {}, s === 2 && icon("haken"), txt))); })));
  }
  const vergeben = () => { const v = {}; for (const p of D.personen) if (S.akten[p.id] && S.akten[p.id].zu) D.beweise.forEach((b) => { if (b.p === p.id) v[b.n] = p; }); return v; };
  const asservat = (b) => h("article", { class: "asservat f-" + b.form }, h("span", { class: "anr" }, String(b.n)), h("h3", {}, b.titel), b.kopf && h("h4", {}, b.kopf), b.text.map((z) => h("p", {}, z)), b.rand && h("p", { class: "rand" }, b.rand), h("small", {}, b.fund));
  function belegWahl(id, wert, setz, extra) {
    const s = h("select", { id, onchange: () => setz(+s.value) }, h("option", { value: "-1" }, "Beweisstück wählen"), extra, D.beweise.map((b) => h("option", { value: String(b.n) }, `${b.n}  ${b.titel}`))); s.value = String(wert == null ? -1 : wert); return s;
  }
  function seiteAkte(id) {
    const p = D.personen.find((x) => x.id === id), d = D.akten[id], st = akteS(id), eigene = D.beweise.filter((b) => b.p === id);
    const daten = [["Alter", p.alter], ["Armband", p.band], ["Nebenstelle", p.nst], ["Handy", p.handy], ["Schuhgröße", p.schuh], ["Auto", p.auto]];
    const i0 = D.personen.indexOf(p), nx = D.personen.slice(i0 + 1).concat(D.personen.slice(0, i0)).find((x) => !akteFertig(x.id));
    const teile = [hinweg("#verdaechtige", "Alle Akten"), h("header", { class: "aktenkopf" }, portraet(p), h("div", {}, h("p", { class: "ortmarke" }, p.rolle), h("h1", {}, p.name), h("p", {}, p.notiz))), h("dl", { class: "daten" }, daten.map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, String(b)))))];
    const hin = (sel) => setTimeout(() => { const e = $(sel); e && e.scrollIntoView({ block: "start", behavior: RUHIG.matches ? "auto" : "smooth" }); }, 60);
    if (!st.zu) {
      const v = vergeben(), meld = h("p", { class: "meldung", role: "alert" }); let wahl = st.wahl.filter((n) => !v[n]);
      const plaetze = h("div", { class: "plaetze" }), gitter = h("div", { class: "gitter", role: "group", "aria-label": "24 Beweisstücke" });
      const male = () => {
        st.wahl = wahl; plaetze.replaceChildren(...[0, 1, 2].map((i) => { const b = D.beweise[wahl[i] - 1]; return b ? h("button", { type: "button", class: "platz voll", "aria-label": `${b.titel} wieder wegnehmen`, onclick: () => um(b.n) }, h("b", {}, String(b.n)), h("span", {}, weich(b.titel))) : h("span", { class: "platz" }, h("b", {}, "?"), h("span", {}, "frei")); }));
        for (const k of gitter.children) k.setAttribute("aria-pressed", String(wahl.includes(+k.dataset.n))); los.disabled = wahl.length !== 3;
      };
      const um = (n) => { meld.textContent = ""; if (wahl.includes(n)) wahl = wahl.filter((x) => x !== n); else if (wahl.length < 3) wahl = [...wahl, n]; else { meld.textContent = "Drei Plätze sind belegt. Nehmt zuerst ein Stück wieder weg."; return; } klang.klack(); male(); sichern(); };
      D.beweise.forEach((b) => gitter.append(h("button", { type: "button", "data-n": String(b.n), disabled: !!v[b.n], title: v[b.n] ? "Schon vergeben: " + v[b.n].name : null, onclick: () => um(b.n) }, h("b", {}, String(b.n)), h("span", {}, weich(b.titel)), v[b.n] && icon("haken"))));
      const ok = () => { st.zu = true; st.wahl = eigene.map((b) => b.n); sichern(); klang.richtig(); zeige(); hin("#aussage"); };
      const los = knopf("Zuordnung prüfen", () => { const n = wahl.filter((x) => D.beweise[x - 1].p === id).length; if (n === 3) return ok(); klang.falsch(); meld.textContent = n === 0 ? "0 von 3 gehören zu dieser Person." : n === 1 ? "1 von 3 gehört zu dieser Person." : "2 von 3 gehören zu dieser Person."; }, "k");
      male();
      teile.push(h("section", { class: "zuordnung" }, h("h2", {}, "Welche drei Beweisstücke gehören hierher?"), h("p", {}, "Sucht sie erst auf eurem Tisch zusammen und tippt dann die Nummern an."), plaetze, h("div", { class: "reihe" }, los), meld, gitter), tippkasten(d.hints, () => st.tz, (n) => { st.tz = n; }, ok));
    } else {
      teile.push(h("section", { class: "stuecke" }, h("h2", {}, "Beweisstücke dieser Akte"), h("div", { class: "asservate" }, eigene.map(asservat))));
      if (!st.fertig) {
        const meld = h("p", { class: "meldung", role: "alert" });
        const ok = () => { st.fertig = true; st.satz = d.luege; sichern(); klang.richtig(); zeige(); hin("#aussage"); melde(nAkten() === 8 ? "Alle acht Akten sind geklärt." : `${nAkten()} von 8 Akten geklärt.`, "gut"); };
        const saetze = h("div", { class: "saetze", role: "radiogroup", "aria-label": "Sätze der Aussage" }, d.saetze.map((s, i) => h("label", {}, h("input", { type: "radio", name: "satz", value: String(i), checked: st.satz === i, onchange: () => { st.satz = i; sichern(); klang.klack(); } }), h("span", {}, s))));
        const sel = belegWahl("beleg", st.beleg || null, (n) => { st.beleg = n > 0 ? n : 0; sichern(); });
        const los = knopf("Widerspruch prüfen", () => { if (st.satz == null || !st.beleg) { meld.textContent = "Tippt einen Satz an und wählt das Beweisstück dazu."; return; } const a = st.satz === d.luege, b = d.beleg.includes(st.beleg); if (a && b) return ok(); klang.falsch(); meld.textContent = a ? "Der Satz ist tatsächlich falsch. Aber dieses Beweisstück widerlegt ihn nicht." : "Diesen Satz könnt ihr damit nicht widerlegen. Schaut auch auf die anderen Sätze."; }, "k");
        teile.push(h("section", { class: "aussage", id: "aussage" }, h("h2", {}, "Aussage von 2010"), h("p", {}, "Ein Satz ist gelogen. Welcher ist es, und welches der 24 Beweisstücke widerlegt ihn?"), saetze, h("div", { class: "belegz" }, h("label", { for: "beleg" }, "Widerlegt durch"), sel, los), meld), tippkasten(d.lhints, () => st.tl, (n) => { st.tl = n; }, ok));
      } else {
        teile.push(h("section", { class: "aussage geklaert", id: "aussage" }, h("h2", {}, "Aussage von 2010"), h("ul", { class: "saetze" }, d.saetze.map((s, i) => h("li", { class: i === d.luege ? "falsch" : "" }, i === d.luege ? h("s", {}, s) : s, i === d.luege && h("em", {}, `widerlegt durch Beweisstück ${d.beleg.join(" und ")}`))))),
          h("section", { class: "erkenntnis" }, h("h2", {}, "Was dahintersteckt"), h("p", {}, d.aufloesung)), h("h2", { class: "zt" }, "Eine Nachricht vom Hinweistelefon"), abspieler(id),
          h("nav", { class: "naechstes" }, nx ? h("a", { class: "k", href: "#akte/" + nx.id }, "Nächste Akte: " + nx.name) : h("a", { class: "k", href: "#leitfaden" }, "Zum Leitfaden"), h("a", { class: "k geist", href: "#verdaechtige" }, "Alle Akten")));
      }
    }
    rahmen("verdaechtige", h("article", { class: "akte" }, teile));
  }

  // ---------- Leitfaden ----------
  function vorschlaege() {
    const r = [], o = ORTIDS().filter((id) => !ortFertig(id)), a = D.personen.filter((p) => !akteFertig(p.id));
    for (const s of SCHRITTIDS) if (!schrittFertig(s) && !fehlt(s).length) r.push(["#schritt/" + s, D.schritte[s].titel, "Dafür habt ihr jetzt alles beisammen."]);
    const beg = (x, m) => (m[x] && (m[x].spiel || m[x].vers || m[x].tipps || m[x].zu) ? 0 : 1);
    o.sort((x, y) => beg(x, S.orte) - beg(y, S.orte)); a.sort((x, y) => beg(x.id, S.akten) - beg(y.id, S.akten));
    const oV = o.map((id) => ["#ort/" + id, `${D.orte[id].ort}: ${D.orte[id].titel}`, "Legt dieses Papier bereit: " + D.orte[id].papier]);
    const aV = a.map((p) => ["#akte/" + p.id, "Akte " + p.name, akteS(p.id).zu ? "Die Aussage ist noch nicht geprüft." : "Drei Beweisstücke fehlen in dieser Akte."]);
    while (r.length < 3 && (oV.length || aV.length)) { if (oV.length) r.push(oV.shift()); if (r.length < 3 && aV.length) r.push(aV.shift()); }
    for (const t of D.web.wieder) if (r.length < 2) r.push([null, "Notizbuch aufschlagen", t]);
    return r.slice(0, 3);
  }
  function seiteLeitfaden() {
    const t = D.web.leitfaden;
    const kern = D.web.kern.map((k) => {
      const da = k.orte.filter(ortFertig).map((id) => [D.orte[id].merk, "#ort/" + id]); if (k.schritt && schrittFertig(k.schritt)) da.push([k.satz, "#schritt/" + k.schritt]);
      const offen = k.orte.length + (k.schritt ? 1 : 0) - da.length;
      return h("li", { class: "kern" + (offen ? "" : " voll") }, h("h3", {}, k.frage), h("div", {}, h("p", { class: "unter" }, k.unter), da.length > 0 && h("ul", {}, da.map(([m, href]) => h("li", {}, h("a", { href }, m)))), h("p", { class: "offen" }, offen ? (da.length ? viele(offen, "Hinweis fehlt", "Hinweise fehlen") : offen === 1 ? "Noch kein Hinweis" : `Noch kein Hinweis, ${offen} sind zu finden`) : "Beantwortet")));
    });
    const schritte = SCHRITTIDS.map((id, i) => {
      const f = schrittFertig(id), weg = fehlt(id), s = D.schritte[id], frei = !weg.length;
      const pz = id === "tatzeit" ? [Math.min(nOrte(), 4), 4] : id === "alibi" ? [nAkten() + (schrittFertig("tatzeit") ? 1 : 0), 9] : [nOrte() + (schrittFertig("alibi") ? 1 : 0), 9];
      return h("li", { class: "schluss " + (f ? "fertig" : frei ? "frei" : "zu") }, h("span", { class: "nr" }, f ? icon("haken") : frei ? String(i + 1) : icon("schloss")), h("div", {}, h("h3", {}, schrittTitel(id)), f ? h("p", {}, h("a", { href: id === "anklage" ? "#finale" : "#schritt/" + id }, id === "anklage" ? "Zum Schluss des Falls" : "Noch einmal ansehen")) : frei ? h("a", { class: "k messing", href: "#schritt/" + id }, "Jetzt angehen") : [h("p", {}, "Es fehlt: " + weg.join(", ") + "."), h("progress", { max: pz[1], value: pz[0], "aria-label": "Fortschritt" })]));
    });
    rahmen("leitfaden", h("div", { class: "seitenkopf" }, h("div", {}, h("h1", {}, t.titel), h("p", {}, t.text)), h("p", { class: "stand" }, h("b", {}, `${nOrte()} von 8`), " Orten, ", h("b", {}, `${nAkten()} von 8`), " Akten")),
      S.finale > 1 && h("p", { class: "geloest" }, h("a", { class: "k messing", href: "#finale" }, D.finale.titel + ": zur Urkunde")),
      S.finale < 2 && h("section", { class: "jetzt" }, h("h2", {}, "Was könnten wir als Nächstes tun?"), h("ul", {}, vorschlaege().map(([href, a, b]) => h("li", {}, href ? h("a", { href }, h("b", {}, a), h("small", {}, b), icon("weiter")) : h("button", { type: "button", onclick: notizbuch }, h("b", {}, a), h("small", {}, b), icon("weiter")))))),
      h("div", { class: "lfspalten" }, h("section", {}, h("h2", {}, "Die sechs Fragen"), h("ul", { class: "kerne" }, kern)), h("section", {}, h("h2", {}, "Die drei Schlüsse"), h("ol", { class: "schluesse" }, schritte))));
  }

  // ---------- Schlussschritte ----------
  function seiteSchritt(id) {
    const s = D.schritte[id], st = schrittS(id), meld = h("p", { class: "meldung", role: "alert" });
    const kopf = [hinweg("#leitfaden", "Zum Leitfaden"), h("header", { class: "ortkopf" }, h("p", { class: "ortmarke" }, D.web.schrittNeutral[id]), h("h1", {}, s.titel)), h("p", { class: "intro" }, s.text)];
    const ok = () => { st.fertig = true; if (id === "anklage" && !S.ende) S.ende = Date.now(); sichern(); klang.richtig(); if (id === "anklage") location.hash = "#finale"; else zeige(); };
    let koerper;
    if (st.fertig && id !== "anklage") koerper = [erkenntnis(s), id === "alibi" && h("ul", { class: "alibiliste" }, D.personen.map((p) => { const l = s.loesung[p.id]; return h("li", { class: l[0] ? "" : "ohne" }, h("b", {}, p.name), h("span", {}, l[0] ? `${l[0]}  ${D.beweise[l[0] - 1].titel}` : "kein Beleg")); })), naechstes()];
    else {
      const f = id === "tatzeit" ? zeitstrahl(s, st, ok, meld) : id === "alibi" ? alibis(s, st, ok, meld) : anklage(s, st, ok, meld);
      koerper = [f, meld, tippkasten(s.hints, () => st.tipps, (n) => { st.tipps = n; }, ok)];
    }
    rahmen("leitfaden", h("article", { class: "ort schritt" }, kopf, koerper));
  }
  function zeitstrahl(s, st, ok, meld) {
    const A = 1080, E = 1380, w = st.wahl || (st.wahl = [1290, 1330]), spur = h("div", { class: "spur" }), namen = ["Frühestens", "Spätestens"];
    for (let m = A; m <= E; m += 15) spur.append(h("i", { class: m % 60 ? "" : "voll", style: `left:${((m - A) / (E - A)) * 100}%` }, m % 60 ? null : h("span", {}, String(m / 60))));
    const balken = h("b", { class: "fenster" }), griffe = [0, 1].map((i) => h("button", { type: "button", class: "griff g" + i, role: "slider", "aria-label": namen[i], "aria-valuemin": String(A), "aria-valuemax": String(E) }));
    spur.append(balken, ...griffe); const anz = [0, 1].map(() => h("output", {}));
    const male = () => { [0, 1].forEach((i) => { griffe[i].style.left = ((w[i] - A) / (E - A)) * 100 + "%"; griffe[i].setAttribute("aria-valuenow", String(w[i])); griffe[i].setAttribute("aria-valuetext", uhr(w[i]) + " Uhr"); anz[i].textContent = uhr(w[i]); }); balken.style.left = ((w[0] - A) / (E - A)) * 100 + "%"; balken.style.width = ((w[1] - w[0]) / (E - A)) * 100 + "%"; };
    const setz = (i, m) => { m = klemm(Math.round(m), A, E); if (i === 0) w[0] = Math.min(m, w[1]); else w[1] = Math.max(m, w[0]); meld.textContent = ""; male(); sichern(); };
    griffe.forEach((g, i) => {
      g.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key]; if (d) { e.preventDefault(); setz(i, w[i] + d * (e.shiftKey ? 10 : 1)); } };
      g.onpointerdown = (e) => { e.preventDefault(); g.focus(); g.setPointerCapture(e.pointerId); const r = spur.getBoundingClientRect(), off = e.clientX - (r.left + ((w[i] - A) / (E - A)) * r.width); g.onpointermove = (v) => setz(i, A + ((v.clientX - off - r.left) / r.width) * (E - A)); };
      g.onpointerup = g.onpointercancel = () => (g.onpointermove = null);
    });
    male();
    return h("div", { class: "zeitstrahl" }, spur, h("div", { class: "steller" }, [0, 1].map((i) => h("fieldset", {}, h("legend", {}, namen[i]), h("div", {}, [-10, -1].map((d) => knopf("−" + -d, () => setz(i, w[i] + d), "k geist", { "aria-label": `${namen[i]}: ${-d} Minuten früher` })), anz[i], [1, 10].map((d) => knopf("+" + d, () => setz(i, w[i] + d), "k geist", { "aria-label": `${namen[i]}: ${d} Minuten später` })))))),
      knopf("Zeitfenster prüfen", () => { const a = Math.abs(w[0] - minuten(s.von)) <= s.toleranz, b = Math.abs(w[1] - minuten(s.bis)) <= s.toleranz; if (a && b) return ok(); klang.falsch(); meld.textContent = a ? "Der Beginn passt, das Ende noch nicht." : b ? "Das Ende passt, der Beginn noch nicht." : "Dieses Zeitfenster passt noch nicht zu euren Funden."; }, "k"));
  }
  function alibis(s, st, ok, meld) {
    const w = st.wahl || (st.wahl = {});
    return h("div", { class: "alibis" }, h("ul", {}, D.personen.map((p) => h("li", {}, h("label", { for: "al-" + p.id }, portraet(p), p.name), belegWahl("al-" + p.id, w[p.id], (n) => { if (n < 0) delete w[p.id]; else w[p.id] = n; meld.textContent = ""; sichern(); }, h("option", { value: "0" }, "Kein Beleg vorhanden"))))),
      knopf("Alibis prüfen", () => { const da = Object.keys(w).length; if (da < 8) { meld.textContent = `Es ${8 - da === 1 ? "fehlt noch eine Person" : `fehlen noch ${8 - da} Personen`}.`; return; } const n = D.personen.filter((p) => s.loesung[p.id].includes(w[p.id])).length; if (n === 8) return ok(); klang.falsch(); meld.textContent = `${n} von 8 stimmen.`; }, "k"));
  }
  function anklage(s, st, ok, meld) {
    const w = st.wahl || (st.wahl = {});
    return h("div", { class: "anklage" }, s.fragen.map((f, i) => h("fieldset", {}, h("legend", {}, h("span", {}, String(i + 1)), f.f), h("div", { class: "wahl" }, f.w.map((t, j) => h("label", {}, h("input", { type: "radio", name: f.id, value: String(j), checked: w[f.id] === j, onchange: () => { w[f.id] = j; meld.textContent = ""; sichern(); klang.klack(); } }), h("span", {}, t)))))),
      knopf("Anklage erheben", () => { const da = Object.keys(w).length; if (da < 5) { meld.textContent = `${da} von 5 Fragen sind beantwortet.`; return; } const n = s.fragen.filter((f) => w[f.id] === f.a).length; if (n === 5) return ok(); klang.falsch(); meld.textContent = `Das Gericht sagt: ${n} von 5 Antworten stimmen.`; }, "k rot gross"));
  }

  // ================= MINISPIELE =================
  // Jedes Spiel: (box, ctx) => { aufdecken(), tipp(n) }. ctx.fertig() schaltet die Frage frei. nach() zeigt das Ergebnis später wieder.
  const SPIELE = {};
  const punkt = (svg, e) => { const r = svg.getBoundingClientRect(), v = svg.viewBox.baseVal; return [((e.clientX - r.left) / r.width) * v.width + v.x, ((e.clientY - r.top) / r.height) * v.height + v.y]; };

  // ---------- Zwei Tonspuren ----------
  SPIELE.tonlabor = (box, { T, o, ende, fertig, st }) => {
    const text = Object.values(D.audio)[0].text[0]; let dur = 19, pv = [], ph = [], bufs = null, quellen = [], g1, g2, t0 = 0, an = false, raf = 0, f = 0, gemeldet = !!st.spiel;
    const N = 220;
    { let r = 7; const z = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < N; i++) { const s = i / N; pv.push(s < 0.05 || s > 0.96 || Math.sin(i / 9) > 0.86 ? 0.04 : 0.25 + z() * 0.65 * (0.5 + 0.5 * Math.abs(Math.sin(i / 2.7)))); } const n = T.schlaege; for (let i = 0; i < N; i++) { const p = (i / N) * (n + 0.35) - 0.3, k = p - Math.floor(p); ph.push(p < 0 || p > n ? 0.03 : 0.05 + 0.95 * Math.exp(-k * 5.5)); } }
    const cv = h("canvas", { class: "spurbild", role: "img", "aria-label": T.ohneTon }), regler = h("input", { type: "range", min: 0, max: 100, value: 0, id: "filter" }), sub = h("p", { class: "unterzeile" }, "„" + text + "“"), stand = h("p", { class: "lage", role: "status" }, T.weiter);
    const bt = h("button", { type: "button", class: "play", "aria-label": "Aufnahme abspielen" }, icon("play")), tz = h("span", { class: "tz" }, "0:00");
    box.append(h("div", { class: "labor" }, h("div", { class: "titelleiste" }, h("span", {}, T.fenster), h("i"), h("i"), h("i")), cv, sub, h("div", { class: "laborpult" }, bt, tz, h("div", { class: "regler" }, h("label", { for: "filter" }, T.regler), regler, h("div", { class: "enden" }, h("span", {}, T.links), h("span", {}, T.rechts)))), stand), h("p", { class: "klein" }, T.ohneTon));
    const pos = () => (an ? Math.min(dur, AC.currentTime - t0) : 0);
    const male = () => {
      const w = cv.clientWidth, ho = cv.clientHeight, dp = Math.min(2, devicePixelRatio || 1); if (!w) return; if (cv.width !== Math.round(w * dp)) { cv.width = Math.round(w * dp); cv.height = ho * dp; }
      const c = cv.getContext("2d"); c.setTransform(dp, 0, 0, dp, 0, 0); c.fillStyle = "#06191c"; c.fillRect(0, 0, w, ho); c.strokeStyle = "#143c42"; c.lineWidth = 1;
      for (let x = 0; x < w; x += w / 19) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, ho); c.stroke(); } for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(0, (ho * i) / 6); c.lineTo(w, (ho * i) / 6); c.stroke(); }
      const b = w / N; for (let i = 0; i < N; i++) { const a = pv[i] * (1 - f) * (ho * 0.44), g = ph[i] * (0.1 + 0.9 * f) * (ho * 0.44); c.fillStyle = "#e0a860"; c.globalAlpha = 0.25 + 0.75 * f; c.fillRect(i * b, ho / 2 - g, Math.max(1, b - 0.6), g * 2 + 1); c.fillStyle = "#8fd6d3"; c.globalAlpha = 0.85 * (1 - f); c.fillRect(i * b, ho / 2 - a, Math.max(1, b - 0.6), a * 2 + 1); }
      c.globalAlpha = 1; if (an) { const x = (pos() / dur) * w; c.fillStyle = "#fff"; c.fillRect(x - 1, 0, 2, ho); }
    };
    const misc = () => { if (g1) { g1.gain.setTargetAtTime((1 - f) ** 1.6, AC.currentTime, 0.04); g2.gain.setTargetAtTime(0.1 + 0.9 * f, AC.currentTime, 0.04); } sub.style.opacity = 1 - f * 0.95; };
    const stop = () => { quellen.forEach((s) => { try { s.stop(); } catch { /* schon aus */ } }); quellen = []; an = false; cancelAnimationFrame(raf); bt.replaceChildren(icon("play")); bt.setAttribute("aria-label", "Aufnahme abspielen"); male(); };
    const lauf = () => { if (!an) return; tz.textContent = zeit(pos()); male(); if (pos() >= dur) return stop(); raf = requestAnimationFrame(lauf); };
    const spiel = async () => {
      stillAlles(); const a = ac(); if (!bufs) { bufs = []; for (const k of Object.keys(D.ton).filter((x) => x.includes("_")).sort().reverse()) { const t = await tonLaden(k); if (t) bufs.push(await dekodiere(t).catch(() => null)); } if (bufs.length !== 2 || bufs.includes(null)) bufs = []; else ladeBild(); }
      g1 = a.createGain(); g2 = a.createGain(); g1.connect(a.destination); g2.connect(a.destination); g1.gain.value = (1 - f) ** 1.6; g2.gain.value = 0.1 + 0.9 * f; t0 = a.currentTime + 0.05;
      if (bufs.length) bufs.forEach((b, i) => { const s = a.createBufferSource(); s.buffer = b; s.connect(i ? g2 : g1); s.start(t0); quellen.push(s); });
      else for (let n = 0; n < T.schlaege; n++) for (const [m, v] of [[1, 0.2], [2.02, 0.09], [2.74, 0.06], [5.4, 0.02]]) { const s = a.createOscillator(), g = a.createGain(), t = t0 + ((n + 0.3) / (T.schlaege + 0.35)) * dur; s.frequency.value = 196 * m; g.gain.setValueAtTime(0, a.currentTime); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6 / Math.sqrt(m)); s.connect(g).connect(g2); s.start(t); s.stop(t + 2.8); quellen.push(s); }
      an = true; bt.replaceChildren(icon("pause")); bt.setAttribute("aria-label", "Aufnahme anhalten"); lauf();
    };
    const ladeBild = () => { dur = Math.max(bufs[0].duration, bufs[1].duration); pv = spitzen(bufs[0], N); ph = spitzen(bufs[1], N).map((v) => v ** 1.3); male(); };
    // Echte Kurven schon vor dem ersten Abspielen zeigen
    (async () => { const r = []; for (const k of Object.keys(D.ton).filter((x) => x.includes("_")).sort().reverse()) { const t = await tonLaden(k); if (t) r.push(await dekodiere(t).catch(() => null)); } if (r.length === 2 && !r.includes(null)) { bufs = r; ladeBild(); } })();
    bt.onclick = () => (an ? stop() : spiel());
    const setz = () => { f = regler.value / 100; misc(); male(); if (f >= 0.8) { stand.textContent = T.bereit; if (!gemeldet) { gemeldet = true; setTimeout(fertig, 900); } } else stand.textContent = T.weiter; };
    regler.oninput = setz; requestAnimationFrame(male); addEventListener("resize", male); ende(() => { stop(); removeEventListener("resize", male); });
    return { aufdecken() { gemeldet = true; regler.value = 100; setz(); } };
  };
  SPIELE.tonlabor.nach = (box) => box.append(abspieler(Object.keys(D.audio)[0]));

  // ---------- Verteilerschrank ----------
  SPIELE.kabel = (box, { T, o, fertig, st }) => {
    const n = o.kabel.length, ZIEL = [4, 2, 5, 0, 1, 3], W1 = [2, 0, 4, 1, 5, 3], W2 = [1, 3, 5, 0, 2, 4], W3 = [3, 1, 4, 5, 0, 2], X = [62, 104, 146, 190, 232], Y = (i) => 62 + i * 76;
    const FARB = ["#4f8d93", "#6fa7a8", "#3c747c", "#5e9a9c", "#83b3b1", "#47828a"], pfade = o.kabel.map((_, i) => {
      const p = [[X[0], Y(i)], [X[1], Y(W1[i]) + 10], [X[2], Y(W2[i]) - 12], [X[3], Y(W3[i]) + 8], [X[4], Y(ZIEL[i])]]; let d = `M${p[0]}`;
      for (let k = 0; k < 4; k++) { const a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], e = p[Math.min(4, k + 2)], s = 0.17; const c1 = k ? [b[0] + (c[0] - a[0]) * s, b[1] + (c[1] - a[1]) * s] : [b[0] + 26, b[1]], c2 = k < 3 ? [c[0] - (e[0] - b[0]) * s, c[1] - (e[1] - b[1]) * s] : [c[0] - 26, c[1]]; d += `C${c1} ${c2} ${c}`; } return d; });
    const geraet = (name, i) => { const y = Y(i), [a, b] = name.includes(" ") ? name.split(" ") : ["", name]; return `<g class="geraet" data-z="${i}"><rect x="238" y="${y - 27}" width="118" height="54" rx="6"/><circle cx="238" cy="${y}" r="7" class="buchse"/>${a ? `<path d="M250 ${y - 13}q9-7 18 0v5h-5v-3h-8v3h-5zM252 ${y - 4}h14l3 13h-20z" class="tel"/><text x="277" y="${y - 3}" class="t1">${esc(a)}</text><text x="277" y="${y + 14}">${esc(b)}</text>` : `<path d="M249 ${y - 20}h96v13h-96z" class="tel"/><circle cx="258" cy="${y - 13.5}" r="2.500" fill="#1d1f20"/><circle cx="336" cy="${y - 13.5}" r="2.500" fill="#1d1f20"/><text x="297" y="${y + 13}" text-anchor="middle">${esc(b)}</text>`}</g>`; };
    const svg = aus(`<svg viewBox="0 0 360 500" class="schrank" role="img" aria-label="${T.schrank}"><rect width="360" height="500" rx="8" fill="#31383a"/><rect x="8" y="8" width="344" height="484" rx="4" fill="#20282a" stroke="#4b5658"/><path d="M8 34h344" stroke="#4b5658"/><text x="20" y="27" class="klapp">${T.schrank}</text><g fill="#4b5658"><circle cx="336" cy="21" r="5"/><circle cx="318" cy="21" r="5"/></g><rect x="14" y="40" width="46" height="444" fill="#c9cfcb"/>${o.kabel.map(([nr], i) => `<rect x="18" y="${Y(i) - 15}" width="30" height="30" rx="3" fill="#fff"/><text x="33" y="${Y(i) + 7}" text-anchor="middle" class="nst">${nr}</text><circle cx="${X[0] - 6}" cy="${Y(i)}" r="7" class="buchse"/>`).join("")}${pfade.map((d, i) => `<g class="kab" data-i="${i}"><path d="${d}" stroke="#12181a" stroke-width="11"/><path d="${d}" stroke="${FARB[i]}" stroke-width="7"/><path d="${d}" stroke="#fff" stroke-opacity=".25" stroke-width="1.500" transform="translate(-1 -1.500)"/></g>`).join("")}<path class="spurz" fill="none"/>${o.kabel.map(([, g], i) => geraet(g, ZIEL[i])).join("")}</svg>`);
    const lage = h("p", { class: "lage", role: "status" }), nummern = h("div", { class: "nummern", role: "group", "aria-label": "Nebenstellen" });
    const spur = $(".spurz", svg); let akt = -1, lo = 0, hi = 0, fertigEinmal = !!st.spiel; const M = 240;
    box.append(svg, nummern, h("div", { class: "reihe" }, knopf(T.zurueck, () => dehn(-20), "k geist"), knopf(T.weiter, () => dehn(20), "k")), lage);
    const linien = [...svg.querySelectorAll(".kab path:first-child")], laenge = linien.map((p) => p.getTotalLength()), pkte = linien.map((p, i) => Array.from({ length: M + 1 }, (_, k) => { const q = p.getPointAtLength((laenge[i] * k) / M); return [q.x, q.y]; }));
    const male = () => {
      [...nummern.children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === akt))); svg.querySelectorAll(".geraet").forEach((g) => g.classList.remove("an")); if (akt < 0) return;
      const L = laenge[akt]; spur.setAttribute("d", pfade[akt]); spur.setAttribute("stroke-dasharray", `0 ${(L * lo) / M} ${(L * (hi - lo)) / M} ${L}`);
      if (hi >= M - 9) { svg.querySelector(`[data-z="${ZIEL[akt]}"]`).classList.add("an"); }
      if (lo <= 9 && hi >= M - 9) { hi = M; lage.textContent = T.ende.replace("{n}", o.kabel[akt][0]).replace("{g}", o.kabel[akt][1]); if (!fertigEinmal) { fertigEinmal = true; fertig(); } } else lage.textContent = "";
    };
    const dehn = (d) => { if (akt < 0) akt = 0; hi = klemm(hi + d, 6, M); if (hi >= M - 9) hi = M; if (lo > hi - 6) lo = 0; if (d > 0 && lo > 9 && hi === M) lo = Math.max(0, lo - 20); klang.klack(); male(); };
    o.kabel.forEach(([nr], i) => nummern.append(h("button", { type: "button", onclick: () => { akt = i; lo = 0; hi = 14; klang.klack(); male(); } }, nr)));
    const nah = (i, x, y, a, b) => { let bd = 1e9, bk = 0; for (let k = Math.max(0, a); k <= Math.min(M, b); k++) { const d = (pkte[i][k][0] - x) ** 2 + (pkte[i][k][1] - y) ** 2; if (d < bd) { bd = d; bk = k; } } return [Math.sqrt(bd), bk]; };
    svg.onpointerdown = (e) => {
      const [x, y] = punkt(svg, e); if (x < 52) { const i = o.kabel.findIndex((_, i) => Math.abs(Y(i) - y) < 24); if (i >= 0) { akt = i; lo = 0; hi = 14; male(); } }
      else { let best = [18, -1, 0]; for (let i = 0; i < n; i++) { const [d, k] = nah(i, x, y, 0, M); if (d - (i === akt && k > lo - 16 && k < hi + 16 ? 9 : 0) < best[0]) best = [d, i, k]; } if (best[1] < 0) return; if (best[1] === akt && best[2] > lo - 24 && best[2] < hi + 24) { lo = Math.min(lo, best[2]); hi = Math.max(hi, best[2]); } else { akt = best[1]; lo = Math.max(0, best[2] - 7); hi = Math.min(M, best[2] + 7); } klang.klack(); male(); }
      svg.setPointerCapture(e.pointerId); svg.onpointermove = (v) => { const [a, b] = punkt(svg, v), [d, k] = nah(akt, a, b, lo - 26, hi + 26); if (d < 24 && (k < lo || k > hi)) { lo = Math.min(lo, k); hi = Math.max(hi, k); male(); } };
    };
    svg.onpointerup = svg.onpointercancel = () => (svg.onpointermove = null);
    return { tipp(t) { if (t >= 2) { akt = n - 1; lo = 0; hi = Math.max(hi, 14); male(); } }, aufdecken() { fertigEinmal = true; akt = n - 1; lo = 0; hi = M; male(); } };
  };

  // ---------- Streifen aus dem Reißwolf ----------
  const ganzesBlatt = (o, cls = "") => h("div", { class: "blattganz " + cls }, h("b", {}, o.protokoll.kopf), o.protokoll.zeilen.map((z) => h("span", {}, z)));
  SPIELE.schredder = (box, { T, o, fertig, st, ende }) => {
    if (st.spiel) { box.append(ganzesBlatt(o)); return {}; }
    const N = 10, R = 34; let folge; do folge = misch([...Array(N).keys()]); while (folge.filter((v, i) => v === i).length > 1);
    const tisch = h("div", { class: "tisch", role: "group", "aria-label": "Papierstreifen. Mit den Pfeiltasten verschieben." }), lage = h("p", { class: "lage", role: "status" }); box.append(tisch, lage); let wahl = null, zu = false;
    const blatt = () => h("div", { class: "blattinhalt", "aria-hidden": "true" }, aus('<svg viewBox="0 0 340 330" preserveAspectRatio="none"><circle cx="226" cy="236" r="64" fill="none" stroke="#a9794a" stroke-opacity=".35" stroke-width="7"/><circle cx="226" cy="236" r="58" fill="none" stroke="#a9794a" stroke-opacity=".2" stroke-width="2"/><path d="M0 318L340 292" stroke="#2f5fa0" stroke-opacity=".35" stroke-width="2"/><path d="M8 48H332" stroke="#26282b" stroke-width="1.500"/></svg>'), h("b", {}, o.protokoll.kopf), o.protokoll.zeilen.map((z) => h("span", {}, z)));
    const teile = [...Array(N).keys()].map((i) => h("button", { type: "button", class: "streifen", "data-s": String(i), style: `--i:${i};--dreh:${((i * 7) % 5) - 2};--ab:${((i * 11) % 9) - 4}` }, blatt()));
    const male = () => { folge.forEach((s, p) => { teile[s].style.setProperty("--p", p); teile[s].setAttribute("aria-label", `Streifen an Platz ${p + 1}`); teile[s].classList.toggle("wahl", wahl === s); teile[s].style.zIndex = ""; }); };
    const pruef = () => { if (zu || folge.some((v, i) => v !== i)) return; zu = true; wahl = null; male(); tisch.classList.add("ganz"); lage.textContent = T.fertig; klang.richtig(); setTimeout(() => { if (!box.isConnected) return; tisch.replaceWith(ganzesBlatt(o, "neu")); fertig(); }, RUHIG.matches ? 100 : 1500); };
    const schieb = (s, ziel) => { const v = folge.indexOf(s); if (v === ziel || ziel < 0 || ziel >= N) return false; folge.splice(v, 1); folge.splice(ziel, 0, s); male(); return true; };
    teile.forEach((t, s) => {
      t.onkeydown = (e) => { if (zu) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); schieb(s, folge.indexOf(s) + d); klang.klack(); pruef(); } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tipp(s); } };
      t.onpointerdown = (e) => {
        if (zu) return; e.preventDefault(); t.focus({ preventScroll: true }); t.setPointerCapture(e.pointerId); const r = tisch.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY; let zieht = false;
        t.onpointermove = (v) => { const dx = v.clientX - x0; if (!zieht && Math.abs(dx) + Math.abs(v.clientY - y0) > 7) { zieht = true; t.classList.add("zieht"); wahl = null; } if (zieht) { const b = r.width / N, x = klemm(v.clientX - r.left - b / 2, -b / 3, r.width - b * 0.66); if (schieb(s, klemm(Math.floor((v.clientX - r.left) / b), 0, N - 1))) klang.klack(); t.style.setProperty("--zx", x + "px"); t.style.zIndex = 5; } };
        t.onpointerup = t.onpointercancel = () => { t.onpointermove = t.onpointerup = t.onpointercancel = null; t.classList.remove("zieht"); if (zieht) { male(); pruef(); } else tipp(s); };
      };
    });
    const tipp = (s) => { klang.klack(); if (wahl == null) wahl = s; else { if (wahl !== s) { const a = folge.indexOf(wahl), b = folge.indexOf(s); folge[a] = s; folge[b] = wahl; } wahl = null; } male(); pruef(); };
    tisch.append(...teile); male();
    return { aufdecken() { zu = true; tisch.isConnected && tisch.replaceWith(ganzesBlatt(o)); } };
  };
  SPIELE.schredder.nach = (box, { o }) => box.append(ganzesBlatt(o));

  // ---------- Zahlenschloss ----------
  function spindInhalt(o) {
    let d = "M0 62"; for (let i = 0; i < 6; i++) { const x = i * 62 + (i === 3 ? -14 : 0); d += i === 3 ? `L${x + 8} 62q7-40 16 14q8 34 16 4q8-26 18-16l8 0` : `L${x + 8} 62q5-9 10 0h5l3 6 5-56 6 74 4-24h6q12 26 24 2`; } d += "L380 62";
    return h("div", { class: "spindinhalt" }, h("figure", { class: "bogen1" }, h("figcaption", {}, Object.values(o.inhalt)[0].map((z, i) => h(i === 2 ? "strong" : "span", {}, z))), aus(`<svg viewBox="0 0 380 110" aria-hidden="true"><defs><pattern id="mm" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" fill="none" stroke="#e59a8c" stroke-width=".6"/></pattern><pattern id="cm" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#d9705f" stroke-width="1"/></pattern></defs><rect width="380" height="110" fill="#fdeee9"/><rect width="380" height="110" fill="url(#mm)"/><rect width="380" height="110" fill="url(#cm)"/><path d="${d}" fill="none" stroke="#1d2a44" stroke-width="2" stroke-linejoin="round"/></svg>`)),
      h("figure", { class: "bogen2" }, Object.values(o.inhalt)[1].map((z, i) => { const m = z.match(/^\[X\]\s*(.*)/); return i === 0 ? h("b", {}, z) : m ? h("p", { class: "kreuz" }, aus('<svg viewBox="0 0 24 24" aria-label="angekreuzt"><path d="M3 3h18v18H3z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M1 4Q12 11 23 22M22 1Q13 10 2 23" fill="none" stroke="#1f3f8f" stroke-width="3" stroke-linecap="round"/></svg>'), m[1]) : h("p", { class: i === 3 ? "sig" : "" }, z); })));
  }
  SPIELE.spind = (box, { T, o, fertig, versuch }) => {
    const code = o.antworten[0], n = code.length, w = Array(n).fill(0); let zu = false;
    const raeder = w.map((_, i) => {
      const r = h("div", { class: "rad", role: "spinbutton", tabindex: 0, "aria-label": `Rad ${i + 1}`, "aria-valuemin": "0", "aria-valuemax": "9" }), male = () => { r.replaceChildren(...[9, 0, 1].map((d) => h("span", { "aria-hidden": "true" }, String((w[i] + d) % 10)))); r.setAttribute("aria-valuenow", String(w[i])); };
      const dreh = (d) => { if (zu) return; w[i] = (w[i] + d + 10) % 10; klang.klack(); male(); };
      r.onkeydown = (e) => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); dreh(d); } else if (/^\d$/.test(e.key)) { w[i] = +e.key; klang.klack(); male(); const nx = r.parentElement.nextElementSibling; nx && $(".rad", nx).focus(); } };
      r.onpointerdown = (e) => { let y = e.clientY; r.setPointerCapture(e.pointerId); r.onpointermove = (v) => { while (v.clientY - y > 30) { y += 30; dreh(-1); } while (v.clientY - y < -30) { y -= 30; dreh(1); } }; }; r.onpointerup = r.onpointercancel = () => (r.onpointermove = null);
      r.addEventListener("wheel", (e) => { e.preventDefault(); dreh(e.deltaY > 0 ? 1 : -1); }, { passive: false }); male();
      return h("div", { class: "radbox" }, h("button", { type: "button", "aria-label": `Rad ${i + 1} hoch`, onclick: () => dreh(1) }, icon("hoch")), r, h("button", { type: "button", "aria-label": `Rad ${i + 1} runter`, onclick: () => dreh(-1) }, icon("runter")));
    });
    const liste = h("ol", { class: "versuche", "aria-live": "polite" }, h("li", { class: "leer" }, T.leer)), tuer = h("div", { class: "tuer" }, h("div", { class: "schlitze" }, h("i"), h("i"), h("i")), h("span", { class: "spnr" }, "01"), h("div", { class: "schloss" }, raeder), h("button", { type: "button", class: "k messing", onclick: () => zieh() }, T.knopf));
    box.append(h("div", { class: "spindrahmen" }, h("div", { class: "innen", "aria-hidden": "true" }, h("i"), h("i")), tuer), h("div", { class: "vlegende" }, h("span", {}, h("i", { class: "voll" }), T.voll), h("span", {}, h("i", { class: "halb" }), T.halb)), liste);
    const auf = () => { zu = true; klang.tuer(); tuer.classList.add("offen"); setTimeout(fertig, RUHIG.matches ? 50 : 1300); };
    const zieh = () => {
      if (zu) return; const g = w.join(""); if (g === code) return auf(); let v = 0; const a = [], b = []; for (let i = 0; i < n; i++) if (g[i] === code[i]) v++; else { a.push(g[i]); b.push(code[i]); } let hb = 0; for (const x of a) { const k = b.indexOf(x); if (k >= 0) { hb++; b.splice(k, 1); } }
      $(".leer", liste)?.remove(); liste.prepend(h("li", { "aria-label": `${g}: ${v} richtig am richtigen Platz, ${hb} richtig am falschen Platz` }, h("b", {}, g), h("span", {}, Array(v).fill(0).map(() => h("i", { class: "voll" })), Array(hb).fill(0).map(() => h("i", { class: "halb" })), !v && !hb && h("small", {}, "keine Ziffer")))); while (liste.children.length > 8) liste.lastChild.remove();
      klang.falsch(); tuer.classList.remove("ruckt"); void tuer.offsetWidth; tuer.classList.add("ruckt"); if (liste.children.length >= 5) { versuch(); versuch(); versuch(); }
    };
    return { aufdecken() { zu = true; } };
  };
  SPIELE.spind.nach = (box, { o, T }) => box.append(h("p", { class: "anleitung" }, T.nach), spindInhalt(o));

  // ---------- Balkenwaage ----------
  const FORM = ["52% 48% 46% 54%/58% 52% 48% 42%", "46% 54% 52% 48%/48% 58% 42% 52%", "56% 44% 50% 50%/52% 48% 52% 48%"];
  SPIELE.waage = (box, { T, fertig, versuch, st }) => {
    const N = 12; let leicht, seite, runde, protokoll, modus, gluehen = false, zu = false, winkel = 0, raf = 0;
    const svg = aus(`<svg viewBox="0 0 400 236" class="waagebild" aria-hidden="true"><path d="M150 228h100l-14-16h-72z" fill="#5b3d1c"/><path d="M194 212l3-160h6l3 160z" fill="#b9813f"/><circle cx="200" cy="48" r="9" fill="#d9a45f" stroke="#7d5424" stroke-width="2"/><path d="M200 60v40" class="zeiger" stroke="#26282b" stroke-width="3"/><path d="M178 104q22 9 44 0" fill="none" stroke="#7d5424" stroke-width="2"/><g class="balken"><path d="M70 45q130-16 260 0v6q-130-9-260 0z" fill="#c8934e" stroke="#7d5424"/><circle cx="72" cy="48" r="5" fill="#7d5424"/><circle cx="328" cy="48" r="5" fill="#7d5424"/></g>${["l", "r"].map((s) => `<g class="schale ${s}"><path d="M0 0L-54 104M0 0L54 104" stroke="#8c6a3d" stroke-width="1.500"/><path d="M-62 104H62Q50 126 0 126T-62 104z" fill="#c8934e" stroke="#7d5424" stroke-width="1.500"/><g class="last"></g></g>`).join("")}</svg>`);
    const lage = h("p", { class: "lage", role: "status" }), steine = h("div", { class: "steine", role: "group", "aria-label": "Zwölf Steine" }), liste = h("ol", { class: "wprot" });
    const wieg = knopf(T.wiegen, () => messen(), "k"), leer = knopf(T.leeren, () => { seite.fill(0); klang.klack(); male(); dreh(0); }, "k geist"), nenn = knopf(T.benennen, () => { modus = modus ? 0 : 1; male(); }, "k messing");
    box.append(svg, h("p", { class: "restw" }), steine, h("div", { class: "reihe" }, wieg, leer, nenn), lage, liste);
    const stell = (a) => { winkel = a; const r = (a * Math.PI) / 180, dx = 128 * Math.cos(r), dy = 128 * Math.sin(r); $(".balken", svg).setAttribute("transform", `rotate(${a} 200 48)`); $(".zeiger", svg).setAttribute("transform", `rotate(${a} 200 48)`); $(".l", svg).setAttribute("transform", `translate(${200 - dx} ${48 - dy})`); $(".r", svg).setAttribute("transform", `translate(${200 + dx} ${48 + dy})`); };
    const dreh = (ziel, danach) => { cancelAnimationFrame(raf); if (RUHIG.matches) { stell(ziel); danach && danach(); return; } const a = winkel, t0 = performance.now(), D1 = danach ? 1500 : 500; const f = (t) => { const p = Math.min(1, (t - t0) / D1); stell(ziel + (a - ziel) * Math.exp(-4.5 * p) * Math.cos(p * 9) * (1 - p)); if (p < 1) raf = requestAnimationFrame(f); else danach && danach(); }; raf = requestAnimationFrame(f); };
    const auf = (s) => seite.map((v, i) => (v === s ? i : -1)).filter((i) => i >= 0);
    const male = () => {
      [["l", 1], ["r", 2]].forEach(([k, s]) => { const a = auf(s); $(`.${k} .last`, svg).innerHTML = a.map((i, j) => { const r = Math.floor(j / 4), c = j % 4, m = Math.min(4, a.length - r * 4); return `<g transform="translate(${(c - (m - 1) / 2) * 27} ${93 - r * 19})"><ellipse rx="14" ry="10.500" fill="#33373b" stroke="#15171a"/><text y="5" text-anchor="middle">${i + 1}</text></g>`; }).join(""); });
      [...steine.children].forEach((b, i) => { b.dataset.wo = seite[i]; b.classList.toggle("glueh", gluehen && i === leicht); b.setAttribute("aria-label", `Stein ${i + 1}, ${["auf dem Tuch", "linke Schale", "rechte Schale"][seite[i]]}`); });
      $(".restw", box).textContent = `Noch ${3 - runde} ${runde === 2 ? "Wägung" : "Wägungen"}`; wieg.disabled = runde >= 3 || !!modus || !auf(1).length || !auf(2).length; leer.disabled = !!modus; nenn.textContent = modus ? T.doch : T.benennen; nenn.disabled = !!modus && runde >= 3; nenn.hidden = nenn.disabled; box.classList.toggle("benennen", !!modus); if (modus) lage.textContent = T.waehlt;
      liste.replaceChildren(...protokoll.map((p) => h("li", {}, p)));
    };
    const neu = () => { leicht = Math.floor(Math.random() * N); seite = Array(N).fill(0); runde = 0; protokoll = []; modus = 0; stell(0); male(); };
    const messen = () => { const g = (s) => auf(s).reduce((a, i) => a + (i === leicht ? 9 : 10), 0), l = g(1), r = g(2), nrs = (s) => auf(s).map((i) => i + 1).join(", "); wieg.disabled = leer.disabled = nenn.disabled = true; lage.textContent = ""; klang.klack(); dreh(l === r ? 0 : klemm((r - l) * 9, -13, 13), () => { if (!box.isConnected) return; runde++; const e = l === r ? T.gleich : l > r ? T.links : T.rechts; protokoll.push(`${nrs(1)} gegen ${nrs(2)}: ${e}`); if (runde >= 3) modus = 1; nenn.disabled = false; male(); lage.textContent = runde >= 3 ? `${e} ${T.waehlt}` : e; }); };
    for (let i = 0; i < N; i++) steine.append(h("button", { type: "button", class: "stein", style: `border-radius:${FORM[i % 3]}`, onclick: () => {
      if (zu) return; if (modus) { if (i === leicht) { zu = true; gluehen = true; male(); lage.textContent = T.gefunden.replace("{n}", i + 1); klang.richtig(); setTimeout(fertig, RUHIG.matches ? 300 : 1800); } else { klang.falsch(); versuch(); neu(); lage.textContent = T.falsch; } return; }
      seite[i] = (seite[i] + 1) % 3; klang.klack(); if (Math.abs(winkel) > 0.1) dreh(0); lage.textContent = ""; male(); } }, String(i + 1)));
    neu(); return { tipp(n) { if (n >= 3) { gluehen = true; male(); } } };
  };
  SPIELE.waage.nach = (box, { T }) => box.append(aus('<svg viewBox="0 0 300 130" class="kerbe" aria-hidden="true"><ellipse cx="150" cy="112" rx="104" ry="11" fill="#000" opacity=".15"/><path d="M52 74q4-46 74-52 40-4 66 8l-9 13 15 5 10-10q42 16 40 40-6 34-96 34-98 2-100-38z" fill="#2c3034"/><path d="M70 58q24-26 74-26" fill="none" stroke="#6b7278" stroke-width="5" stroke-linecap="round" opacity=".6"/><path d="M192 30l-9 13 15 5 10-10z" fill="#54595e"/><g fill="#fff"><path d="M188 38l3-3 3 3-3 3zM196 42l2.500-2.500L201 42l-2.500 2.500zM198 34l2-2 2 2-2 2z"/></g></svg>'));

  // ---------- Schneeprofil ----------
  SPIELE.schnee = (box, { T, o, fertig, st, versuch }) => {
    const E = 6, Y0 = 372, { spur, gesamt } = o.messwerte, oben = Y0 - gesamt * E, fest = 7 * E, sohle = Y0 - fest, delle = sohle - spur * E; // 1 mm = 6 Einheiten
    const koern = Array.from({ length: 90 }, (_, i) => `<circle cx="${(i * 71) % 360}" cy="${oben + 8 + ((i * 137) % (gesamt * E - 12))}" r="${1 + (i % 3) * 0.6}" fill="#fff" opacity=".8"/>`).join("");
    const flaeche = `M0 ${oben}H118C140 ${oben} 138 ${delle} 160 ${delle}H252C274 ${delle} 272 ${oben} 294 ${oben}H360V${Y0}H0z`;
    const svg = aus(`<svg viewBox="0 0 360 440" class="profil" role="img" aria-label="Schnitt durch den Schnee"><defs><linearGradient id="sn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7fbfb"/><stop offset="1" stop-color="#c4d8dc"/></linearGradient><clipPath id="sk"><path d="${flaeche}"/></clipPath></defs><rect width="360" height="440" fill="#123940"/><text x="12" y="28" class="hellt">${T.luft}</text>
      <path d="${flaeche}" fill="url(#sn)"/><g clip-path="url(#sk)">${koern}<path d="M0 ${oben + 70}q90-8 180 0t180 0M0 ${oben + 150}q90 8 180 0t180 0M0 ${oben + 220}q90-7 180 0t180 0" fill="none" stroke="#a9c3c9" stroke-width="1.200" stroke-dasharray="5 6"/><path d="M138 ${oben - 9}C150 ${oben + 90} 152 ${sohle} 160 ${sohle}H252C260 ${sohle} 262 ${oben + 90} 274 ${oben - 9}" fill="none" stroke="#a9c3c9" stroke-width="1.200" stroke-dasharray="3 5"/></g>
      <path d="M156 ${sohle}h26v7h7v-7h12v7h7v-7h12v7h7v-7h29v${fest}H156z" fill="#7e9ea6"/><path d="M156 ${sohle}H256" stroke="#a5322b" stroke-width="2"/><text x="206" y="${sohle + 27}" text-anchor="middle" class="dunkt">${T.spur}</text>
      <rect y="${Y0}" width="360" height="68" fill="#6f8f97"/><path d="M0 ${Y0}H360" stroke="#a5322b" stroke-width="2"/><text x="180" y="${Y0 + 30}" text-anchor="middle" class="hellt">${T.boden}</text><g class="lineal" tabindex="0" role="slider" aria-label="Lineal. Mit den Pfeiltasten verschieben." aria-valuemin="0" aria-valuemax="60" aria-valuenow="0"><rect class="lk" width="66" height="${60 * E + 34}" rx="3"/>${Array.from({ length: 61 }, (_, m) => `<path d="M0 ${(60 - m) * E}h${m % 10 === 0 ? 26 : m % 5 === 0 ? 19 : 11}"/>${m % 10 === 0 ? `<text x="31" y="${(60 - m) * E + (m === 60 ? 12 : 5)}">${m}</text>` : ""}`).join("")}<text x="33" y="${60 * E + 25}" text-anchor="middle" class="mm">mm</text></g></svg>`);
    const lin = $(".lineal", svg); let x = 14, y0 = Y0 + 24; const setz = (nx, ny, fang) => { x = klemm(nx, -4, 298); y0 = klemm(ny, 150, 432); if (fang) for (const l of [Y0, sohle]) if (Math.abs(y0 - l) < 4) y0 = l; lin.setAttribute("transform", `translate(${x} ${y0 - 60 * E})`); }; setz(x, y0);
    svg.onpointerdown = (e) => { if (!e.target.closest(".lineal")) return; e.preventDefault(); lin.focus({ preventScroll: true }); svg.setPointerCapture(e.pointerId); const [a, b] = punkt(svg, e), dx = a - x, dy = b - y0; svg.onpointermove = (v) => { const [c, d] = punkt(svg, v); setz(c - dx, d - dy, true); }; }; svg.onpointerup = svg.onpointercancel = () => (svg.onpointermove = null);
    lin.onkeydown = (e) => { const s = e.shiftKey ? 30 : 3, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (d) { e.preventDefault(); setz(x + d[0], y0 + d[1], false); } };
    const lage = h("p", { class: "lage", role: "status" }), gut = {};
    const feld = (id, text, wert) => { const i = h("input", { id, type: "text", inputmode: "numeric", maxlength: 3, autocomplete: "off" }), l = h("div", { class: "mess" }, h("label", { for: id }, text), h("span", {}, i, " mm")); if (st.spiel) { i.value = wert; l.classList.add("ok"); gut[id] = 1; } const p = () => { const v = parseInt(i.value, 10); if (isNaN(v)) return false; if (Math.abs(v - wert) <= 1) { i.value = wert; gut[id] = 1; l.classList.add("ok"); return true; } delete gut[id]; l.classList.remove("ok"); return false; }; return { l, i, p, wert, id }; };
    const a = feld("mspur", T.a, spur), b = feld("mges", T.b, gesamt);
    const pruef = (e) => { e.preventDefault(); const r = [a, b].map((f) => (f.i.value.trim() ? f.p() : null)); if (r[0] && r[1]) { lage.textContent = T.fertig; if (!st.spiel) fertig(); } else if (r.includes(false)) { lage.textContent = (r.includes(true) ? "Eine Messung stimmt. " : "") + T.nochmal; klang.falsch(); versuch(); } else lage.textContent = r.includes(true) ? T.passt + " Jetzt noch die andere Stelle." : "Tragt ein, was ihr ablest."; };
    box.append(svg, h("form", { class: "messungen", onsubmit: pruef }, a.l, b.l, h("button", { class: "k", type: "submit" }, "Messung eintragen")), lage);
    return { aufdecken() { a.i.value = spur; b.i.value = gesamt; a.p(); b.p(); } };
  };

  // ---------- Beschlagener Spiegel ----------
  SPIELE.spiegel = (box, { T, o, fertig, st, ende }) => {
    const m = o.spiegel.match(/^(\S+) (\S+) (\S+) (\S+)$/), zeilen = m ? m.slice(1) : [o.spiegel], W = 360, H = 420;
    const cv = h("canvas", { width: W * 2, height: H * 2, class: "spiegelglas", role: "img", "aria-label": "Spiegel" }), lage = h("p", { class: "lage", role: "status" }, ""); let dampf = st.spiel ? 1 : 0, halt = 0, fertigE = !!st.spiel, wischN = 0;
    const neuC = () => { const c = document.createElement("canvas"); c.width = W * 2; c.height = H * 2; const x = c.getContext("2d"); x.scale(2, 2); return [c, x]; }, [grund, g] = neuC(), [schrift, s] = neuC(), [dick, d] = neuC(), c = cv.getContext("2d");
    { const v = g.createLinearGradient(0, 0, W, H); v.addColorStop(0, "#1c4a50"); v.addColorStop(0.5, "#2c6268"); v.addColorStop(1, "#12343a"); g.fillStyle = v; g.fillRect(0, 0, W, H); g.fillStyle = "#0e2a2f"; for (const [x, w] of [[30, 90], [136, 90], [242, 90]]) { g.fillStyle = "#0b2327"; g.fillRect(x, 60, w, 210); g.fillStyle = "#86a9ad"; g.beginPath(); g.ellipse(x + w / 2, 268, w / 2, 26, 0, Math.PI, 0); g.fill(); g.fillStyle = "#e9f2f2"; for (let i = 0; i < 16; i++) { g.globalAlpha = 0.7; g.beginPath(); g.arc(x + 6 + ((i * 37) % (w - 12)), 70 + ((i * 53) % 170), 1.6, 0, 7); g.fill(); } g.globalAlpha = 1; } g.globalAlpha = 0.09; g.fillStyle = "#fff"; g.beginPath(); g.moveTo(40, 0); g.lineTo(150, 0); g.lineTo(20, H); g.lineTo(0, H); g.lineTo(0, 120); g.fill(); g.globalAlpha = 1; }
    const nebel = (x, a) => { x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, W, H); x.fillStyle = `rgba(222,234,233,${a})`; x.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${0.05 + (i % 5) * 0.03})`; x.beginPath(); x.arc((i * 83) % W, (i * 191) % H, 2 + (i % 7) * 2.4, 0, 7); x.fill(); } };
    nebel(s, 0.86); nebel(d, 0.97);
    const schreib = () => { s.globalCompositeOperation = "destination-out"; s.fillStyle = "#000"; s.textAlign = "center"; s.textBaseline = "middle"; [104, 96, 96, 100].forEach((z, i) => { if (!zeilen[i]) return; s.save(); s.translate(W / 2 + [-8, 6, -4, 40][i], 66 + i * 94); s.rotate([-0.04, 0.02, -0.02, 0.05][i]); s.font = `${z}px "Reenie Beanie", cursive`; s.fillText(zeilen[i], 0, 0, 320); s.lineWidth = 2.4; s.strokeStyle = "#000"; s.strokeText(zeilen[i], 0, 0, 320); s.restore(); }); s.fillRect(W / 2 + 8, 384, 2.4, 22); };
    const male = () => { c.setTransform(2, 0, 0, 2, 0, 0); c.globalAlpha = 1; c.drawImage(grund, 0, 0, W, H); c.globalAlpha = dampf; c.drawImage(schrift, 0, 0, W, H); c.drawImage(dick, 0, 0, W, H); c.globalAlpha = 1; };
    document.fonts.load('90px "Reenie Beanie"').catch(() => {}).then(() => { schreib(); if (st.spiel) d.clearRect(0, 0, W, H); male(); });
    const anteil = () => { const im = d.getImageData(80, 40, W * 2 - 160, H * 2 - 120).data; let n = 0, w = 0; for (let i = 3; i < im.length; i += 4 * 97) { n++; if (im[i] < 90) w++; } return w / n; };
    const wisch = (x1, y1, x2, y2, r = 27) => { d.globalCompositeOperation = "destination-out"; d.lineCap = "round"; for (const [b, a] of [[r * 2, 0.45], [r * 1.5, 1]]) { d.lineWidth = b; d.strokeStyle = `rgba(0,0,0,${a})`; d.beginPath(); d.moveTo(x1, y1); d.lineTo(x2, y2 + 0.01); d.stroke(); } male(); };
    const pruef = () => { if (!fertigE && anteil() > 0.62) { fertigE = true; d.clearRect(0, 0, W, H); male(); cv.setAttribute("aria-label", o.spiegel); lage.textContent = T.fertig; fertig(); } };
    const lauf = () => { if (!halt) return; dampf = Math.min(1, dampf + 0.014); male(); balken.value = dampf; if (dampf >= 1) { halt = 0; lage.textContent = T.jetzt; w1.disabled = false; return; } requestAnimationFrame(lauf); };
    const start = () => { if (dampf < 1 && !halt) { halt = 1; lauf(); } }, stopp = () => { if (halt) { halt = 0; if (dampf < 1) lage.textContent = T.mehr; } };
    const balken = h("progress", { max: 1, value: dampf, "aria-label": "Dampf" }), dk = h("button", { type: "button", class: "k dampfk", onpointerdown: (e) => { e.preventDefault(); dk.setPointerCapture(e.pointerId); start(); }, onpointerup: stopp, onpointercancel: stopp, oncontextmenu: (e) => e.preventDefault(), onkeydown: (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); start(); } }, onkeyup: stopp, onblur: stopp }, T.knopf);
    const w1 = knopf(T.wisch, () => { const y = 50 + (wischN % 7) * 54; wisch(10, y, W - 10, y + 4, 36); wischN++; klang.tropfen(); pruef(); }, "k geist"); w1.disabled = dampf < 1;
    cv.onpointerdown = (e) => { if (dampf < 0.6) { lage.textContent = T.mehr; return; } e.preventDefault(); cv.setPointerCapture(e.pointerId); const p = (v) => { const r = cv.getBoundingClientRect(); return [((v.clientX - r.left) / r.width) * W, ((v.clientY - r.top) / r.height) * H]; }; let [x, y] = p(e); wisch(x, y, x, y); cv.onpointermove = (v) => { const [a, b] = p(v); wisch(x, y, a, b); x = a; y = b; }; }; cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = null; pruef(); };
    box.append(h("div", { class: "spiegelrahmen" }, cv), balken, h("div", { class: "reihe" }, dk, w1), lage); male(); ende(() => (halt = 0));
    return { aufdecken() { fertigE = true; dampf = 1; d.clearRect(0, 0, W, H); male(); cv.setAttribute("aria-label", o.spiegel); } };
  };

  // ---------- Duftkurve ----------
  SPIELE.duft = (box, { T, o, fertig, st }) => {
    const ORT = [5.2, 1.6, 3.1, 7.7, 4.1, 6.4], HOCH = [0.72, 0.66, 1, 0.62, 0.55, 0.84], BREIT = [0.42, 0.36, 0.4, 0.44, 0.34, 0.38], FARBE = ["#d8a93a", "#dd7f2f", "#a9c9cf", "#4f7a4a", "#8fd0b5", "#e4d44a"];
    const an = new Set(st.spiel ? o.mischung : []); let zu = !!st.spiel; const X = (t) => 20 + t * 36, kurve = (menge) => Array.from({ length: 181 }, (_, i) => { const t = i / 20; let v = 0; o.duefte.forEach((n, k) => { if (menge.has(n)) v += HOCH[k] * Math.exp(-(((t - ORT[k]) / BREIT[k]) ** 2)); }); return v; });
    const ziel = kurve(new Set(o.mischung)), pfad = (v) => v.map((y, i) => `${i ? "L" : "M"}${X(i / 20).toFixed(1)} ${(206 - y * 160).toFixed(1)}`).join("");
    const svg = aus(`<svg viewBox="0 0 364 250" class="kurve" role="img" aria-label="Duftkurve"><rect width="364" height="250" fill="#fbfaf4"/><g stroke="#d9dfd6">${Array.from({ length: 10 }, (_, i) => `<path d="M${X(i)} 14V206"/>`).join("")}${[46, 86, 126, 166].map((y) => `<path d="M20 ${y}H344"/>`).join("")}</g><path d="M20 14V206H344" fill="none" stroke="#26282b" stroke-width="1.500"/><g class="achse">${Array.from({ length: 10 }, (_, i) => `<text x="${X(i)}" y="222" text-anchor="middle">${i}</text>`).join("")}<text x="344" y="242" text-anchor="end">Minuten</text></g><path d="${pfad(ziel)}L344 206L20 206z" fill="#a5322b" opacity=".16"/><path d="${pfad(ziel)}" fill="none" stroke="#a5322b" stroke-width="2.500" stroke-dasharray="7 5"/><path class="eure" fill="none" stroke="#1d7378" stroke-width="3.500" stroke-linejoin="round"/></svg>`);
    const lage = h("p", { class: "lage", role: "status" }), flak = h("div", { class: "flakons", role: "group", "aria-label": "Sechs Düfte" });
    const male = () => { const v = kurve(an); $(".eure", svg).setAttribute("d", pfad(v)); [...flak.children].forEach((b, i) => b.setAttribute("aria-pressed", String(an.has(o.duefte[i])))); let a = 0, s = 0; v.forEach((y, i) => { a += Math.abs(y - ziel[i]); s += Math.max(y, ziel[i]); }); const p = Math.round((1 - a / s) * 100); lage.textContent = `${T.deckung}: ${p} %`; if (p === 100) { lage.textContent = T.fertig; if (!zu) { zu = true; setTimeout(fertig, 700); } } };
    o.duefte.forEach((n, i) => flak.append(h("button", { type: "button", onclick: () => { an.has(n) ? an.delete(n) : an.add(n); klang.tropfen(); male(); } }, aus(`<svg viewBox="0 0 40 56" aria-hidden="true"><path d="M15 3h10v9H15z" fill="#26282b"/><path d="M15 12h10v6q9 4 9 13v16q0 6-6 6H12q-6 0-6-6V31q0-9 9-13z" fill="#fff" stroke="#6d7a7a" stroke-width="1.500"/><path class="fuell" d="M8 32h24v15q0 4-4 4H12q-4 0-4-4z" fill="${FARBE[i]}"/></svg>`), h("span", {}, n))));
    box.append(svg, h("p", { class: "legende" }, h("span", { class: "l1" }, T.labor), h("span", { class: "l2" }, T.eure)), flak, lage); male();
    return { aufdecken() { zu = true; an.clear(); o.mischung.forEach((x) => an.add(x)); male(); } };
  };

  // ================= FINALE =================
  const RAUMBILD = `<svg class="vraum" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><radialGradient id="kegel" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffdf9e" stop-opacity=".5"/><stop offset="1" stop-color="#ffdf9e" stop-opacity="0"/></radialGradient><linearGradient id="tischg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b6a45"/><stop offset="1" stop-color="#3a2b1d"/></linearGradient></defs><rect width="1200" height="700" fill="#081a1d"/><path d="M0 0H1200V470H0z" fill="#0c2429"/><path d="M0 470H1200" stroke="#17393f" stroke-width="3"/><rect x="390" y="120" width="420" height="190" fill="#0a1c20" stroke="#1d454c" stroke-width="8"/><path d="M430 300L560 130M480 300L610 130" stroke="#1b4047" stroke-width="10" opacity=".5"/><path d="M600 0V70" stroke="#000" stroke-width="5"/><path d="M540 104Q548 66 600 66t60 38z" fill="#26282b"/><ellipse cx="600" cy="104" rx="56" ry="8" fill="#ffe7b5"/><path d="M544 106L230 560H970L656 106z" fill="url(#kegel)"/><g fill="#050f11"><path d="M470 560V420q0-14 14-14h40q14 0 14 14v140z" opacity=".9"/><path d="M536 480q4-74 64-78 60 4 66 78l6 90H530z"/><ellipse cx="601" cy="362" rx="33" ry="40"/></g><path d="M300 540H900L980 700H220z" fill="url(#tischg)"/><ellipse cx="600" cy="580" rx="230" ry="34" fill="#ffdf9e" opacity=".18"/><g transform="translate(706 556)"><path d="M0 0h96l10 36H-8z" fill="#26282b"/><circle cx="28" cy="16" r="9" fill="#51575c"/><circle cx="64" cy="16" r="9" fill="#51575c"/><circle class="rotlicht" cx="90" cy="8" r="4" fill="#e2493e"/></g><path d="M392 566l84-8 14 34-92 8z" fill="#e7eeec"/><path d="M406 572l58-6M408 580l62-6M411 588l48-5" stroke="#8fa3a3" stroke-width="2"/></svg>`;
  function finale() {
    if (S.finale >= 2) return geloest(); const F = D.web.finale, ks = Object.keys(D.audio), k = ks[ks.length - 1], a = D.audio[k];
    document.body.className = "dunkel"; const cont = h("div", { class: "verhoer" }); app.replaceChildren(h("main", { class: "finale", id: "inhalt" }, aus(RAUMBILD), cont)); scrollTo(0, 0);
    let i = -1, au = null, cues = null, letzt = false;
    const abs = h("div", { class: "gest", "aria-live": "polite" }), steuer = h("div", { class: "fsteuer" });
    const schluss = knopf(F.ende, () => { stillAlles(); S.finale = 2; sichern(); klang.tuer(); zeige(); }, "k messing gross"); schluss.hidden = true;
    const zeigAbs = (n) => { if (n === i) return; i = n; const p = [...abs.children]; p.forEach((e, j) => { e.hidden = j > n; e.classList.toggle("jetzt", j === n); }); if (p[n]) p[n].scrollIntoView({ block: "center", behavior: RUHIG.matches ? "auto" : "smooth" }); if (n === a.text.length - 1) { letzt = true; if (!au) schluss.hidden = false; } };
    const lesen = () => { stillAlles(); au = null; const z = knopf(F.zurueck, () => zeigAbs(Math.max(0, i - 1)), "k geist"), w = knopf(F.weiter, () => { if (i < a.text.length - 1) zeigAbs(i + 1); if (i === a.text.length - 1) w.hidden = true; klang.klack(); }, "k messing"); steuer.replaceChildren(z, w); aufbau(); i = i < 0 ? -1 : i; const s = Math.max(0, i); i = -1; zeigAbs(s); w.focus({ preventScroll: true }); if (letzt) schluss.hidden = false; };
    const aufbau = () => { if (!abs.childNodes.length) abs.append(...a.text.map((t) => h("p", { hidden: true }, t))); cont.replaceChildren(h("p", { class: "az" }, a.label), abs, h("div", { class: "fpult" }, steuer, schluss)); };
    const hoeren = (t) => {
      au = new Audio(t.url); laeuft = au; cues = t.cues.length === a.text.length ? t.cues : satzZeiten(a.text, null, t.dur).map((x) => x.von); const dur = () => (isFinite(au.duration) && au.duration) || t.dur || 1;
      const bt = h("button", { type: "button", class: "play gross", "aria-label": "Pause" }, icon("pause")), tz = h("span", { class: "tz" }, ""), leiste = h("input", { type: "range", min: 0, max: 1000, value: 0, "aria-label": "Stelle im Geständnis" });
      const zk = knopf(F.zurueck, () => { const x = au.currentTime, n = Math.max(0, i); au.currentTime = cues[x - cues[n] > 3 ? n : Math.max(0, n - 1)] || 0; stand(); }, "k geist");
      const stand = () => { const x = au.currentTime; tz.textContent = `${zeit(x)} / ${zeit(dur())}`; leiste.value = (x / dur()) * 1000; let n = 0; cues.forEach((c, j) => { if (x >= c - 0.15) n = j; }); zeigAbs(n); };
      bt.onclick = () => (au.paused ? au.play().catch(lesen) : au.pause()); leiste.oninput = () => { au.currentTime = (leiste.value / 1000) * dur(); stand(); };
      au.onplay = au.onpause = () => { bt.replaceChildren(icon(au.paused ? "play" : "pause")); bt.setAttribute("aria-label", au.paused ? "Abspielen" : "Pause"); }; au.ontimeupdate = stand; au.onended = () => { schluss.hidden = false; schluss.focus({ preventScroll: true }); }; au.onerror = lesen;
      steuer.replaceChildren(h("div", { class: "fleiste" }, bt, leiste, tz), h("div", { class: "reihe" }, zk, knopf(F.lesen, lesen, "k geist"))); aufbau(); zeigAbs(0); au.play().catch(() => {});
    };
    tonLaden(k).then((t) => {
      if (S.finale === 0) { S.finale = 1; sichern(); }
      cont.replaceChildren(h("p", { class: "az" }, F.ort), h("h1", { tabindex: -1 }, a.label), h("p", { class: "vor" }, F.vor), h("div", { class: "reihe" }, t && knopf(F.start, () => hoeren(t), "k messing gross"), knopf(t ? F.lesen : F.weiter, lesen, t ? "k geist" : "k messing gross"))); $("h1", cont).focus({ preventScroll: true });
    });
  }
  function lichtschnee(cv) { // Schnee fällt ins Becken und steigt als Licht wieder auf
    const c = cv.getContext("2d"); let w, ho, y0, fl = [], li = [], ri = [], tot = false; const gross = () => { const dp = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; ho = cv.clientHeight; y0 = ho * 0.8; cv.width = w * dp; cv.height = ho * dp; c.setTransform(dp, 0, 0, dp, 0, 0); };
    const flocke = (y) => ({ x: Math.random() * w, y, r: 0.8 + Math.random() * 2.2, p: Math.random() * 7, z: y0 + Math.random() * ho * 0.14 });
    const bild = (t) => {
      if (tot || !cv.isConnected) return; c.clearRect(0, 0, w, ho);
      for (const f of fl) { f.y += 0.35 + f.r * 0.4; f.x += Math.sin(t / 1700 + f.p) * 0.35; if (f.y > f.z) { ri.push({ x: f.x, y: f.z, r: 1, a: 0.6 }); li.push({ x: f.x, y: f.z, r: f.r, v: 0.3 + Math.random() * 0.5, a: 1, p: f.p }); Object.assign(f, flocke(-5)); } c.globalAlpha = 0.75; c.fillStyle = "#fff"; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); c.fill(); }
      c.strokeStyle = "#ffe2a6"; ri = ri.filter((r) => r.a > 0.02); for (const r of ri) { r.r += 0.5; r.a *= 0.965; c.globalAlpha = r.a; c.beginPath(); c.ellipse(r.x, r.y, r.r * 2.2, r.r * 0.6, 0, 0, 7); c.stroke(); }
      li = li.filter((l) => l.a > 0.02).slice(-140); for (const l of li) { l.y -= l.v; l.x += Math.sin(t / 900 + l.p) * 0.4; l.a *= 0.9945; const R = l.r * 7, g = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, R); g.addColorStop(0, "rgba(255,226,160,.95)"); g.addColorStop(0.25, "rgba(255,196,110,.45)"); g.addColorStop(1, "rgba(255,190,100,0)"); c.globalAlpha = l.a; c.fillStyle = g; c.beginPath(); c.arc(l.x, l.y, R, 0, 7); c.fill(); }
      c.globalAlpha = 1; if (!RUHIG.matches) requestAnimationFrame(bild);
    };
    requestAnimationFrame((t) => { gross(); fl = Array.from({ length: Math.min(130, Math.round((w * ho) / 8000)) }, () => flocke(Math.random() * y0)); if (RUHIG.matches) li = Array.from({ length: 40 }, () => ({ x: Math.random() * w, y: y0 * (0.2 + Math.random() * 0.8), r: 1 + Math.random() * 2, v: 0, a: 0.8, p: 0 })); bild(t); }); addEventListener("resize", gross); beiEnde(() => { tot = true; removeEventListener("resize", gross); });
  }
  function dauerText() { const m = Math.max(1, Math.round(S.sek / 60)), st = Math.floor(m / 60), r = m % 60; return [st && `${st} ${st === 1 ? "Stunde" : "Stunden"}`, (r || !st) && `${r} ${r === 1 ? "Minute" : "Minuten"}`].filter(Boolean).join(" und "); }
  function geloest() {
    const F = D.finale, U = D.web.finale.urkunde, cv = h("canvas", { class: "flocken", "aria-hidden": "true" }); document.body.className = "dunkel ende";
    const tipps = Object.values(S.orte).reduce((a, x) => a + (x.tipps || 0), 0) + Object.values(S.akten).reduce((a, x) => a + (x.tz || 0) + (x.tl || 0), 0) + Object.values(S.schritte).reduce((a, x) => a + (x.tipps || 0), 0);
    const datum = new Date(S.ende || Date.now()).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
    app.replaceChildren(h("main", { class: "schlussbild", id: "inhalt" }, h("div", { class: "becken", "aria-hidden": "true" }), cv,
      h("section", { class: "erloest" }, h("p", { class: "az" }, "Akte " + D.meta.nr), h("h1", { tabindex: -1 }, F.titel), F.text.map((t) => h("p", {}, t))),
      h("section", { class: "umschlag" }, aus('<svg viewBox="0 0 240 160" aria-hidden="true"><path d="M8 20h224v132H8z" fill="#ead9b8"/><path d="M8 152l84-74M232 152l-84-74" stroke="#c4a772" stroke-width="2"/><path d="M8 20l112 82L232 20z" fill="#f4e7cb" stroke="#c4a772" stroke-width="2"/><circle cx="120" cy="98" r="22" fill="#a5322b"/><text x="120" y="108" text-anchor="middle" font-size="28" fill="#f6dcc0" font-family="Fraunces,serif">2</text></svg>'), h("p", { class: "gross" }, F.umschlag)),
      h("p", { class: "gratulation" }, F.gruss),
      h("section", { class: "urkunde" }, h("h2", {}, U.kopf), h("p", {}, U.a), h("p", { class: "namen" }, D.meta.ermittler.join(" & ")), h("p", {}, U.b), h("dl", {}, h("div", {}, h("dt", {}, U.dauer), h("dd", {}, dauerText())), h("div", {}, h("dt", {}, U.tipps), h("dd", {}, String(tipps))), h("div", {}, h("dt", {}, "Ahlen, den"), h("dd", {}, datum))), aus(SIEGEL())),
      h("div", { class: "reihe mitte" }, knopf(U.drucken, () => print(), "k geist"), h("a", { class: "k geist", href: "#leitfaden" }, "Zurück in die Akte")), h("details", { class: "nochmal" }, h("summary", {}, D.audio[Object.keys(D.audio).pop()].label), abspieler(Object.keys(D.audio).pop()))));
    lichtschnee(cv); $("h1").focus({ preventScroll: true }); scrollTo(0, 0); if (S.finale === 2) { S.finale = 3; sichern(); [392, 523, 659, 784, 1046].forEach((f, i) => pling(f, 2.4, 0.04, i * 0.22)); }
  }

  // ================= START =================
  function starte() { document.title = "Akte " + D.meta.nr + " · " + D.meta.title; zeige(); }
  (async () => { if (!BOX) { app.textContent = "Die Akte konnte nicht geladen werden. Bitte ladet die Seite neu."; return; } if (!(window.crypto && crypto.subtle)) { app.textContent = "Dieser Browser kann die Akte nicht öffnen. Bitte nehmt eine aktuelle Version von Chrome."; return; } if (S.name && S.code && (await entsperre(S.code))) starte(); else { S = frisch(); eingang(); } })();
  addEventListener("pointerdown", () => { if (S.atmo && !atmoKn) atmo(); }, { once: true });
  addEventListener("pagehide", sichern);
})();
