(() => {
  "use strict";
  const C = window.CASE;
  const KEY = "akte-0214-99";
  const $ = (s, el = document) => el.querySelector(s);
  const app = $("#app");
  const te = new TextEncoder(), td = new TextDecoder();

  if (new URLSearchParams(location.search).has("reset")) {
    localStorage.removeItem(KEY);
    history.replaceState(null, "", location.pathname);
  }

  let S = load();
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { return fresh(); }
  }
  function fresh() { return { names: null, start: null, end: null, solved: {}, hints: {}, wrong: 0, reveal: null }; }
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fill = (html) => html.replaceAll("{NAMEN}", S.names ? esc(S.names) : "Sonderermittler");
  const norm = (s) => String(s).toUpperCase()
    .replace(/Ä/g, "AE").replace(/Ö/g, "OE").replace(/Ü/g, "UE").replace(/ß/g, "SS")
    .replace(/[^A-Z0-9+]/g, "");
  const ub64 = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
  const hintText = (b) => td.decode(ub64(b));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
    const m = Math.floor(ms / 60000), h = Math.floor(m / 60);
    return h ? `${h} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`;
  };

  // ---------- Rendering ----------
  function render() {
    renderProgress();
    renderArchive();
    window.scrollTo({ top: 0, behavior: "smooth" });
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

  function renderArchive() {
    const done = C.stages.filter((s) => S.solved[s.id] && s.id !== S.reveal && !S.solved[s.id].final);
    $("#archive").hidden = done.length === 0;
    $("#archive-list").innerHTML = done.map((s) => {
      const p = S.solved[s.id];
      return `<details><summary>Umschlag ${s.envelope} · ${esc(p.title)}</summary><div class="body">${fill(p.html)}</div></details>`;
    }).join("");
  }

  function renderStart() {
    app.innerHTML = `
      <div class="card">
        <div class="kicker"><span class="chip env">Dienstantritt</span><span class="chip">Cold Case</span></div>
        <h1>Ermittlungsportal</h1>
        <p class="q">Zugriff nur für die zuständigen Sonderermittler. Bitte tragt euch für das Protokoll ein.</p>
        <form id="f" class="field" autocomplete="off">
          <input type="text" class="names" id="n" placeholder="z. B. Anna & Thomas" maxlength="60" required aria-label="Eure Namen">
          <button class="btn">Dienst antreten</button>
        </form>
        <p class="muted" style="margin-top:16px;font-size:14px">Ihr braucht die Umschläge, einen Stift und ein bisschen Zeit. Öffnet jeden Umschlag erst, wenn das Portal es euch sagt.</p>
      </div>`;
    $("#f").onsubmit = (e) => {
      e.preventDefault();
      const v = $("#n").value.trim();
      if (!v) return;
      S.names = v; S.start = Date.now(); save(); render();
    };
    $("#n").focus();
  }

  function renderPuzzle(st) {
    const used = S.hints[st.id] || 0;
    let input = "";
    if (st.type === "text") {
      input = `<form id="f" class="field" autocomplete="off">
        <input type="text" id="a" placeholder="${esc(st.placeholder)}" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-label="Antwort">
        <button class="btn" id="go">Prüfen</button></form>`;
    } else if (st.type === "suspects") {
      input = `<form id="f"><div class="suspects">${st.suspects.map((p) => `
        <button type="button" class="sus" data-id="${p.id}" aria-pressed="false">
          <div class="mug" style="position:relative">${p.name.replace("Dr. ", "").split(" ").map((w) => w[0]).join("")}</div>
          <div class="n">${esc(p.name)}</div><div class="r">${esc(p.role)}</div>
        </button>`).join("")}</div>
        <button class="btn big" id="go">Anklage erheben</button></form>`;
    } else {
      input = `<form id="f" autocomplete="off"><div class="lock">${[0, 1, 2, 3].map((k) =>
        `<input inputmode="numeric" pattern="[0-9]*" maxlength="1" aria-label="Ziffer ${k + 1}" data-k="${k}">`).join("")}</div>
        <button class="btn big" id="go">Asservatenkammer öffnen</button></form>`;
    }
    app.innerHTML = `
      <div class="card" id="card">
        <div class="kicker"><span class="chip env">Umschlag ${st.envelope}</span><span class="chip">${esc(st.label)}</span></div>
        <h1>${esc(st.label)}</h1>
        <p class="q">${esc(st.question)}</p>
        ${input}
        <div class="feedback" id="fb" role="status"></div>
        <div class="hints" id="hints"></div>
      </div>`;
    renderHints(st, used);

    const getAnswer = () => {
      if (st.type === "text") return $("#a").value;
      if (st.type === "suspects") return [...app.querySelectorAll(".sus[aria-pressed=true]")].map((b) => b.dataset.id).sort().join("+");
      return [...app.querySelectorAll(".lock input")].map((i) => i.value).join("");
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
      });
      ins[0].focus();
    } else if (st.type === "text") $("#a").focus();

    $("#f").onsubmit = async (e) => {
      e.preventDefault();
      const ans = getAnswer();
      const fb = $("#fb");
      if (!norm(ans)) { fb.className = "feedback bad"; fb.textContent = st.type === "suspects" ? "Wählt mindestens eine Person aus." : "Bitte erst etwas eingeben."; return; }
      $("#go").disabled = true;
      fb.className = "feedback";
      fb.innerHTML = `<span class="checking"><span class="spin"></span>Abgleich mit der Beweisdatenbank …</span>`;
      const [res] = await Promise.all([tryUnlock(st, ans), sleep(1100)]);
      if (res) {
        S.solved[st.id] = res; S.reveal = st.id;
        if (res.final) S.end = Date.now();
        save(); render(); return;
      }
      S.wrong++; save();
      const special = st.specials[await sha(st.id + "|" + norm(ans))];
      fb.className = "feedback " + (special ? "hint" : "bad");
      fb.textContent = special || pick([
        "Kein Treffer in der Datenbank. Prüft eure Ermittlungen noch einmal.",
        "Negativ. Das passt nicht zur Beweislage.",
        "Zugriff verweigert. Ein guter Ermittler gibt nicht auf.",
        "Falsche Spur. Lest die Akte noch einmal ganz genau.",
      ]);
      $("#card").classList.remove("shake"); void $("#card").offsetWidth; $("#card").classList.add("shake");
      $("#go").disabled = false;
    };
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  function renderHints(st, used) {
    const box = $("#hints");
    let html = "";
    for (let k = 0; k < used; k++) html += `<div class="hintbox"><b>${k === 0 ? "Tipp" : "Lösung"}:</b> ${esc(hintText(st.hints[k]))}</div>`;
    if (used < st.hints.length) html += `<button type="button" class="ghost" id="hb">${used === 0 ? "🔍 Tipp anfordern" : "🗝️ Lösung anzeigen"}</button>`;
    box.innerHTML = html;
    const hb = $("#hb");
    if (hb) {
      let armed = false;
      hb.onclick = () => {
        if (!armed) { armed = true; hb.textContent = used === 0 ? "Sicher? Nochmal tippen für den Tipp" : "Wirklich die Lösung? Nochmal tippen"; return; }
        S.hints[st.id] = used + 1; save(); renderHints(st, used + 1);
      };
    }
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
      <div style="margin-top:16px"><button class="btn big" id="cont">Weiter ermitteln →</button></div>`;
    $("#cont").onclick = () => { S.reveal = null; save(); render(); };
  }

  function renderFinal() {
    const fin = C.stages[C.stages.length - 1];
    const p = S.solved[fin.id];
    const g = p.gift;
    const hints = Object.values(S.hints).reduce((a, b) => a + b, 0);
    const dur = (S.end || Date.now()) - S.start;
    const rank = hints === 0 && S.wrong <= 3 ? "Rang: Legende des Dezernats 🏅"
      : hints <= 3 ? "Rang: Erste Kriminalhauptkommissare 🕵️"
      : "Rang: Hartnäckige Ermittler, Fall trotzdem gelöst 👏";
    $("#archive").hidden = false;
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
        </div>
        <div class="stub"><span>ZUTRITT · 2 PERSONEN</span></div>
      </div>
      <div class="reveal">${fill(g.text)}<div class="next">${p.next}</div></div>
      <div class="stats">
        <div class="stat"><b>${fmtTime(dur)}</b><span>Ermittlungszeit</span></div>
        <div class="stat"><b>${hints}</b><span>Tipps genutzt</span></div>
        <div class="stat"><b>${S.wrong}</b><span>Fehlversuche</span></div>
      </div>
      <p class="rank">${rank}</p>`;
  }

  // Uhr im Footer
  setInterval(() => {
    $("#clock").textContent = S.start ? "Ermittlung läuft seit " + fmtTime((S.end || Date.now()) - S.start) : "";
  }, 1000);

  render();
})();
