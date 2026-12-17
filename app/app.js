/* Jornada web app (prototype). All data stays in this browser (localStorage). */
(function () {
  const E = window.JORNADA_ENNEAGRAM, C = window.JORNADA_CONTENT, Astro = window.JornadaAstro;
  const LEGACY_KEY = "jornada.app.v1";
  let KEY = LEGACY_KEY + ".signed-out";
  const view = document.getElementById("view"), tabs = document.getElementById("tabs");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const PART = 12, NQ = E.questions.length, PARTS = Math.ceil(NQ / PART);
  const INST = ["SP", "SO", "SX"];
  const HOUSES = ["Self and presence", "Resources and worth", "Mind and voice", "Home and roots", "Creativity and joy", "Work and wellbeing", "Partnership", "Intimacy and change", "Meaning and travel", "Calling and career", "Community and hopes", "Rest and the unseen"];

  // ---------- state ----------
  function blank() { return { profile: {}, ennea: { answers: new Array(NQ).fill(null) }, system: "tropical", checkins: [], journal: [], tarot: {}, people: [], asks: [], onboarded: false }; }
  let S = blank();
  let SAVED_NOTE = "";
  const save = (now) => { S.savedAt = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} cloudSave(now); };

  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const dayOfYear = (d = new Date()) => Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
  const pick = (arr, seed) => arr[((seed % arr.length) + arr.length) % arr.length];

  function chart() {
    const p = S.profile;
    if (!p.date || !p.place) return null;
    try { return Astro.chart({ date: p.date, time: p.timeUnknown ? null : p.time, zone: p.place.zone, lat: p.place.lat, lon: p.place.lon }, S.system); }
    catch (e) { return null; }
  }
  function scoreTest() {
    const s = {}, m = {};
    E.questions.forEach((q, i) => {
      const a = S.ennea.answers[i]; if (a == null) return;
      const n = (a - 1) / 4;
      for (const k in q.w) { s[k] = (s[k] || 0) + q.w[k] * n; m[k] = (m[k] || 0) + q.w[k]; }
    });
    const pct = k => (m[k] ? s[k] / m[k] : 0);
    const types = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(t => ({ k: t, v: pct("T" + t) })).sort((a, b) => b.v - a.v);
    const inst = INST.map(k => ({ k, v: pct(k) })).sort((a, b) => b.v - a.v);
    return { types, inst };
  }
  function typeInfo() {
    const t = S.ennea.type; if (!t) return null;
    const T = E.types[t], inst = S.ennea.inst;
    const sub = inst ? E.subtypes[inst.toLowerCase() + "-" + t] : null;
    return { t, T, inst, sub, lib: C.types[t] };
  }
  // ---------- full Enneagram results ----------
  const pct100 = v => Math.round((v || 0) * 100);
  const wingPair = t => [t === 1 ? 9 : t - 1, t === 9 ? 1 : t + 1];
  function enneaScores() {
    const sc = S.ennea.scores;
    if (sc && sc.types && sc.types.length === 9) return sc;
    if (S.ennea.answers.every(a => a != null)) { const r = scoreTest(); return { types: r.types, inst: r.inst }; }
    return null;
  }
  const scoreOf = (sc, k) => { const x = sc.types.find(y => y.k === k); return x ? x.v : 0; };
  function wingOf(tt) {
    const t = tt || S.ennea.type, sc = enneaScores(); if (!t || !sc) return null;
    const [a, b] = wingPair(t), va = scoreOf(sc, a), vb = scoreOf(sc, b);
    return { w: va >= vb ? a : b, other: va >= vb ? b : a, v: Math.max(va, vb), ov: Math.min(va, vb), balanced: Math.abs(va - vb) <= 0.04 };
  }
  function recordScores(types, inst, from, when) {
    const date = when || new Date().toISOString();
    S.ennea.history = (S.ennea.history || []).filter(h => h.date !== date);
    S.ennea.history.unshift({ date, from, type: types[0].k, inst: inst[0].k, types, insts: inst });
    S.ennea.history = S.ennea.history.slice(0, 6);
    Object.assign(S.ennea, { type: types[0].k, inst: inst[0].k, source: "test", scores: { types, inst, date, from } });
  }

  // ---------- routing ----------
  function go(name, arg) {
    const screens = { welcome, name: stepName, birth: stepBirth, interests: stepInterests, enneaChoice, known, test, result, today, checkin, reward, chartView, profile, tarot, journal, compose, person, match, ask, answer, astro, resources, ennea, scores, enneaImport, invite, share, design, auth, newpass, plan, admin };
    view.scrollTop = 0; window.scrollTo(0, 0);
    const main = ["today", "checkin", "chartView", "profile", "reward", "tarot", "journal", "compose", "person", "match", "ask", "answer", "astro", "resources", "ennea", "scores", "enneaImport", "invite", "share", "design", "result", "plan", "admin"].includes(name);
    tabs.hidden = !main;
    tabs.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.tab === ({ chartView: "astro", person: "profile", match: "profile", reward: "today", checkin: "today", answer: "ask", compose: "journal", resources: "profile", tarot: "today", result: "ennea", scores: "ennea", enneaImport: "ennea", invite: "profile", plan: "profile", admin: "profile" }[name] || name)));
    view.innerHTML = "";
    const el = document.createElement("div"); el.className = "fade"; view.appendChild(el);
    screens[name](el, arg);
  }
  tabs.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    go(b.dataset.tab);
  });
  const top = (back) => `<div class="top">${back ? `<button class="link" data-back="${back}">Back</button>` : `<a class="logolink" href="../" target="_blank" rel="noopener" title="Visit jornadaway.com"><img class="logo" src="../assets/img/logo-white.svg" alt="Jornada"></a>`}<span></span></div>`;
  function wire(el) { el.querySelectorAll("[data-back]").forEach(b => b.onclick = () => go(b.dataset.back)); el.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go)); el.querySelectorAll("[data-share]").forEach(b => b.onclick = () => go("share", b.dataset.share)); }
  const progress = (n, of) => `<div class="steps">Step ${n} of ${of}</div><div class="progress"><i style="width:${(n / of) * 100}%"></i></div>`;

  function placeSearch(el, onPick) {
    const bp = el.querySelector("#bp"), rs = el.querySelector("#rs"); let timer;
    bp.oninput = () => {
      clearTimeout(timer); const q = bp.value.trim(); if (q.length < 2) { rs.hidden = true; return; }
      timer = setTimeout(async () => {
        try {
          const r = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=" + encodeURIComponent(q));
          const j = await r.json(); const list = (j.results || []).filter(x => x.timezone);
          rs.innerHTML = list.length ? list.map((x, i) => `<button data-i="${i}">${esc([x.name, x.admin1, x.country].filter(Boolean).join(", "))}</button>`).join("") : `<button disabled>No matches. Try a nearby larger city.</button>`;
          rs.hidden = false;
          rs.querySelectorAll("button[data-i]").forEach(b => b.onclick = () => {
            const x = list[+b.dataset.i];
            onPick({ name: [x.name, x.admin1, x.country].filter(Boolean).join(", "), lat: x.latitude, lon: x.longitude, zone: x.timezone });
            rs.hidden = true; bp.value = "";
          });
        } catch (e) { rs.innerHTML = `<button disabled>Couldn't search right now. Check your connection.</button>`; rs.hidden = false; }
      }, 300);
    };
  }
  const sysToggle = () => `<div class="toggle"><button data-s="tropical" class="${S.system === "tropical" ? "on" : ""}">Western</button><button data-s="vedic" class="${S.system === "vedic" ? "on" : ""}">Vedic</button></div>`;

  // ---------- onboarding ----------
  function welcome(el) {
    el.innerHTML = `<div class="welcome">
      <img class="mark" src="../assets/img/mark-teal.svg" alt="">
      <span class="eyebrow">Many doors, one journey</span>
      <h1>Welcome to Jornada</h1>
      <p>Enneagram and astrology woven into one daily companion for self-awareness. A few questions and your path begins.</p>
      <div class="stack" style="margin-top:26px"><button class="btn block" data-go="name">Begin</button></div>
      <p class="fine">Your answers stay on this device. Jornada is a tool for reflection, not medical or psychological advice.</p>
    </div>`;
    wire(el);
  }
  function stepName(el) {
    el.innerHTML = `${top("welcome")}${progress(1, 4)}<h2>What should we call you?</h2>
      <label class="f" for="nm">First name</label><input class="f" id="nm" autocomplete="given-name" value="${esc(S.profile.name || "")}">
      <div style="margin-top:28px"><button class="btn block" id="nx" disabled>Continue</button></div>`;
    wire(el);
    const nm = el.querySelector("#nm"), nx = el.querySelector("#nx");
    const chk = () => nx.disabled = !nm.value.trim(); nm.oninput = chk; chk(); nm.focus();
    nx.onclick = () => { S.profile.name = nm.value.trim(); save(); go("birth"); };
  }
  // Birth date as three separate fields (Month, Day, Year) so the order is never in doubt,
  // whatever date format the person's browser or country uses.
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function dateFields(id, value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "") || [];
    return `<div class="datef" id="${id}">
      <div><label class="f" for="${id}m">Month</label><select class="f" id="${id}m"><option value="">Month</option>${MONTHS.map((n, i) => `<option value="${i + 1}" ${m[2] && +m[2] === i + 1 ? "selected" : ""}>${n}</option>`).join("")}</select></div>
      <div><label class="f" for="${id}d">Day</label><input class="f" id="${id}d" type="text" inputmode="numeric" maxlength="2" placeholder="DD" value="${m[3] ? +m[3] : ""}"></div>
      <div><label class="f" for="${id}y">Year</label><input class="f" id="${id}y" type="text" inputmode="numeric" maxlength="4" placeholder="YYYY" value="${m[1] || ""}"></div>
    </div>`;
  }
  // Returns an object with .value ("YYYY-MM-DD", or "" until the date is complete and real) and .oninput.
  function dateInput(el, id) {
    const mo = el.querySelector("#" + id + "m"), da = el.querySelector("#" + id + "d"), yr = el.querySelector("#" + id + "y");
    const o = {
      get value() {
        const M = +mo.value, D = +da.value, Y = +yr.value;
        if (!M || !D || !Y || String(yr.value).length !== 4 || Y < 1850 || Y > new Date().getFullYear()) return "";
        if (D < 1 || D > new Date(Y, M, 0).getDate()) return "";
        return `${Y}-${String(M).padStart(2, "0")}-${String(D).padStart(2, "0")}`;
      },
      set oninput(fn) { [mo, da, yr].forEach(x => { x.oninput = fn; x.onchange = fn; }); }
    };
    [da, yr].forEach(x => x.addEventListener("input", () => { x.value = x.value.replace(/\D/g, ""); }));
    return o;
  }
  function stepBirth(el, fromProfile) {
    const p = S.profile;
    el.innerHTML = `${top(fromProfile ? "profile" : "name")}${fromProfile ? "" : progress(2, 4)}<h2>${fromProfile ? "Edit your details" : "When and where were you born?"}</h2>
      <p class="muted">${fromProfile ? "Fix anything that's wrong. Your chart, transits and tips update as soon as you save." : "This maps your Sun, Moon and Rising. Birth time makes your Rising sign accurate."}</p>
      ${fromProfile ? `<label class="f" for="nm">Your name</label><input class="f" id="nm" value="${esc(p.name || "")}" autocomplete="given-name">` : ""}
      <label class="f">Astrology system</label>${sysToggle()}
      <p class="muted" id="sysnote" style="margin-top:8px">${S.system === "vedic" ? "Vedic (sidereal) astrology follows the stars' actual positions. Signs shift about 24 degrees from Western." : "Western (tropical) astrology is the system most apps use, tied to the seasons."} You can switch anytime.</p>
      <label class="f">Birth date</label>${dateFields("bd", p.date)}
      <label class="f" for="bt">Birth time</label><input class="f" type="time" id="bt" value="${esc(p.time || "")}">
      <label class="check"><input type="checkbox" id="tu" ${p.timeUnknown ? "checked" : ""}> I don't know my birth time</label>
      <p class="muted" id="sunp" style="margin:4px 0 0"></p>
      <label class="f" for="bp">Birthplace</label><input class="f" id="bp" placeholder="${p.place && fromProfile ? "Type a new city to change it" : "City, e.g. Santa Fe"}" autocomplete="off" value="">
      <div class="results" id="rs" hidden></div>
      <div class="picked" id="pk">${p.place ? "Selected: " + esc(p.place.name) : ""}</div>
      <div style="margin-top:26px"><button class="btn block" id="nx">${fromProfile ? "Save changes" : "Continue"}</button></div>`;
    wire(el);
    const bd = dateInput(el, "bd"), bt = el.querySelector("#bt"), tu = el.querySelector("#tu"), pk = el.querySelector("#pk"), nx = el.querySelector("#nx");
    let place = p.place || null;
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => {
      S.system = b.dataset.s; save();
      el.querySelectorAll("[data-s]").forEach(x => x.classList.toggle("on", x === b));
      el.querySelector("#sysnote").textContent = (S.system === "vedic" ? "Vedic (sidereal) astrology follows the stars' actual positions. Signs shift about 24 degrees from Western." : "Western (tropical) astrology is the system most apps use, tied to the seasons.") + " You can switch anytime.";
    });
    const sunp = el.querySelector("#sunp");
    const chk = () => {
      bt.disabled = tu.checked; nx.disabled = !(bd.value && place && (tu.checked || bt.value));
      let t = "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(bd.value)) {
        const when = new Date(bd.value + "T12:00").toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
        let sun = ""; try { sun = Astro.chart({ date: bd.value, time: tu.checked || !bt.value ? null : bt.value, zone: place ? place.zone : "UTC", lat: place ? place.lat : 0, lon: place ? place.lon : 0 }, S.system).sun.sign; } catch (e) {}
        t = `Born ${when}${sun ? `, so your Sun is in ${sun}` : ""}. If that isn't right, check the month and day.`;
      }
      sunp.textContent = t;
    };
    [bd, bt, tu].forEach(x => x.oninput = chk); tu.onchange = chk; chk();
    placeSearch(el, pl => { place = pl; pk.textContent = "Selected: " + pl.name; chk(); });
    nx.onclick = () => {
      const nm = el.querySelector("#nm");
      Object.assign(S.profile, { date: bd.value, time: tu.checked ? "" : bt.value, timeUnknown: tu.checked, place }, nm && nm.value.trim() ? { name: nm.value.trim() } : {});
      if (fromProfile) SAVED_NOTE = "Your details are saved. Your chart, transits and tips now use them.";
      save(true);
      go(fromProfile ? "profile" : "interests");
    };
  }
  function stepInterests(el) {
    const opts = [["enneagram", "Enneagram"], ["astrology", "Astrology"], ["humandesign", "Human Design", "soon"], ["tarot", "Tarot", "soon"]];
    const sel = new Set(S.profile.interests || ["enneagram", "astrology"]);
    el.innerHTML = `${top("birth")}${progress(3, 4)}<h2>Which doors call to you?</h2>
      <p class="muted">Choose any. You can explore the others anytime.</p>
      <div class="chips" style="margin-top:16px">${opts.map(o => `<button class="chip ${sel.has(o[0]) ? "on" : ""}" data-k="${o[0]}">${o[1]}${o[2] ? `<small>coming soon</small>` : ""}</button>`).join("")}</div>
      <div style="margin-top:30px"><button class="btn block" id="nx">Continue</button></div>`;
    wire(el);
    el.querySelectorAll(".chip").forEach(c => c.onclick = () => { const k = c.dataset.k; sel.has(k) ? sel.delete(k) : sel.add(k); c.classList.toggle("on"); });
    el.querySelector("#nx").onclick = () => { S.profile.interests = [...sel]; save(); go("enneaChoice"); };
  }
  function enneaChoice(el, fromProfile) {
    const answered = S.ennea.answers.filter(a => a != null).length, complete = answered === NQ;
    const kept = S.ennea.scores && S.ennea.type ? `${S.ennea.type}${wingOf() ? "w" + wingOf().w : ""}${S.ennea.inst ? " " + S.ennea.inst : ""}` : "";
    el.innerHTML = `${top(fromProfile ? "profile" : "interests")}${fromProfile ? "" : progress(4, 4)}<h2>Your Enneagram type</h2>
      <p class="muted">The Enneagram maps nine core motivations. Knowing yours is the heart of your daily guidance.</p>
      <div class="options" style="margin-top:16px">
        ${kept && !fromProfile ? `<button class="opt" id="o0"><strong>Keep my results</strong><span>Type ${kept}, from the assessment you already took.</span></button>` : ""}
        <button class="opt" id="o1"><strong>${complete ? "Retake the test" : answered ? "Continue the test" : "Take the Jornada test"}</strong><span>${PARTS} short parts of ${PART} questions, about 3 minutes each. Pause anytime.${complete ? " Your current results stay saved until you finish." : answered ? ` ${answered} of ${NQ} answered.` : ""}</span></button>
        <button class="opt" id="o2"><strong>I already know my type</strong><span>Choose your type and instinct.</span></button>
        ${fromProfile ? "" : `<button class="opt" id="o3"><strong>Maybe later</strong><span>Start with astrology and come back to this.</span></button>`}
      </div>`;
    wire(el);
    el.querySelector("#o1").onclick = () => { if (complete) { S.ennea.answers = new Array(NQ).fill(null); save(); } go("test"); };
    const o0 = el.querySelector("#o0"); if (o0) o0.onclick = () => { S.onboarded = true; save(); go("scores"); };
    el.querySelector("#o2").onclick = () => go("known");
    const o3 = el.querySelector("#o3"); if (o3) o3.onclick = () => { S.onboarded = true; save(); go("today"); };
  }
  function known(el) {
    let t = S.ennea.type || null, inst = S.ennea.inst || null;
    const render = () => {
      el.innerHTML = `${top("enneaChoice")}<h2>Choose your type</h2>
        <div class="options" style="margin-top:14px">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="opt ${t === n ? "on" : ""}" data-t="${n}"><strong>${n} · ${E.types[n].name}</strong><span>${esc(E.types[n].motive)}</span></button>`).join("")}</div>
        <h3 style="margin-top:24px">Your instinct <span class="muted">(optional)</span></h3>
        <div class="chips" style="margin-top:10px">${INST.map(k => `<button class="chip ${inst === k ? "on" : ""}" data-i="${k}">${E.instincts[k].name}</button>`).join("")}<button class="chip ${!inst ? "on" : ""}" data-i="">Not sure</button></div>
        <div style="margin-top:26px"><button class="btn block" id="nx" ${t ? "" : "disabled"}>Save</button></div>`;
      wire(el);
      el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { t = +b.dataset.t; render(); });
      el.querySelectorAll("[data-i]").forEach(b => b.onclick = () => { inst = b.dataset.i || null; render(); });
      el.querySelector("#nx").onclick = () => { const was = S.onboarded; Object.assign(S.ennea, { type: t, inst, source: "known" }); S.onboarded = true; save(true); if (was) { SAVED_NOTE = "Your Enneagram type is saved. Your daily guidance now uses it."; go("profile"); } else go("result"); };
    };
    render();
  }
  function test(el) {
    const A = S.ennea.answers;
    let i = A.findIndex(a => a == null); if (i < 0) i = 0;
    const scale = ["Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree"];
    const render = () => {
      const part = Math.floor(i / PART) + 1, inPart = (i % PART) + 1;
      el.innerHTML = `${top("enneaChoice")}<div class="steps">Part ${part} of ${PARTS} · Question ${inPart} of ${PART}</div>
        <div class="progress"><i style="width:${(A.filter(a => a != null).length / NQ) * 100}%"></i></div>
        <div class="q">${esc(E.questions[i].t)}</div>
        <div class="scale">${scale.map((s, k) => `<button data-v="${k + 1}" class="${A[i] === k + 1 ? "on" : ""}">${s}</button>`).join("")}</div>
        <div class="testnav"><button class="link" id="pv" ${i === 0 ? "disabled" : ""}>Previous</button><button class="link" id="ps">Save and pause</button></div>`;
      wire(el);
      el.querySelectorAll("[data-v]").forEach(b => b.onclick = () => {
        A[i] = +b.dataset.v; save();
        if (A.every(a => a != null)) return finish();
        if ((i + 1) % PART === 0) return partDone(Math.floor(i / PART) + 1);
        i++; render();
      });
      el.querySelector("#pv").onclick = () => { if (i > 0) { i--; render(); } };
      el.querySelector("#ps").onclick = () => { S.onboarded = true; save(); go("today"); };
    };
    const partDone = (n) => {
      el.innerHTML = `${top()}<div class="reward"><img class="mark" src="../assets/img/mark-teal.svg" alt=""><span class="eyebrow">Part ${n} of ${PARTS} complete</span>
        <h2>Nicely done</h2><p>${esc(pick(E.pillars, n).text)}</p>
        <div class="stack" style="margin-top:24px"><button class="btn block" id="c">Continue to part ${n + 1}</button><button class="btn ghost block" id="l">Finish later</button></div></div>`;
      el.querySelector("#c").onclick = () => { i = n * PART; render(); };
      el.querySelector("#l").onclick = () => { S.onboarded = true; save(); go("today"); };
    };
    const finish = () => {
      const r = scoreTest();
      recordScores(r.types, r.inst, "app");
      S.onboarded = true; save(); go("result");
    };
    render();
  }
  function result(el) {
    const ti = typeInfo(); if (!ti) return go("enneaChoice");
    const sc = S.ennea.scores, close = sc && sc.types[1] && sc.types[0].v - sc.types[1].v <= 0.04 ? sc.types[1].k : null;
    const full = ti.inst ? `../enneagram/result.html?r=${ti.inst.toLowerCase()}-${ti.t}` : null;
    el.innerHTML = `${top()}<span class="eyebrow">Your Enneagram</span>
      <div class="ring" style="margin-bottom:16px"><div class="typebadge">${ti.t}</div><div><h2>${esc(ti.T.name)}</h2><div class="muted">${ti.inst ? esc(E.instincts[ti.inst].name) + " · " : ""}${esc(ti.T.center)} center</div></div></div>
      ${ti.sub ? `<div class="card glow"><span class="eyebrow">${esc(ti.sub.title)}</span><p>${esc(ti.sub.text)}</p></div>` : ""}
      <div class="card"><span class="eyebrow">Core motivation</span><p>${esc(ti.T.motive)}</p><span class="eyebrow" style="margin-top:12px">Your area of focus</span><p>${esc(ti.lib.focus)}</p></div>
      ${ti.sub ? `<div class="card"><span class="eyebrow">Path of growth</span><p>${esc(ti.sub.growth)}</p></div>` : ""}
      ${close ? `<p class="muted">Your scores were close to type ${close}, ${esc(E.types[close].name)}. Read both and notice which feels true.</p>` : ""}
      <div class="stack" style="margin-top:18px">${enneaScores() ? `<button class="btn block" data-go="scores">See your full results</button><button class="btn ghost block" data-go="today">Go to Today</button>` : `<button class="btn block" data-go="today">Go to Today</button>`}${full ? `<a class="btn ghost block" href="${full}" target="_blank" rel="noopener">Read your subtype on the website</a>` : ""}</div>`;
    wire(el);
  }

  // ---------- main tabs ----------
  function moonSVG(angle) {
    // angle 0 new .. 180 full .. 360 new
    const a = (angle % 360) * Math.PI / 180, r = 26, cx = 29, cy = 29;
    const k = Math.cos(a); // 1 new, -1 full
    const waxing = angle < 180;
    const rx = Math.abs(k) * r;
    const lit = waxing
      ? `M${cx} ${cy - r} A${r} ${r} 0 0 1 ${cx} ${cy + r} A${rx} ${r} 0 0 ${k > 0 ? 0 : 1} ${cx} ${cy - r}Z`
      : `M${cx} ${cy - r} A${r} ${r} 0 0 0 ${cx} ${cy + r} A${rx} ${r} 0 0 ${k > 0 ? 1 : 0} ${cx} ${cy - r}Z`;
    return `<svg class="moonico" viewBox="0 0 58 58"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#1b2a35" stroke="rgba(159,220,207,.35)"/><path d="${lit}" fill="#e9f6f2"/></svg>`;
  }
  function week() {
    const out = [];
    for (let k = 6; k >= 0; k--) {
      const d = new Date(); d.setDate(d.getDate() - k);
      const c = [...S.checkins].reverse().find(x => x.date === dayKey(d));
      out.push(`<div><b class="${c ? "" : "none"}" style="height:${c ? 14 + c.mood * 16 : 6}px" title="${c ? C.moods[c.mood - 1].label : "No check-in"}"></b><span>${"SMTWTFS"[d.getDay()]}</span></div>`);
    }
    return `<div class="week">${out.join("")}</div>`;
  }
  function today(el) {
    const p = S.profile, now = new Date(), ch = chart(), td = Astro.today(S.system, now), ti = typeInfo();
    const hr = now.getHours(), greet = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
    const seed = dayOfYear(now);
    const tip = ti ? (ti.sub && seed % 3 === 0 ? ti.sub.daily : pick(ti.lib.tips, seed)) : null;
    const todayC = [...S.checkins].reverse().find(x => x.date === dayKey(now));
    let combined = "";
    if (ch && ti) {
      const se = C.signs[ch.sun.sign].element, me = C.signs[td.moon.sign].element;
      combined = `Your ${ch.sun.sign} Sun brings ${C.elements[se]}. Today the Moon in ${td.moon.sign} adds ${C.elements[me]}${se === me ? ", doubling down on your natural strengths" : ""}. As ${ti.T.name.replace(/^The /, "the ")}, your growing edge right now is ${ti.lib.focus.toLowerCase()}.`;
    }
    el.innerHTML = `<div class="top"><a class="logolink" href="../" target="_blank" rel="noopener" title="Visit jornadaway.com"><img class="logo" src="../assets/img/logo-white.svg" alt="Jornada"></a><span class="pill">${S.system === "vedic" ? "Vedic" : "Western"}</span></div>
      <div class="hello"><div class="date">${now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</div><h1>${greet}${p.name ? ", " + esc(p.name) : ""}</h1></div>
      <div class="card glow" style="margin-top:18px"><div class="moonrow">${moonSVG(td.phaseAngle)}<div><span class="eyebrow">${esc(td.phase)} in ${esc(td.moon.sign)}</span><p style="margin:0">${esc(C.moonThemes[td.moon.sign])}</p></div></div>
        <p class="muted" style="margin:12px 0 0">${esc(C.phases[td.phase])}</p></div>
      ${combined ? `<div class="card light"><span class="eyebrow" style="color:var(--blue)">Your reflection today</span><p>${esc(combined)}</p>${tip ? `<p style="margin:0"><b>Try this:</b> ${esc(tip)}</p>` : ""}<button class="link" data-share="today" style="color:var(--blue);padding:12px 0 0">Share today's card</button></div>`
        : tip ? `<div class="card light"><span class="eyebrow" style="color:var(--blue)">Today's practice</span><p style="margin:0">${esc(tip)}</p></div>` : ""}
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">How are you feeling?</span>${todayC ? `<button class="link" data-go="checkin" style="padding:0">${C.moods[todayC.mood - 1].label} · edit</button>` : `<button class="link" data-go="checkin" style="padding:0">History</button>`}</div>
        ${todayC ? `<p style="margin:10px 0 0">${esc(C.moods[todayC.mood - 1].note)}</p>` : `<div class="moods">${C.moods.map(m => `<button class="mood" data-m="${m.id}"><i></i>${m.label}</button>`).join("")}</div>`}
        ${week()}<p class="muted" style="margin:8px 0 0">Your last 7 days</p></div>
      ${weekAhead()}
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">Today's card</span><button class="link" data-go="tarot">${S.tarot[dayKey()] != null ? "Open" : "Draw"}</button></div>${S.tarot[dayKey()] != null ? `<h3 style="margin-top:6px">${esc(C.tarot[S.tarot[dayKey()]].name)}</h3><p class="muted" style="margin:4px 0 0">${esc(C.tarot[S.tarot[dayKey()]].key)}</p>` : `<p class="muted" style="margin:6px 0 0">Pull a card for reflection.</p>`}</div>
      ${ti ? `<div class="card"><div class="row"><span class="eyebrow" style="margin:0">Enneagram snapshot</span><button class="link" data-go="ennea" style="padding:0">Go deeper</button></div><div class="ring"><div class="typebadge">${ti.t}</div><div><h3>${esc(ti.T.name)}</h3><div class="muted">${ti.sub ? esc(ti.sub.title) + " · " : ""}Focus: ${esc(ti.lib.focus)}</div></div></div></div>`
        : `<div class="card"><span class="eyebrow">Enneagram</span><p>Discover your type to unlock personalized daily guidance.</p><button class="btn" data-go="enneaChoice">${S.ennea.answers.some(a => a != null) ? "Continue the test" : "Find your type"}</button></div>`}
      ${ch ? `<div class="card"><div class="row"><span class="eyebrow" style="margin:0">Astrology snapshot</span><button class="link" data-go="astro">Full chart</button></div>
        <div class="big3"><div><small>Sun</small><b>${ch.sun.sign}</b><em>${ch.sun.degree}°</em></div><div><small>Moon</small><b>${ch.moon.sign}</b><em>${ch.moon.degree}°</em></div><div><small>Rising</small><b>${ch.rising ? ch.rising.sign : "?"}</b><em>${ch.rising ? ch.rising.degree + "°" : "needs time"}</em></div></div></div>`
        : `<div class="card"><span class="eyebrow">Astrology</span><p>Add your birth details to see your Sun, Moon and Rising.</p><button class="btn" id="addb">Add birth details</button></div>`}
      <div class="card glow"><div class="row"><span class="eyebrow" style="margin:0">Ask Jornada</span><button class="link" data-go="ask" style="padding:0">Ask</button></div><p class="muted" style="margin:6px 0 0">Ask a question and get guidance from your type and chart.</p></div>
`;
    wire(el);
    el.querySelectorAll(".mood").forEach(b => b.onclick = () => go("checkin", +b.dataset.m));
    const ab = el.querySelector("#addb"); if (ab) ab.onclick = () => go("birth", true);
    const trn = el.querySelector("#trn"); if (trn) trn.onclick = () => go("astro", "transits");
  }
  function checkin(el, preset) {
    const existing = [...S.checkins].reverse().find(x => x.date === dayKey());
    let mood = preset || (existing && existing.mood) || null;
    const render = () => {
      el.innerHTML = `${top()}<span class="eyebrow">Daily check-in</span><h2>How are you, really?</h2>
        <div class="moods" style="margin-top:18px">${C.moods.map(m => `<button class="mood ${mood === m.id ? "on" : ""}" data-m="${m.id}"><i></i>${m.label}</button>`).join("")}</div>
        <label class="f" for="nt">Anything you want to remember about today? <span class="muted">(optional)</span></label>
        <textarea class="f" id="nt" placeholder="A word, a feeling, a moment...">${esc((existing && existing.note) || "")}</textarea>
        <div style="margin-top:18px"><button class="btn block" id="sv" ${mood ? "" : "disabled"}>${existing ? "Update check-in" : "Save check-in"}</button></div>
        <div class="card" style="margin-top:22px"><span class="eyebrow">Your last 7 days</span>${week()}</div>
        ${S.checkins.length ? `<div class="history"><span class="eyebrow" style="margin-top:8px">Recent</span>${[...S.checkins].reverse().slice(0, 14).map(c => `<div class="item"><span class="dot" style="opacity:${0.25 + c.mood * 0.15}"></span><div><b>${C.moods[c.mood - 1].label}</b> <span class="muted">${new Date(c.ts).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span>${c.note ? `<p style="margin:4px 0 0">${esc(c.note)}</p>` : ""}</div></div>`).join("")}</div>` : ""}`;
      el.querySelectorAll(".mood").forEach(b => b.onclick = () => { mood = +b.dataset.m; const nt = el.querySelector("#nt").value; render(); el.querySelector("#nt").value = nt; });
      el.querySelector("#sv").onclick = () => {
        const note = el.querySelector("#nt").value.trim();
        S.checkins = S.checkins.filter(x => x.date !== dayKey());
        S.checkins.push({ date: dayKey(), ts: Date.now(), mood, note });
        S.checkins = S.checkins.slice(-400); save(); go("reward", mood);
      };
    };
    render();
  }
  function reward(el, mood) {
    const ti = typeInfo(), seed = Date.now();
    const aff = ti ? pick(ti.lib.affirmations, Math.floor(seed / 1000)) : "I am exactly where I need to be.";
    el.innerHTML = `<div class="reward"><img class="mark" src="../assets/img/mark-teal.svg" alt=""><span class="eyebrow">Checked in · ${C.moods[mood - 1].label}</span>
      <h2>${esc(aff)}</h2><p class="muted">${esc(C.moods[mood - 1].note)}</p>
      <blockquote>${esc(pick(C.quotes, dayOfYear()))}</blockquote>
      <button class="btn block" data-go="today">Back to Today</button></div>`;
    wire(el);
  }
  // ---------- Ask Jornada (AI conversation with guided fallback) ----------
  const CFG = window.JORNADA_CONFIG || {};
  const CRISIS = /\b(suicid\w*|kill (my ?self|myself)|end (my|it all)|self[- ]?harm|hurt (my ?self|myself)|don'?t want to (live|be alive)|want to die)\b/i;
  function askProfile() {
    const ti = typeInfo(), ch = chart(), td = Astro.today(S.system, new Date());
    const fmt = x => x ? `${x.sign} ${x.degree}°` : "";
    const moods = [];
    for (let k = 6; k >= 0; k--) { const d = new Date(); d.setDate(d.getDate() - k); const c = S.checkins.find(x => x.date === dayKey(d)); if (c) moods.push(C.moods[c.mood - 1].label); }
    return {
      name: S.profile.name || "",
      type: ti ? ti.t : null, typeName: ti ? ti.T.name : "", instinct: ti && ti.inst ? E.instincts[ti.inst].name : "",
      subtype: ti && ti.sub ? ti.sub.title : "", motive: ti ? ti.T.motive : "", focus: ti ? ti.lib.focus : "",
      system: S.system, sun: ch ? fmt(ch.sun) : "", moon: ch ? fmt(ch.moon) : "", rising: ch && ch.rising ? fmt(ch.rising) : "",
      houses: ch && ch.houses ? ch.houses : null,
      today: `${new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}, ${td.phase} Moon in ${td.moon.sign}`,
      moods: moods.join(", "),
      ...astroProfileText(astroData()),
      humanDesign: (() => { const h = hdData(); return h ? `${h.type}, ${h.profile} profile, ${h.authority} authority, ${h.definition}, defined centers: ${h.defined.join(", ") || "none"}` : ""; })()
    };
  }
  function detectArea(q) {
    const words = q.toLowerCase().replace(/[^a-z\s']/g, " ").split(/\s+/);
    let best = null, n = 0;
    for (const k in C.askAreas) { const c = words.filter(w => C.askAreas[k].words.some(kw => kw.length >= 4 ? w.startsWith(kw) : w === kw)).length; if (c > n) { n = c; best = k; } }
    return best || "purpose";
  }
  function guidedText(q) {
    const area = detectArea(q), ti = typeInfo(), ch = chart(), td = Astro.today(S.system, new Date());
    const parts = [];
    if (ti) parts.push(C.typeLens[area][ti.t]);
    if (ch) {
      const el = x => C.signs[x.sign].element;
      if (area === "love" || area === "stress") parts.push(`Your ${ch.moon.sign} Moon: ${C.signs[ch.moon.sign].moon}`);
      else parts.push(`Your ${ch.sun.sign} Sun: ${(C.elementLens[area] || C.elementLens.purpose)[el(ch.sun)]}`);
    }
    parts.push(`Today the Moon is in ${td.moon.sign}. ${C.moonThemes[td.moon.sign]}`);
    if (ti) parts.push(`**Try this:** ${pick(ti.lib.tips, Date.now() % 97)}`);
    return parts.join("\n\n");
  }
  function md(t) {
    return esc(t).split(/\n{2,}/).map(p => `<p>${p.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>")}</p>`).join("");
  }
  function thread() {
    S.threads = S.threads || [];
    let t = S.threads.find(x => x.id === S.threadId);
    if (!t) { t = { id: Date.now(), msgs: [] }; S.threads.push(t); S.threadId = t.id; }
    return t;
  }
  // Send a question to the server. Server counts usage, folds long threads into a summary and returns the answer.
  async function askServer(t, text, opts) {
    const from = t.sentFrom || 0;
    const deep = /whole chart|full chart|in-depth|in depth/i.test(text);
    const r = await api("/ask", { messages: t.msgs.slice(from), summary: t.summary || "", profile: askProfile(), mode: opts.mode || "ask", deep });
    if (r.ok) {
      if (r.j.folded) { t.summary = r.j.summary; t.sentFrom = from + r.j.folded; }
      if (ME && ME.usage && r.j.limit) { ME.usage.used = r.j.used; ME.usage.limit = r.j.limit; }
      return r.j.text || null;
    }
    if (r.status === 402) {
      if (ME && ME.usage) ME.usage.used = ME.usage.limit;
      return `${r.j.text || "You've reached this month's limit."}\n\n${r.j.plan === "free" ? "Members can ask up to " + ((ME && ME.config && ME.config.plans.member.askLimitPerMonth) || 100) + " questions a month. Your free questions come back on the 1st." : "Your questions come back on the 1st of the month."}`;
    }
    if (r.status === 401) { go("auth"); return null; }
    return null;
  }
  const askMeter = () => { if (!ME || !ME.usage) return ""; const left = Math.max(0, ME.usage.limit - ME.usage.used); return `<p class="meter">${left} of ${ME.usage.limit} questions left this month${!isMember() ? ` · <button class="link" data-go="plan" style="padding:0">More with Member</button>` : ""}</p>${left === 0 && !isMember() ? `<div class="card glow"><p style="margin:0 0 12px">You've used this month's free questions. Become a Member for up to ${(ME.config && ME.config.plans.member.askLimitPerMonth) || 100} questions a month and answers that remember your check-ins.</p><button class="btn" data-go="plan">See membership</button></div>` : ""}`; };
  function ask(el) {
    const t = thread();
    const starters = (isMember() ? ["Give me an in-depth reading of my whole chart"] : []).concat(["What do I most need to know about myself right now?", "Why do I keep getting overwhelmed?", "What do I need in a partner?", "Should I take the leap I've been considering?", "What is my purpose in this season?"]);
    const bubbles = t.msgs.map((m, i) => m.role === "user"
      ? `<div class="msg me">${esc(m.content)}</div>`
      : `<div class="msg ai">${md(m.content)}<div class="msgact"><button class="link" data-j="${i}">Save to journal</button></div></div>`).join("");
    el.innerHTML = `<div class="top"><a class="logolink" href="../" target="_blank" rel="noopener" title="Visit jornadaway.com"><img class="logo" src="../assets/img/logo-white.svg" alt="Jornada"></a><div>${t.msgs.length ? `<button class="link" id="nw">New conversation</button>` : ""}${(S.threads || []).filter(x => x.msgs.length && x.id !== t.id).length ? ` <button class="link" id="hs">Past</button>` : ""}</div></div>
      ${t.msgs.length ? "" : `<span class="eyebrow">Ask Jornada</span><h2>What's on your heart?</h2><p class="muted">Ask anything about love, work, stress, purpose or a choice in front of you. Jornada answers through your Enneagram, your chart and today's Moon.</p>
        <div class="chips" style="margin:14px 0 6px">${starters.map(q => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>
        ${!typeInfo() || !chart() ? `<p class="fine">Answers get much more personal once your Enneagram type and birth details are added in Profile.</p>` : ""}`}
      <div class="thread" id="th">${bubbles}</div>
      ${t.msgs.length ? `<a class="rachel" href="${esc(CFG.rachelBooking || "https://cal.com/jornada-rachel")}" target="_blank" rel="noopener"><span>Want to go deeper?</span><b>Book a session with Rachel</b></a>` : ""}
      ${askMeter()}
      <div class="composer"><textarea id="q" rows="1" placeholder="Ask Jornada..."></textarea><button class="btn" id="go" aria-label="Send" disabled>Ask</button></div>
      <p class="fine">Your question and profile are sent securely to write your answer and aren't stored by Jornada. Journal entries are never shared. For reflection, not medical, legal or financial advice.</p>`;
    const q = el.querySelector("#q"), go_ = el.querySelector("#go"), th = el.querySelector("#th");
    const grow = () => { q.style.height = "auto"; q.style.height = Math.min(q.scrollHeight, 160) + "px"; go_.disabled = !q.value.trim(); };
    q.oninput = grow;
    go_.onclick = send;
    q.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && !go_.disabled) { e.preventDefault(); send(); } };
    el.querySelectorAll("[data-q]").forEach(c => c.onclick = () => { q.value = c.dataset.q; send(); });
    el.querySelectorAll("[data-j]").forEach(b => b.onclick = () => {
      const i = +b.dataset.j, prev = t.msgs[i - 1];
      S.journal.push({ ts: Date.now(), prompt: prev ? prev.content : "", card: "Ask Jornada", text: t.msgs[i].content }); save();
      b.textContent = "Saved to journal"; b.disabled = true;
    });
    const nw = el.querySelector("#nw"); if (nw) nw.onclick = () => { S.threadId = null; save(); go("ask"); };
    const hs = el.querySelector("#hs"); if (hs) hs.onclick = () => go("answer");
    if (t.msgs.length) setTimeout(() => th.lastElementChild && th.lastElementChild.scrollIntoView({ block: "start" }), 50);
    async function send() {
      const text = q.value.trim(); if (!text) return;
      t.msgs.push({ role: "user", content: text }); save();
      th.insertAdjacentHTML("beforeend", `<div class="msg me">${esc(text)}</div><div class="msg ai typing"><i></i><i></i><i></i></div>`);
      q.value = ""; grow(); go_.disabled = true;
      th.lastElementChild.scrollIntoView({ block: "end", behavior: "smooth" });
      let reply;
      if (CRISIS.test(text)) {
        reply = "I'm really glad you said something. What you're carrying sounds heavy, and you deserve real support right now, not a reading.\n\nPlease reach out to someone you trust today. In the US you can call or text **988** to reach the Suicide and Crisis Lifeline, any time, day or night. If you're in immediate danger, call **911** or your local emergency number.\n\nYou don't have to hold this alone.";
      } else if (CFG.apiBase) {
        try { reply = await askServer(t, text, {}); } catch (e) { reply = null; }
        if (!reply) reply = "I couldn't reach Jornada's guide just now, so here is a simpler reflection.\n\n" + guidedText(text);
      } else reply = guidedText(text);
      t.msgs.push({ role: "assistant", content: reply }); t.ts = Date.now();
      S.threads = S.threads.filter(x => x.msgs.length).slice(-30); if (!S.threads.includes(t)) S.threads.push(t);
      save(); go("ask");
    }
  }
  function answer(el) {
    const list = [...(S.threads || [])].filter(x => x.msgs.length).reverse();
    el.innerHTML = `${top("ask")}<span class="eyebrow">Ask Jornada</span><h2>Past conversations</h2>
      <div class="history">${list.map(x => `<div class="item"><span class="dot"></span><div style="flex:1"><button class="link" data-t="${x.id}" style="padding:0;text-align:left;color:#fff;text-decoration:none">${esc(x.msgs[0].content)}</button><div class="muted" style="font-size:.78rem">${new Date(x.ts || x.id).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })} · ${Math.ceil(x.msgs.length / 2)} question${x.msgs.length > 2 ? "s" : ""}</div></div></div>`).join("")}</div>`;
    wire(el);
    el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { S.threadId = +b.dataset.t; save(); go("ask"); });
  }
  function weekAhead() {
    const rows = []; let last = null;
    for (let k = 0; k < 7; k++) {
      const d = new Date(); d.setDate(d.getDate() + k); d.setHours(12, 0, 0, 0);
      const t = Astro.today(S.system, d), m = t.moon.sign;
      rows.push(`<div class="kv"><span>${k === 0 ? "Today" : d.toLocaleDateString(undefined, { weekday: "short" })}</span><span>${m !== last ? "Moon enters " : "Moon in "}${m}</span></div>`);
      last = m;
    }
    let w; try { w = weekSummary(); } catch (e) { w = { text: "", lines: [], today: [], todayColl: [] }; }
    const tr = !isMember() ? "" : w.today.map(t => `<div class="kv2"><b>${g(t.transit)} ${esc(tdesc(t))}</b><span>${esc((pairOf(t.transit, t.natal) || [AX.aspects[t.key].text])[0])}</span></div>`).join("")
      + w.todayColl.map(c => `<div class="kv2"><b>${g(c.a)} ${esc(cdesc(c))} <span class="tag">all</span></b><span>${esc((pairOf(c.a, c.b) || ["", ""])[1])}</span></div>`).join("");
    return `<details class="card week-ahead"><summary class="row" style="cursor:pointer;list-style:none"><span class="eyebrow" style="margin:0">Your week ahead</span><span class="link" style="padding:0">Open</span></summary>
      <h3 style="margin:14px 0 6px">The week in brief</h3><p style="margin:0 0 8px">${esc(w.text)}</p>${w.lines.map(l => `<p class="muted" style="margin:0 0 8px">${esc(l)}</p>`).join("")}
      ${tr ? `<h3 style="margin:18px 0 2px">Today's transits</h3>${tr}<button class="link" id="trn" style="padding:8px 0 0">All transits and tips</button>` : !isMember() ? `<h3 style="margin:18px 0 2px">Today's transits</h3><p class="muted" style="margin:4px 0 0">Members see how today's planets touch their chart. <button class="link" data-go="plan" style="padding:0">See membership</button></p>` : `<p class="fine">Add your birth details to see your personal transits.</p>`}
      <h3 style="margin:18px 0 2px">The Moon this week</h3><p class="muted" style="margin:4px 0 4px">The Moon changes sign every two to three days, shifting the emotional weather.</p>${rows.join("")}</details>`;
  }
  function tarot(el) {
    const k = dayKey(); const drawn = S.tarot[k];
    if (drawn == null) {
      el.innerHTML = `${top()}<span class="eyebrow">Daily tarot</span><h2>Pull today's card</h2><p class="muted">Take a breath. Hold a question or simply an open heart, then tap the deck.</p>
        <button class="deck" id="dk" aria-label="Draw a card"><span></span><span></span><span class="face"><img src="../assets/img/mark-teal.svg" alt=""></span></button>
        <p class="fine">One card a day, drawn from the 22 Major Arcana.</p>`;
      el.querySelector("#dk").onclick = () => {
        const idx = Math.floor(Math.random() * C.tarot.length); S.tarot[k] = idx;
        const keys = Object.keys(S.tarot).sort(); while (keys.length > 120) delete S.tarot[keys.shift()];
        save(); go("tarot");
      };
      return;
    }
    const c = C.tarot[drawn];
    el.innerHTML = `${top()}<span class="eyebrow">Today's card</span>
      <div class="tcard fade"><small>${c.n}</small><img src="../assets/img/mark-teal.svg" alt=""><b>${esc(c.name)}</b></div>
      <h2 style="text-align:center">${esc(c.name)}</h2><p class="muted" style="text-align:center">${esc(c.key)}</p>
      <div class="card"><p style="margin:0">${esc(c.meaning)}</p></div>
      <div class="card glow"><span class="eyebrow">Reflect</span><p>${esc(c.prompt)}</p><button class="btn" id="jw">Write in my journal</button></div>
      <p class="fine">A new card is available tomorrow.</p>`;
    el.querySelector("#jw").onclick = () => go("compose", { prompt: c.prompt, card: c.name });
  }
  function journal(el) {
    const prompt = pick(C.journalPrompts, dayOfYear());
    el.innerHTML = `${top()}<span class="eyebrow">Journal</span><h2>Your private pages</h2>
      <div class="card glow"><span class="eyebrow">Today's prompt</span><p>${esc(prompt)}</p><button class="btn" id="nw">New entry</button></div>
      ${S.journal.length ? `<div class="history">${[...S.journal].reverse().map(j => `<div class="item"><span class="dot"></span><div style="flex:1"><div class="row"><b>${new Date(j.ts).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</b><button class="link danger" data-del="${j.ts}" style="padding:0;font-size:.78rem">Delete</button></div>${j.card ? `<span class="pill" style="margin:6px 0">${esc(j.card)}</span>` : ""}${j.prompt ? `<p class="muted" style="margin:4px 0">${esc(j.prompt)}</p>` : ""}<p style="margin:4px 0 0;white-space:pre-wrap">${esc(j.text)}</p></div></div>`).join("")}</div>` : `<p class="muted">Entries you write stay on this device.</p>`}`;
    el.querySelector("#nw").onclick = () => go("compose", { prompt });
    el.querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap to confirm"; return; }
      S.journal = S.journal.filter(j => String(j.ts) !== b.dataset.del); save(); go("journal");
    });
  }
  function compose(el, arg) {
    arg = arg || {};
    el.innerHTML = `${top("journal")}<span class="eyebrow">${arg.card ? esc(arg.card) : "New entry"}</span><h2>${esc(arg.prompt || "What's on your heart?")}</h2>
      <textarea class="f" id="tx" style="min-height:260px;margin-top:16px" placeholder="Write freely..."></textarea>
      <div style="margin-top:16px"><button class="btn block" id="sv" disabled>Save entry</button></div>`;
    wire(el);
    const tx = el.querySelector("#tx"), sv = el.querySelector("#sv");
    tx.oninput = () => sv.disabled = !tx.value.trim(); tx.focus();
    sv.onclick = () => { S.journal.push({ ts: Date.now(), prompt: arg.prompt || "", card: arg.card || "", text: tx.value.trim() }); save(); go("journal"); };
  }
  const ELEMENT_ORDER = ["Air", "Earth", "Fire", "Water"];
  const pairKey = (a, b) => [a, b].sort((x, y) => ELEMENT_ORDER.indexOf(x) - ELEMENT_ORDER.indexOf(y)).join("-");
  const centerKey = (a, b) => { const o = ["Gut", "Head", "Heart"]; return [a, b].sort((x, y) => o.indexOf(x) - o.indexOf(y)).join("-"); };
  function personChart(pp) {
    try { return Astro.chart({ date: pp.date, time: pp.time || null, zone: pp.place ? pp.place.zone : "UTC", lat: pp.place ? pp.place.lat : null, lon: pp.place ? pp.place.lon : null }, S.system); } catch (e) { return null; }
  }
  function person(el, editId) {
    if (!isMember()) { el.innerHTML = `${top("profile")}<span class="eyebrow">Friends and compatibility</span><h2>Add someone</h2>${locked("Friends and compatibility", "Compare your charts side by side and see a friendship overview drawn from both Enneagram types and both charts.")}`; return wire(el); }
    const ex = editId ? S.people.find(x => x.id === editId) : null;
    let place = ex ? ex.place || null : null, type = ex ? ex.type || null : null, inst = ex ? ex.inst || null : null;
    el.innerHTML = `${ex ? `<div class="top"><button class="link" id="bk">Back</button><span></span></div>` : top("profile")}<span class="eyebrow">${ex ? "Friends and compatibility" : "Compatibility"}</span><h2>${ex ? "Edit " + esc(ex.name) : "Add someone"}</h2><p class="muted">${ex ? "Update their birth details or Enneagram type. Your comparison refreshes as soon as you save." : "A partner, friend or family member. Only you can see this."}</p>
      <label class="f" for="pn">Name</label><input class="f" id="pn" value="${ex ? esc(ex.name) : ""}">
      <label class="f">Birth date</label>${dateFields("pd", ex ? ex.date : "")}
      <label class="f" for="pt">Birth time <span class="muted">(optional)</span></label><input class="f" type="time" id="pt" value="${ex ? esc(ex.time || "") : ""}">
      <label class="f" for="bp">Birthplace <span class="muted">(optional, needed for Rising)</span></label><input class="f" id="bp" placeholder="${place ? "Search to change" : "City"}" autocomplete="off"><div class="results" id="rs" hidden></div><div class="picked" id="pk"></div>
      <label class="f">Their Enneagram type <span class="muted">(optional)</span></label>
      <div class="chips">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="chip${type === n ? " on" : ""}" data-t="${n}">${n}</button>`).join("")}</div>
      <label class="f">Their instinct <span class="muted">(optional)</span></label>
      <div class="chips">${INST.map(k => `<button class="chip${inst === k ? " on" : ""}" data-i="${k}">${E.instincts[k].name}</button>`).join("")}</div>
      <div style="margin-top:24px"><button class="btn block" id="sv">${ex ? "Save changes" : "See compatibility"}</button></div>`;
    wire(el);
    const bk = el.querySelector("#bk"); if (bk) bk.onclick = () => go("match", ex.id);
    const pn = el.querySelector("#pn"), pd = dateInput(el, "pd"), pt = el.querySelector("#pt"), sv = el.querySelector("#sv"), pk = el.querySelector("#pk");
    const showPlace = () => { pk.innerHTML = place ? `Selected: ${esc(place.name)} <button class="link" id="pc" style="padding:0 0 0 8px">Clear</button>` : ""; const pc = el.querySelector("#pc"); if (pc) pc.onclick = () => { place = null; showPlace(); }; };
    showPlace();
    const chk = () => sv.disabled = !(pn.value.trim() && pd.value); pn.oninput = chk; pd.oninput = chk; chk();
    placeSearch(el, pl => { place = pl; showPlace(); });
    el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { type = type === +b.dataset.t ? null : +b.dataset.t; el.querySelectorAll("[data-t]").forEach(x => x.classList.toggle("on", +x.dataset.t === type)); });
    el.querySelectorAll("[data-i]").forEach(b => b.onclick = () => { inst = inst === b.dataset.i ? null : b.dataset.i; el.querySelectorAll("[data-i]").forEach(x => x.classList.toggle("on", x.dataset.i === inst)); });
    sv.onclick = () => {
      const data = { name: pn.value.trim(), date: pd.value, time: pt.value || "", place, type, inst };
      if (ex) { Object.assign(ex, data); save(); return go("match", ex.id); }
      const id = Date.now(); S.people.push(Object.assign({ id }, data)); save(); go("match", id);
    };
  }
  function match(el, id) {
    if (!isMember()) return person(el);
    const pp = findPerson(id); if (!pp) return go("profile");
    const me = chart(), them = personChart(pp), ti = typeInfo();
    const line = (label, a, b) => { const ea = C.signs[a.sign].element, eb = C.signs[b.sign].element; return `<div class="place"><span class="eyebrow">${label}</span><h3>${a.sign} &amp; ${b.sign}<span>${ea} · ${eb}</span></h3><p style="margin:6px 0 0">${esc(C.elementPairs[pairKey(ea, eb)])}</p></div>`; };
    const ov = friendOverview(pp, me, them, ti);
    let body = ov ? `<div class="card light"><span class="eyebrow" style="color:var(--blue)">Friendship overview</span>${ov}</div>` : "";
    if (me && them) {
      const syn = Astro.synastry(me, them).slice(0, 8);
      const rows = PL_ORDER.map(k => `<tr><td class="gl">${g(k)}</td><td>${esc(k === "Node" ? "Node" : k)}</td><td>${esc(me.planets[k].sign)} ${me.planets[k].degree}°</td><td>${esc(them.planets[k].sign)} ${them.planets[k].degree}°</td></tr>`).join("")
        + (me.rising || them.rising ? `<tr><td class="gl">AC</td><td>Rising</td><td>${me.rising ? esc(me.rising.sign) : "?"}</td><td>${them.rising ? esc(them.rising.sign) : "?"}</td></tr>` : "");
      body += `<div class="card wheelcard"><span class="eyebrow">Your charts together</span>${wheelSVG(me, them)}<div class="legend"><span><i style="background:#fff"></i>you (inner)</span><span><i style="background:#E8C77A"></i>${esc(pp.name)} (outer)</span></div><div class="legend"><span><i style="background:${ASP_COL.soft}"></i>flowing</span><span><i style="background:${ASP_COL.hard}"></i>tension</span></div></div>
        <div class="card"><span class="eyebrow">Side by side</span><table class="pt"><thead><tr><th></th><th></th><th>You</th><th>${esc(pp.name)}</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="card"><span class="eyebrow">Strongest connections</span>${syn.map(x => { const pr = pairOf(x.a, x.b); return `<div class="kv2"><b>Your ${g(x.a)} ${esc(x.a)} <i style="color:${ASP_COL[x.family]}">${esc(AX.aspects[x.key].name)}</i> their ${g(x.b)} ${esc(x.b)}</b><span>${pr ? esc(pr[0]) : esc(AX.aspects[x.key].text)}</span></div>`; }).join("") || `<p class="muted">No tight contacts.</p>`}</div>
        <div class="card">${line("Sun to Sun · core selves", me.sun, them.sun)}${line("Moon to Moon · emotional needs", me.moon, them.moon)}${line("Your Moon to their Sun", me.moon, them.sun)}${me.rising && them.rising ? line("Rising to Rising · first impressions", me.rising, them.rising) : ""}</div>`;
    } else body += `<div class="card"><p style="margin:0">${!me ? "Add your own birth details to compare charts." : `${esc(pp.name)} hasn't added their birth details yet.`}</p></div>`;
    if (ti && pp.type) {
      const tc = E.types[pp.type].center;
      const psub = pp.inst ? E.subtypes[pp.inst.toLowerCase() + "-" + pp.type] : null;
      body += `<div class="card"><span class="eyebrow">Enneagram · ${ti.t} &amp; ${pp.type}${pp.inst ? " " + pp.inst : ""}</span><h3>${esc(ti.T.name)} and ${esc(E.types[pp.type].name)}</h3><p style="margin:6px 0 0">${esc(C.centerPairs[centerKey(ti.T.center, tc)])}</p><p class="muted" style="margin:8px 0 0">${esc(pp.name)}'s core motivation: ${esc(E.types[pp.type].motive)}</p>${psub ? `<p class="muted" style="margin:8px 0 0">${esc(pp.name)}'s subtype, ${esc(psub.title)}: ${esc(psub.text)}</p>` : ""}</div>`;
    } else if (!pp.type) body += pp.linked ? `<div class="card"><p class="muted" style="margin:0">${esc(pp.name)} hasn't added an Enneagram type yet. Once they do, you'll see how your types work together.</p></div>` : `<div class="card"><p class="muted" style="margin:0 0 10px">Add ${esc(pp.name)}'s Enneagram type to see how your types work together.</p><button class="link" data-ed style="padding:0">Add their type</button></div>`;
    el.innerHTML = `${top("profile")}<span class="eyebrow">Friends and compatibility</span><div class="row" style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><h2>You &amp; ${esc(pp.name)}</h2>${pp.linked ? `<span class="pill">Connected</span>` : `<button class="link" data-ed style="padding:0">Edit</button>`}</div>
      ${them ? `<div class="big3"><div><small>Sun</small><b>${them.sun.sign}</b></div><div><small>Moon</small><b>${them.moon.sign}</b></div><div><small>Rising</small><b>${them.rising ? them.rising.sign : "?"}</b></div></div>` : ""}
      <div style="margin-top:14px">${body}</div>
      ${pp.linked ? `<p class="muted" style="font-size:.85rem">${esc(pp.name)} keeps their own details up to date, so this updates when they change their chart or type.</p>` : `<div class="stack" style="margin-top:6px"><button class="btn ghost block" data-ed>Edit ${esc(pp.name)}'s details</button></div>`}
      <button class="link danger" id="rm">${pp.linked ? "Disconnect from" : "Remove"} ${esc(pp.name)}</button>`;
    wire(el);
    el.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => go("person", id));
    el.querySelector("#rm").onclick = async () => {
      const b = el.querySelector("#rm"); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = pp.linked ? "Tap to confirm. You'll stop seeing each other's details." : "Tap to confirm"; return; }
      if (pp.linked) { await SB.rpc("remove_connection", { p_friend: pp.uid }); await loadFriends(); return go("profile"); }
      S.people = S.people.filter(x => x.id !== id); save(); go("profile");
    };
  }
  function chartView(el) { astro(el, "chart"); }

  // ---------- Astrology hub: chart wheel, transits, tips, astrology Q&A ----------
  const AX = window.JORNADA_ASTRO;
  const PL_ORDER = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto", "Node"];
  const g = k => (AX.glyph[k] || k) + (AX.glyph[k] && AX.glyph[k].length === 1 ? "︎" : "");
  const pname = k => k === "Node" ? (S.system === "vedic" ? "Rahu (North Node)" : "North Node") : k === "SouthNode" ? (S.system === "vedic" ? "Ketu (South Node)" : "South Node") : (S.system === "vedic" && AX.vedicName[k] ? `${k} (${AX.vedicName[k]})` : k);
  const sname = s => S.system === "vedic" ? `${s} (${AX.sanskrit[s]})` : s;
  const pairOf = (a, b) => { const o = PL_ORDER.concat(["Ascendant", "Midheaven"]); const k = [a, b].sort((x, y) => o.indexOf(x) - o.indexOf(y)).join("-"); return (AX.pairs || {})[k]; };
  const ASP_COL = { conj: "#E8C77A", hard: "#E58B6B", soft: "#9FDCCF" };
  const fmtDeg = p => `${p.degree}°${String(p.minute || 0).padStart(2, "0")}'`;

  // Spread sorted longitudes so glyphs keep at least `min` degrees apart (clusters centred on their mean).
  function spread(lons, min) {
    const n = lons.length; if (n < 2) return lons.slice();
    let gapI = 0, gap = -1;
    for (let i = 0; i < n; i++) { const d = ((lons[(i + 1) % n] - lons[i]) + 360) % 360; if (d > gap) { gap = d; gapI = (i + 1) % n; } }
    const order = [...Array(n).keys()].map(k => (gapI + k) % n);
    const base = lons[order[0]], un = order.map(i => base + (((lons[i] - base) + 360) % 360));
    let cl = un.map((v, i) => ({ s: i, e: i, c: v }));
    for (let guard = 0; guard < 50; guard++) {
      let merged = false;
      for (let k = 0; k < cl.length - 1; k++) {
        const A = cl[k], B = cl[k + 1], na = A.e - A.s + 1, nb = B.e - B.s + 1;
        const aEnd = A.c + (na - 1) * min / 2, bStart = B.c - (nb - 1) * min / 2;
        if (bStart - aEnd < min) { const m = { s: A.s, e: B.e }; let sum = 0; for (let i = m.s; i <= m.e; i++) sum += un[i]; m.c = sum / (m.e - m.s + 1); cl.splice(k, 2, m); merged = true; break; }
      }
      if (!merged) break;
    }
    const out = new Array(n);
    for (const c of cl) { const cnt = c.e - c.s + 1; for (let i = c.s; i <= c.e; i++) out[order[i]] = c.c + (i - c.s - (cnt - 1) / 2) * min; }
    return out;
  }
  function wheelSVG(ch, other, opts) {
    opts = opts || {};
    const cx = 180, cy = 180, R1 = 176, R2 = 150, bi = !!other;
    const L = ch.rising ? ch.rising.lon : 0;
    const pt = (lon, r) => { const t = (180 + lon - L) * Math.PI / 180; return [cx + r * Math.cos(t), cy - r * Math.sin(t)]; };
    let s = `<svg class="wheel" viewBox="0 0 360 360" role="img" aria-label="Birth chart wheel">`;
    s += `<circle cx="${cx}" cy="${cy}" r="${R1}" fill="#10161a" stroke="rgba(159,220,207,.45)"/><circle cx="${cx}" cy="${cy}" r="${R2}" fill="#131a1f" stroke="rgba(159,220,207,.45)"/>`;
    const RA = bi ? 84 : 96;
    for (let i = 0; i < 12; i++) {
      const a = i * 30, [x1, y1] = pt(a, R1), [x2, y2] = pt(a, RA);
      s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(255,255,255,${i % 3 === 0 && ch.rising ? .22 : .1})"/>`;
      const [gx, gy] = pt(a + 15, (R1 + R2) / 2);
      const el = C.signs[Astro.SIGNS[i]].element, col = { Fire: "#E58B6B", Earth: "#C9B27C", Air: "#9FC6DC", Water: "#9FDCCF" }[el];
      s += `<text x="${gx}" y="${gy}" fill="${col}" font-size="15" text-anchor="middle" dominant-baseline="central" class="gl">${AX.signGlyph[Astro.SIGNS[i]]}︎</text>`;
    }
    for (let d = 0; d < 360; d += 5) { const [x1, y1] = pt(d, R2), [x2, y2] = pt(d, R2 - (d % 10 ? 3 : 5)); s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(255,255,255,.25)"/>`; }
    s += `<circle cx="${cx}" cy="${cy}" r="${RA}" fill="none" stroke="rgba(255,255,255,.18)"/>`;
    if (bi) s += `<circle cx="${cx}" cy="${cy}" r="117" fill="none" stroke="rgba(255,255,255,.12)" stroke-dasharray="2 3"/>`;
    if (ch.rising) {
      for (let h = 0; h < 12; h++) { const [hx, hy] = pt(ch.rising.index * 30 + h * 30 + 15, RA + 9); s += `<text x="${hx}" y="${hy}" fill="rgba(255,255,255,.35)" font-size="8" text-anchor="middle" dominant-baseline="central">${h + 1}</text>`; }
      for (const [lab, p] of [["AC", ch.rising], ["MC", ch.mc]]) { const [x1, y1] = pt(p.lon, R2), [x2, y2] = pt(p.lon, R1 + 2), [tx, ty] = pt(p.lon, R1 - 7); s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#E8C77A" stroke-width="1.6"/><text x="${tx}" y="${ty}" fill="#E8C77A" font-size="7.5" font-weight="700" text-anchor="middle" dominant-baseline="central" style="paint-order:stroke" stroke="#10161a" stroke-width="3">${lab}</text>`; }
    }
    const ring = (c, rG, rT, col, size) => {
      const items = PL_ORDER.map(k => ({ k, p: c.planets[k] })).sort((a, b) => a.p.lon - b.p.lon);
      const disp = spread(items.map(x => x.p.lon), bi ? 11 : 11.5);
      let o = "";
      items.forEach((x, i) => {
        const [tx, ty] = pt(x.p.lon, rT), [gx, gy] = pt(disp[i], rG), [lx, ly] = pt(disp[i], rG - size * 0.95);
        o += `<line x1="${tx}" y1="${ty}" x2="${pt(x.p.lon, rT - 5)[0]}" y2="${pt(x.p.lon, rT - 5)[1]}" stroke="${col}" stroke-width="1.2"/>`;
        o += `<text x="${gx}" y="${gy}" fill="${col}" font-size="${size}" text-anchor="middle" dominant-baseline="central" class="gl"><title>${pname(x.k)} ${x.p.sign} ${fmtDeg(x.p)}${x.p.retro ? " retrograde" : ""}</title>${g(x.k)}</text>`;
        o += `<text x="${lx}" y="${ly}" fill="rgba(255,255,255,.6)" font-size="6.5" text-anchor="middle" dominant-baseline="central">${x.p.degree}°${x.p.retro ? "℞" : ""}</text>`;
      });
      return o;
    };
    // aspect lines
    const lines = bi ? Astro.synastry(ch, other).slice(0, 14).map(a => ({ l1: a.a === "Ascendant" ? ch.rising.lon : ch.planets[a.a].lon, l2: a.b === "Ascendant" ? other.rising.lon : other.planets[a.b].lon, f: a.family, o: a.orb }))
      : Astro.natalAspects(ch).filter(a => a.a !== "Node" && a.b !== "Node").map(a => ({ l1: a.a === "Ascendant" ? ch.rising.lon : a.a === "Midheaven" ? ch.mc.lon : ch.planets[a.a].lon, l2: a.b === "Ascendant" ? ch.rising.lon : a.b === "Midheaven" ? ch.mc.lon : ch.planets[a.b].lon, f: a.family, o: a.orb }));
    for (const ln of lines) { if (ln.f === "conj") continue; const [x1, y1] = pt(ln.l1, RA), [x2, y2] = pt(ln.l2, RA); s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ASP_COL[ln.f]}" stroke-opacity="${Math.max(.25, .85 - ln.o / 10)}" stroke-width="${ln.o < 2 ? 1.4 : 1}"${ln.f === "soft" ? "" : ""}/>`; }
    if (bi) { s += ring(ch, 102, RA, "#ffffff", 13); s += ring(other, 134, R2, "#E8C77A", 13); }
    else s += ring(ch, 124, R2, "#ffffff", 15);
    s += `</svg>`;
    return s;
  }

  function sysToggleHTML() { return `<div class="toggle sm"><button data-s="tropical" class="${S.system === "tropical" ? "on" : ""}">Western</button><button data-s="vedic" class="${S.system === "vedic" ? "on" : ""}">Vedic</button></div>`; }
  const tdesc = t => `${t.transit === "Node" ? pname("Node") : t.transit} ${AX.aspects[t.key].name} your ${t.natal === "Node" ? "North Node" : t.natal}`;
  const cdesc = c => `${c.a} ${AX.aspects[c.key].name} ${c.b}`;
  const tverb = t => `${t.transit === "Node" ? pname("Node") : t.transit} ${AX.aspects[t.key].verb} my ${t.natal === "Node" ? "North Node" : t.natal}`;
  const cverb = c => `${c.a} ${AX.aspects[c.key].verb} ${c.b}`;
  function astroData() {
    const ch = chart(); if (!ch) return null;
    const now = new Date();
    const key = S.system + dayKey(now) + (S.profile.date || "") + (S.profile.time || "");
    if (astroData.k === key) return astroData.v;
    const tr = Astro.transits(ch, now, S.system), col = Astro.collective(now, S.system), up = Astro.upcoming(now, 30, S.system, ch);
    astroData.k = key; astroData.v = { ch, tr, col, up };
    return astroData.v;
  }

  function transitCard(t, ch) {
    const P = AX.planets[t.transit] || {}, N = AX.planets[t.natal] || {}, pr = pairOf(t.transit, t.natal), A = AX.aspects[t.key];
    const fam = t.family === "soft" ? "soft" : "hard";
    const where = t.house ? ` It moves through your ${t.house}${["st", "nd", "rd"][t.house - 1] || "th"} house of ${AX.houseTheme[t.house - 1]}.` : "";
    return `<details class="tr ${t.family}"><summary><span class="g2">${g(t.transit)}<i style="color:${ASP_COL[t.family]}">${t.glyph}</i>${g(t.natal)}</span><span class="tt"><b>${esc(tdesc(t))}</b><small>${t.orb.toFixed(1)}° orb · ${t.applying ? "building" : "easing"}${t.retro ? " · retrograde" : ""}</small></span></summary>
      <p><b>The archetypes.</b> ${esc(pname(t.transit))}${P.archetype ? ", " + esc(P.archetype) + "," : ""} ${A.verb} your ${esc(t.natal === "Node" ? "North Node" : t.natal)}: ${esc(N.natal || "")}. ${pr ? esc(pr[0]) + " " : ""}${esc(A.text)}${esc(where)}</p>
      <p><b>In dreams and altered states.</b> Look for ${esc(P.dreams || "")}. In meditation, breathwork or deep reflection you may notice ${esc(P.altered || "")}.</p>
      <p><b>At work and with others.</b> ${esc(cap((fam === "hard" ? P.workHard : P.workSoft) || ""))}${pr ? ". " + esc(pr[1]) : "."}</p>
      <p class="tip"><b>Try this.</b> ${esc(t.family === "soft" ? P.tipSoft : P.tipHard)}</p></details>`;
  }
  function collectiveCard(c) {
    const pr = pairOf(c.a, c.b) || ["", ""], A = AX.aspects[c.key], fam = c.family === "soft" ? "soft" : "hard";
    const pa = AX.planets[c.a], pb = AX.planets[c.b];
    return `<details class="tr ${c.family}"><summary><span class="g2">${g(c.a)}<i style="color:${ASP_COL[c.family]}">${c.glyph}</i>${g(c.b)}</span><span class="tt"><b>${esc(cdesc(c))}</b><small>${c.era ? "background of the era" : "this week"} · ${c.orb.toFixed(1)}°${c.applying ? " · building" : " · easing"}</small></span></summary>
      <p><b>The archetypes.</b> ${esc(pr[0])} ${esc(A.text)}</p>
      <p><b>What people are feeling.</b> ${esc(cap(fam === "hard" ? pa.workHard : pa.workSoft))}, mixed with ${esc(fam === "hard" ? pb.workHard : pb.workSoft)}.</p>
      <p><b>Watch for at work.</b> ${esc(pr[1])}</p>
      <p><b>Symbols in the field.</b> ${esc(pa.dreams.split(", ").slice(0, 4).join(", "))}, and ${esc(pb.dreams.split(", ").slice(0, 4).join(", "))}.</p></details>`;
  }
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

  function tipsList(d) {
    const tips = [], td = Astro.today(S.system, new Date());
    d.tr.list.slice(0, 5).forEach(t => { const P = AX.planets[t.transit]; const tx = t.family === "soft" ? P.tipSoft : P.tipHard; if (tx) tips.push({ h: tdesc(t), b: `${tx} This touches ${(AX.planets[t.natal] || {}).natal || t.natal}.` }); });
    if (d.col.retro.includes("Mercury")) tips.push({ h: "Mercury retrograde", b: "Review, revise and reconnect. Back up files, reread contracts and expect old conversations to resurface." });
    d.col.retro.filter(r => r !== "Mercury").forEach(r => tips.push({ h: `${r} retrograde`, b: `A season to revisit ${AX.planets[r].natal.replace(/^your /, "").replace(/ your /g, " ")}. Look inward before pushing outward.` }));
    const hard = d.col.list.find(c => c.family === "hard" && !c.era) || d.col.list.find(c => c.family === "hard");
    if (hard) { const pr = pairOf(hard.a, hard.b); tips.push({ h: `With others: ${cdesc(hard)}`, b: `${pr ? pr[1] + " " : ""}Give people extra room, assume stress before malice, and keep your own reactions slow.` }); }
    const soft = d.col.list.find(c => c.family === "soft");
    if (soft) { const pr = pairOf(soft.a, soft.b); tips.push({ h: `Use the opening: ${cdesc(soft)}`, b: `${pr ? pr[0] + " " : ""}A good window to collaborate and try something new.` }); }
    const top = d.tr.list[0];
    if (top) tips.push({ h: "Dream practice", b: `Keep a journal by your bed. With ${tdesc(top)}, notice ${AX.planets[top.transit].dreams}. Write the image first, then the feeling, then what it reminds you of in waking life.` });
    tips.push({ h: `${td.phase} in ${td.moon.sign}`, b: C.phases[td.phase] });
    return tips;
  }

  function astroProfileText(d) {
    if (!d) return {};
    const ch = d.ch;
    const natal = PL_ORDER.map(k => `${pname(k)} ${ch.planets[k].sign} ${ch.planets[k].degree}°${ch.planets[k].house ? " (house " + ch.planets[k].house + ")" : ""}${ch.planets[k].retro ? " R" : ""}`).join("; ") + (ch.rising ? `; Ascendant ${ch.rising.sign} ${ch.rising.degree}°; Midheaven ${ch.mc.sign} ${ch.mc.degree}°` : "");
    const transits = d.tr.list.slice(0, 7).map(t => `${tdesc(t)} (${t.orb.toFixed(1)}°, ${t.applying ? "building" : "easing"}${t.retro ? ", retrograde" : ""})`).join("; ");
    const coll = d.col.list.slice(0, 7).map(c => `${cdesc(c)} (${c.orb.toFixed(1)}°${c.era ? ", long-running" : ""})`).join("; ") + (d.col.retro.length ? `. Retrograde: ${d.col.retro.join(", ")}` : "");
    const dates = d.up.slice(0, 8).map(u => `${u.date.toLocaleDateString("en-US", { month: "short", day: "numeric" })} ${u.a} ${u.aspect.key} ${u.kind === "personal" ? "natal " : ""}${u.b}`).join("; ");
    return { natal, transits, collective: coll, upcoming: dates };
  }

  function astro(el, tab) {
    tab = tab || astro.cur || "chart"; astro.cur = tab;
    const d = astroData();
    const head = `<div class="top"><a class="logolink" href="../" target="_blank" rel="noopener" title="Visit jornadaway.com"><img class="logo" src="../assets/img/logo-white.svg" alt="Jornada"></a>${sysToggleHTML()}</div>
      <div class="seg">${[["chart", "Chart"], ["tips", "Tips"], ["transits", "Transits"], ["ask", "Ask"]].map(([k, l]) => `<button data-tab2="${k}" class="${tab === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
    if (!d) {
      el.innerHTML = head + `<span class="eyebrow">Astrology</span><h2>Add your birth details</h2><p>Your full chart and transits come from your birth date, time and place.</p><button class="btn" id="addb">Add birth details</button>`;
      el.querySelector("#addb").onclick = () => go("birth", true);
    } else if (tab === "chart") el.innerHTML = head + (isMember() ? astroChart(d) : astroChartBasic(d));
    else if (!isMember()) el.innerHTML = head + locked(tab === "transits" ? "Your transits" : tab === "tips" ? "Tips for the sky right now" : "Ask about your transits", tab === "transits" ? "See how today's planets touch your chart, with archetypes to watch for in dreams, at work and in your relationships." : tab === "tips" ? "Practical guidance drawn from your personal transits and the collective sky, updated daily." : "Ask questions about your transits and get answers drawn from your full chart.");
    else if (tab === "transits") el.innerHTML = head + astroTransits(d);
    else if (tab === "tips") el.innerHTML = head + `<span class="eyebrow">Tips for now</span><h2>Working with the sky</h2><p class="muted">Drawn from your personal transits and the collective sky.</p>${weekOverview(d)}${(() => { const tl = tipsList(d); return `<details class="card aspects tipsall"><summary><span class="eyebrow" style="margin:0">Tips for individual transits</span><span class="link" style="padding:0">Show ${tl.length}</span></summary>${tl.map(t => `<div class="tipitem"><span class="eyebrow">${esc(t.h)}</span><p>${esc(t.b)}</p></div>`).join("")}</details>`; })()}<button class="link" data-res>Resources for going deeper</button>`;
    else return astroAsk(el, head, d);
    wire(el); astroWire(el);
  }

  // ---------- chart portrait (overall read before the details) ----------
  const EL_TEXT = {
    Fire: { many: "Fire runs strong in your chart. You come alive through action, inspiration and play, and you tend to light the room before you have finished thinking it through.", few: "Fire is quiet in your chart. Motivation may come from steadiness or meaning more than excitement, and you may need to choose courage deliberately rather than wait to feel it." },
    Earth: { many: "Earth is strong in your chart. You trust what is real and tested, you build slowly and well, and your body and your senses are good guides.", few: "Earth is light in your chart. Ideas and feelings may come easier than routines, money and the body, so simple daily structure is unusually healing for you." },
    Air: { many: "Air leads your chart. You live through ideas, words and people, you see patterns quickly, and you need conversation the way some people need food.", few: "Air is light in your chart. You may know things in your gut before you can explain them, and stepping back to name what you feel can bring real relief." },
    Water: { many: "Water fills your chart. You feel deeply, read the room without trying and carry other people's moods, so protecting your energy matters.", few: "Water is light in your chart. You may meet life with logic or action first, and feelings can arrive later and all at once. Slowing down lets them in." }
  };
  const MODE_TEXT = {
    Cardinal: "Most of your planets are in cardinal signs, the initiators. You are at your best starting things, setting direction and getting a group moving.",
    Fixed: "Most of your planets are in fixed signs, the sustainers. You are loyal, determined and hard to move once you commit, which is both your strength and your growing edge.",
    Mutable: "Most of your planets are in mutable signs, the adapters. You are flexible, curious and quick to adjust, and you do your best work when life keeps changing."
  };
  const RULER = { Aries: "Mars", Taurus: "Venus", Gemini: "Mercury", Cancer: "Moon", Leo: "Sun", Virgo: "Mercury", Libra: "Venus", Scorpio: "Mars", Sagittarius: "Jupiter", Capricorn: "Saturn", Aquarius: "Saturn", Pisces: "Jupiter" };
  const ord = n => n + (["st", "nd", "rd"][((n + 90) % 100 - 10) % 10 - 1] || "th");
  function chartPortrait(ch) {
    const sn = x => C.signs[x.sign], and = t => t.replace(/, ([^,]*)$/, " and $1");
    const W = { Sun: 2, Moon: 2, Mercury: 1, Venus: 1, Mars: 1, Jupiter: 0.5, Saturn: 0.5 };
    const el = { Fire: 0, Earth: 0, Air: 0, Water: 0 }, mo = { Cardinal: 0, Fixed: 0, Mutable: 0 };
    Object.entries(W).forEach(([k, w]) => { const z = C.signs[ch.planets[k].sign]; el[z.element] += w; mo[z.mode] += w; });
    if (ch.rising) { el[sn(ch.rising).element] += 2; mo[sn(ch.rising).mode] += 2; }
    const elS = Object.entries(el).sort((a, b) => b[1] - a[1]), moS = Object.entries(mo).sort((a, b) => b[1] - a[1]);
    const parts = [];
    parts.push(`<p class="lead">${esc(ch.sun.sign)} Sun, ${esc(ch.moon.sign)} Moon${ch.rising ? `, ${esc(ch.rising.sign)} Rising` : ""}.</p>`);
    parts.push(`<p>Your Sun puts ${esc(and(sn(ch.sun).key))} at the center of who you are. Your Moon says you feel most at home with ${esc(and(sn(ch.moon).key))}${ch.rising ? `, and your Rising means people first meet you through ${esc(and(sn(ch.rising).key))}` : ""}. ${ch.sun.sign === ch.moon.sign ? "With the Sun and Moon in the same sign, what you want and what you need usually point the same way." : sn(ch.sun).element === sn(ch.moon).element ? "Your Sun and Moon share an element, so your will and your feelings tend to cooperate." : `Your Sun is ${sn(ch.sun).element.toLowerCase()} and your Moon is ${sn(ch.moon).element.toLowerCase()}, so part of your journey is letting what you want and what you need both have a voice.`}</p>`);
    parts.push(`<p>${esc(EL_TEXT[elS[0][0]].many)}${elS[3][1] <= 1 ? " " + esc(EL_TEXT[elS[3][0]].few) : ""}</p>`);
    if (moS[0][1] > moS[1][1] + 1) parts.push(`<p>${esc(MODE_TEXT[moS[0][0]])}</p>`);
    const bySign = {};
    ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"].forEach(k => (bySign[ch.planets[k].sign] = bySign[ch.planets[k].sign] || []).push(k));
    const st = Object.entries(bySign).filter(([, ks]) => ks.length >= 3 && ks.some(k => W[k] >= 1)).sort((a, b) => b[1].length - a[1].length)[0];
    if (st) { const h = ch.planets[st[1][0]].house; parts.push(`<p>You have a cluster of planets in ${esc(st[0])} (${st[1].join(", ")})${h ? ` in your ${ord(h)} house of ${esc(HOUSES[h - 1].toLowerCase())}` : ""}. Themes of ${esc(and(C.signs[st[0]].key))} are a center of gravity in your life.</p>`); }
    if (ch.rising) {
      const hs = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"].map(k => ch.planets[k].house).filter(Boolean);
      const above = hs.filter(h => h >= 7).length, east = hs.filter(h => h >= 10 || h <= 3).length;
      const hemi = [];
      if (above >= 5) hemi.push("Most of your personal planets sit above the horizon, so your growth tends to happen in public: through work, relationships and the wider world.");
      else if (above <= 2) hemi.push("Most of your personal planets sit below the horizon, so much of your growth happens privately: in your inner life, your home and your close circle.");
      if (east >= 5) hemi.push("Your chart leans east, toward self-direction. You shape your own path and do best with room to choose.");
      else if (east <= 2) hemi.push("Your chart leans west, toward other people. You grow through partnership, and the right people bring out your gifts.");
      if (hemi.length) parts.push(`<p>${esc(hemi.join(" "))}</p>`);
      const r = RULER[ch.rising.sign], rp = r === "Sun" ? ch.sun : r === "Moon" ? ch.moon : ch.planets[r];
      if (rp) parts.push(`<p>Your chart ruler is ${esc(r)}, the ruler of your ${esc(ch.rising.sign)} Rising. It sits in ${esc(rp.sign)}${rp.house ? ` in your ${ord(rp.house)} house of ${esc(HOUSES[rp.house - 1].toLowerCase())}` : ""}, so that part of life tends to steer the whole story.</p>`);
    }
    return `<div class="card portrait"><span class="eyebrow">Who you are, at a glance</span>${parts.join("")}</div>`;
  }
  function weekOverview(d) {
    const now = new Date(), days = [];
    for (let k = 0; k < 7; k++) { const x = new Date(now); x.setDate(x.getDate() + k); days.push(Astro.today(S.system, x)); }
    const moonSigns = [...new Set(days.map(x => x.moon.sign))];
    const phases = [...new Set(days.map(x => x.phase))];
    const end = new Date(now); end.setDate(end.getDate() + 7);
    const wk = d.up.filter(u => u.date <= end);
    const mine = wk.filter(u => u.kind === "personal"), hardN = wk.filter(u => u.aspect.family === "hard").length, softN = wk.filter(u => u.aspect.family === "soft").length;
    const top = d.tr.list[0];
    const tone = !wk.length ? "a quieter week in the sky, good for steady work and integrating what has already shifted" : hardN > softN * 1.4 ? "a week with some friction in it, better for honest effort than for forcing outcomes" : softN > hardN * 1.4 ? "a flowing week with doors that open easily, so say yes to the good invitations" : "a mixed week, with openings and pressure points in about equal measure";
    const heads = [];
    if (top) { const P = AX.planets[top.transit] || {}; const tx = (top.family === "soft" ? P.tipSoft : P.tipHard) || ""; if (tx) heads.push(["Your focus", tx]); }
    const big = phases.find(x => /Full|New/.test(x));
    heads.push(["The Moon", big ? `${big} this week. ${C.phases[big]}` : `The Moon moves through ${moonSigns.join(", ").replace(/, ([^,]*)$/, " and $1")}. Notice how your mood shifts with it.`]);
    const hardC = d.col.list.find(c => c.family === "hard"), softC = d.col.list.find(c => c.family === "soft");
    if (d.col.retro.length) heads.push(["Slow down", `${d.col.retro.join(" and ")} ${d.col.retro.length > 1 ? "are" : "is"} retrograde. Review and revisit before you push ahead.`]);
    else if (hardC) heads.push(["With others", "People may be on edge. Give them extra room and keep your own reactions slow."]);
    else if (softC) heads.push(["Say yes", "A good week to collaborate and try something new."]);
    const key = (mine.length ? mine : wk).slice(0, 3);
    const mood = !wk.length ? "quiet" : hardN > softN * 1.4 ? "hard" : softN > hardN * 1.4 ? "soft" : "mixed";
    const s2 = top ? `Much of what you feel comes from ${tdesc(top)}, which is ${top.applying ? "still building" : "starting to ease"}.` : "No major transits are touching your chart closely right now.";
    const s3 = { quiet: "Use it to rest, catch up with yourself and let recent changes settle.", hard: "Go slower than you want to, and give yourself credit for small steps.", soft: "Use the momentum to start something you have been putting off.", mixed: "Pick one thing to move forward and let the rest wait." }[mood];
    return `<div class="card glow"><span class="eyebrow">Headline tips for the week</span><p class="lead wk">This is ${tone}. ${esc(s2)} ${s3}</p>
      ${heads.slice(0, 3).map(([h, b]) => `<div class="kv2"><b>${esc(h)}</b><span>${esc(b)}</span></div>`).join("")}
      ${key.length ? `<div class="kdays"><span class="eyebrow" style="margin-top:14px">Days to watch</span>${key.map(u => `<div class="kv"><span>${u.date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span><span>${g(u.a)} ${esc(u.a)} <i style="color:${ASP_COL[u.aspect.family]}">${u.aspect.key}</i> ${u.kind === "personal" ? "your " : ""}${esc(u.b)}</span></div>`).join("")}</div>` : ""}</div>`;
  }
  function astroWire(el) {
    el.querySelectorAll("[data-tab2]").forEach(b => b.onclick = () => go("astro", b.dataset.tab2));
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { S.system = b.dataset.s; save(); go("astro", astro.cur); });
    el.querySelectorAll("[data-res]").forEach(b => b.onclick = () => go("resources"));
    const ab = el.querySelector("#addb2"); if (ab) ab.onclick = () => go("birth", true);
    el.querySelectorAll(".editbirth").forEach(b => b.onclick = () => go("birth", true));
  }
  function astroChartBasic(d) {
    const ch = d.ch, p = S.profile;
    const pl = (label, x, kind) => `<div class="place"><span class="eyebrow">${label}</span><h3>${x.sign}<span>${x.degree}° · ${C.signs[x.sign].element} · ${C.signs[x.sign].mode}</span></h3><p style="margin:6px 0 0">${esc(C.signs[x.sign][kind])}</p><p class="muted" style="margin:6px 0 0">Themes: ${esc(C.signs[x.sign].key)}</p></div>`;
    return `<span class="eyebrow">Your birth chart</span><h2>${esc(p.name || "Your")}${p.name ? "'s" : ""} Big Three</h2>
      <p class="muted">${esc(p.place.name)} · ${new Date(p.date + "T12:00").toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}${p.timeUnknown ? "" : " · " + esc(p.time)} · <button class="link editbirth" style="padding:0">Edit</button></p>
      ${chartPortrait(ch)}
      <div class="card">${pl("Sun · your core self", ch.sun, "sun")}${pl("Moon · your emotional nature", ch.moon, "moon")}${ch.rising ? pl("Rising · how you meet the world", ch.rising, "rising") : `<div class="place"><span class="eyebrow">Rising</span><p>Add your birth time to calculate your Rising sign and houses.</p></div>`}<button class="link" data-share="big3" style="padding:12px 0 0">Share my Big Three</button></div>
      ${ch.houses ? `<div class="card"><span class="eyebrow">Whole Sign houses</span><div class="houses">${ch.houses.map((s, i) => `<div><b>${i + 1} · ${s}</b>${HOUSES[i]}</div>`).join("")}</div></div>` : ""}
      ${locked("Your full chart wheel", "See every planet, your aspects and the archetypes behind them, drawn as a full birth chart wheel.")}
      <p class="fine">${S.system === "vedic" ? "Vedic (sidereal) positions use the Lahiri ayanamsa." : "Western (tropical) zodiac with Whole Sign houses."}</p>`;
  }
  function astroChart(d) {
    const ch = d.ch, p = S.profile;
    const rows = PL_ORDER.map(k => { const x = ch.planets[k]; return `<tr><td class="gl">${g(k)}</td><td>${esc(pname(k))}</td><td>${esc(sname(x.sign))}</td><td>${fmtDeg(x)}${x.retro ? " ℞" : ""}</td><td>${x.house || ""}</td></tr>`; }).join("")
      + (ch.rising ? `<tr><td class="gl">AC</td><td>Ascendant</td><td>${esc(sname(ch.rising.sign))}</td><td>${fmtDeg(ch.rising)}</td><td>1</td></tr><tr><td class="gl">MC</td><td>Midheaven</td><td>${esc(sname(ch.mc.sign))}</td><td>${fmtDeg(ch.mc)}</td><td>${((ch.mc.index - ch.rising.index + 12) % 12) + 1}</td></tr>` : "");
    const asp = Astro.natalAspects(ch).slice(0, 12);
    const pl = (label, x, kind) => `<div class="place"><span class="eyebrow">${label}</span><h3>${x.sign}<span>${x.degree}° · ${C.signs[x.sign].element} · ${C.signs[x.sign].mode}</span></h3><p style="margin:6px 0 0">${esc(C.signs[x.sign][kind])}</p></div>`;
    return `<span class="eyebrow">Your birth chart</span><h2>${esc(p.name || "Your")}${p.name ? "'s" : ""} chart</h2>
      <p class="muted">${esc(p.place.name)} · ${new Date(p.date + "T12:00").toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}${p.timeUnknown ? " · time unknown" : " · " + esc(p.time)} · <button class="link editbirth" style="padding:0">Edit</button></p>
      <div class="card wheelcard">${wheelSVG(ch)}<div class="legend"><span><i style="background:${ASP_COL.soft}"></i>flowing</span><span><i style="background:${ASP_COL.hard}"></i>tension</span><span><i style="background:${ASP_COL.conj}"></i>angles</span></div></div>
      ${ch.rising ? "" : `<p class="fine">Without a birth time the wheel starts at 0° Aries and has no houses, Ascendant or Midheaven. <button class="link" id="addb2" style="padding:0">Add your birth time</button></p>`}
      ${chartPortrait(ch)}
      <div class="card">${pl("Sun · your core self", ch.sun, "sun")}${pl("Moon · your emotional nature", ch.moon, "moon")}${ch.rising ? pl("Rising · how you meet the world", ch.rising, "rising") : ""}<button class="link" data-share="big3" style="padding:12px 0 0">Share my Big Three</button></div>
      ${ch.houses ? `<div class="card"><span class="eyebrow">Whole Sign houses</span><div class="houses">${ch.houses.map((s, i) => `<div><b>${i + 1} · ${s}</b>${HOUSES[i]}</div>`).join("")}</div></div>` : ""}
      <details class="card aspects"><summary><span class="eyebrow" style="margin:0">Placements</span><span class="link" style="padding:0">Show all</span></summary><table class="pt"><thead><tr><th></th><th>Planet</th><th>Sign</th><th>Degree</th><th>House</th></tr></thead><tbody>${rows}</tbody></table></details>
      <details class="card aspects"><summary><span class="eyebrow" style="margin:0">Major aspects</span><span class="link" style="padding:0">Show ${asp.length}</span></summary>${asp.map(a => { const pr = pairOf(a.a, a.b); return `<div class="kv2"><b>${g(a.a)} ${esc(a.a)} <i style="color:${ASP_COL[a.family]}">${esc(AX.aspects[a.key].name)}</i> ${g(a.b)} ${esc(a.b)}</b><span>${pr ? esc(pr[0]) : esc(AX.aspects[a.key].text)}</span></div>`; }).join("")}</details>
      <p class="fine">${S.system === "vedic" ? "Vedic (sidereal) positions use the Lahiri ayanamsa. Rahu and Ketu are the mean lunar nodes." : "Western (tropical) zodiac, Whole Sign houses, mean lunar node."}</p>`;
  }
  function astroTransits(d) {
    const fmtD = x => x.date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    const sky = d.col.sky;
    return `<span class="eyebrow">${new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</span><h2>Transits</h2>
      <p class="muted">Where the planets are now, and how they touch your chart. Tap any transit to open it.</p>
      <h3 class="sec">Your personal transits</h3>
      ${d.tr.list.length ? d.tr.list.slice(0, 10).map(t => transitCard(t, d.ch)).join("") : `<p class="muted">No major transits to your chart within orb today. A good time to integrate.</p>`}
      <h3 class="sec">The collective sky</h3>
      <p class="muted" style="margin-top:0">What everyone is moving through. Useful for reading the mood at home, at work and in the news.</p>
      ${d.col.list.map(collectiveCard).join("")}
      ${d.col.retro.length ? `<div class="card"><span class="eyebrow">Retrograde now</span><p style="margin:0">${d.col.retro.map(r => `${g(r)} ${r}`).join(" · ")}</p><p class="muted" style="margin:6px 0 0">Retrograde periods turn a planet's energy inward: review, revisit and reflect.</p></div>` : ""}
      <h3 class="sec">Dates to watch · next 30 days</h3>
      <div class="card">${d.up.slice(0, 24).map(u => `<div class="kv"><span>${fmtD(u)}</span><span><span class="tag ${u.kind}">${u.kind === "personal" ? "you" : "all"}</span> ${g(u.a)} ${esc(u.a)} <i style="color:${ASP_COL[u.aspect.family]}">${u.aspect.key}</i> ${u.kind === "personal" ? "your " : ""}${esc(u.b)}</span></div>`).join("") || `<p class="muted">No exact aspects in the next 30 days.</p>`}</div>
      <div class="card"><span class="eyebrow">Planets today</span>${PL_ORDER.map(k => `<div class="kv"><span>${g(k)} ${esc(pname(k))}</span><span>${esc(sname(sky[k].sign))} ${fmtDeg(sky[k])}${sky[k].retro ? " ℞" : ""}</span></div>`).join("")}</div>`;
  }
  function astroAsk(el, head, d) {
    S.astroThreads = S.astroThreads || {};
    const tk = dayKey(); const t = S.astroThreads[tk] = S.astroThreads[tk] || { msgs: [] };
    const tops = d.tr.list.slice(0, 3), col = d.col.list.filter(c => c.family !== "soft").slice(0, 2);
    const sug = [];
    if (tops[0]) sug.push(`How can I make the most of ${tdesc(tops[0])}?`.replace(" your ", " my "));
    if (tops[0]) sug.push(`What dream symbols might show up while ${tverb(tops[0])}?`);
    if (col[0]) sug.push(`What should I watch for in coworkers or my boss while ${cverb(col[0])}?`);
    if (tops[1]) sug.push(`What is ${tdesc(tops[1])} asking me to become aware of?`.replace(" your ", " my "));
    if (col[1]) sug.push(`How do I stay grounded while ${cverb(col[1])}?`);
    if (d.col.retro.length) sug.push(`What does ${d.col.retro[0]} retrograde ask of me right now?`);
    sug.push("What should I bring conscious awareness to this week?");
    const bubbles = t.msgs.map(m => m.role === "user" ? `<div class="msg me">${esc(m.content)}</div>` : `<div class="msg ai">${md(m.content)}</div>`).join("");
    el.innerHTML = head + `${t.msgs.length ? "" : `<span class="eyebrow">Ask about your transits</span><h2>Make the most of this sky</h2><p class="muted">Questions are answered from your chart, your personal transits and the collective sky, with archetypal symbols to watch for in dreams, deep states and the people around you.</p>`}
      <div class="chips" style="margin:12px 0 6px">${(t.msgs.length ? sug.slice(0, 2) : sug).map(q => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>
      <div class="thread" id="th">${bubbles}</div>
      ${askMeter()}
      <div class="composer"><textarea id="q" rows="1" placeholder="Ask about a transit..."></textarea><button class="btn" id="go" aria-label="Send" disabled>Ask</button></div>
      <p class="fine">For reflection and self-awareness. Astrology describes archetypal themes, not fixed outcomes.</p>`;
    wire(el); astroWire(el);
    const q = el.querySelector("#q"), go_ = el.querySelector("#go"), th = el.querySelector("#th");
    const grow = () => { q.style.height = "auto"; q.style.height = Math.min(q.scrollHeight, 160) + "px"; go_.disabled = !q.value.trim(); };
    q.oninput = grow; go_.onclick = send;
    q.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && !go_.disabled) { e.preventDefault(); send(); } };
    el.querySelectorAll("[data-q]").forEach(c => c.onclick = () => { q.value = c.dataset.q; send(); });
    if (t.msgs.length) setTimeout(() => th.lastElementChild && th.lastElementChild.scrollIntoView({ block: "start" }), 50);
    async function send() {
      const text = q.value.trim(); if (!text) return;
      t.msgs.push({ role: "user", content: text }); save();
      th.insertAdjacentHTML("beforeend", `<div class="msg me">${esc(text)}</div><div class="msg ai typing"><i></i><i></i><i></i></div>`);
      q.value = ""; grow(); go_.disabled = true;
      let reply = null;
      if (CRISIS.test(text)) reply = "I'm really glad you said something. You deserve real support right now, not a reading.\n\nIn the US you can call or text **988** any time. If you're in immediate danger, call **911**.";
      else if (CFG.apiBase) {
        try { reply = await askServer(t, text, { mode: "astro" }); } catch (e) { reply = null; }
      }
      if (!reply) reply = astroGuided(text, d);
      t.msgs.push({ role: "assistant", content: reply });
      const keys = Object.keys(S.astroThreads).sort(); while (keys.length > 14) delete S.astroThreads[keys.shift()];
      save(); go("astro", "ask");
    }
  }
  function astroGuided(q, d) {
    const ql = q.toLowerCase();
    const t = d.tr.list.find(x => ql.includes(x.transit.toLowerCase()) && ql.includes(x.natal.toLowerCase()) && (ql.includes(' my ') || ql.includes(' your '))) || d.tr.list.find(x => ql.includes(x.transit.toLowerCase())) || d.tr.list[0];
    const c = d.col.list.find(x => ql.includes(x.a.toLowerCase()) && ql.includes(x.b.toLowerCase()));
    if (c && (!t || !ql.includes(t.natal.toLowerCase()))) { const pr = pairOf(c.a, c.b); return `**${cdesc(c)}.** ${pr[0]} ${AX.aspects[c.key].text}\n\n**Watch for at work:** ${pr[1]}\n\n**In dreams:** ${AX.planets[c.a].dreams}; ${AX.planets[c.b].dreams}.`; }
    if (!t) return "There are no strong transits to your chart today, which can be a good time to rest and integrate. Watch the collective sky on the Transits tab.";
    const P = AX.planets[t.transit], pr = pairOf(t.transit, t.natal);
    return `**${tdesc(t)}.** ${pr ? pr[0] + " " : ""}${AX.aspects[t.key].text}\n\n**In dreams and altered states:** look for ${P.dreams}. You may notice ${P.altered}.\n\n**With others:** ${cap(t.family === "soft" ? P.workSoft : P.workHard)}.\n\n**Try this:** ${t.family === "soft" ? P.tipSoft : P.tipHard}`;
  }

  function resources(el) {
    if (!isMember()) { el.innerHTML = `${top("profile")}<span class="eyebrow">Go deeper</span><h2>Resources</h2>${locked("The Jornada library", "The books, journals and teachers behind Jornada's approach to archetypal astrology, Vedic astrology and the Enneagram.")}`; return wire(el); }
    el.innerHTML = `${top("profile")}<span class="eyebrow">Go deeper</span><h2>Resources</h2><p class="muted">The books, journals and teachers behind Jornada's approach to archetypal astrology, Vedic astrology and the Enneagram.</p>
      <input class="f" id="rq" placeholder="Search by title or author">
      <div id="rl"></div>`;
    wire(el);
    const draw = f => { el.querySelector("#rl").innerHTML = AX.resources.map(gp => { const items = gp.items.filter(i => !f || i.join(" ").toLowerCase().includes(f)); return items.length ? `<h3 class="sec">${esc(gp.group)}</h3>${gp.note ? `<p class="fine" style="margin-top:0">${esc(gp.note)}</p>` : ""}<div class="card res">${items.map(i => `<div class="ri"><b>${i[3] ? `<a href="${esc(i[3])}" target="_blank" rel="noopener">${esc(i[1])}</a>` : esc(i[1])}</b><span>${esc(i[0])}${i[2] ? " · " + esc(i[2]) : ""}</span></div>`).join("")}</div>` : ""; }).join("") || `<p class="muted">No matches.</p>`; };
    draw(""); el.querySelector("#rq").oninput = e => draw(e.target.value.trim().toLowerCase());
  }

  function friendOverview(pp, me, them, ti) {
    const parts = [];
    if (ti && pp.type) {
      const a = AX.friend[ti.t], b = AX.friend[pp.type];
      parts.push(`<p><b>What you bring each other.</b> You bring ${esc(a.gives)}. ${esc(pp.name)} brings ${esc(b.gives)}.</p>`);
      parts.push(`<p><b>What you each need.</b> You need ${esc(a.needs)}. ${esc(pp.name)} needs ${esc(b.needs)}.</p>`);
      parts.push(`<p><b>Where it can snag.</b> You ${esc(a.clash)}, and ${esc(pp.name)} ${esc(b.clash.replace(/^tend to/, "tends to"))}.</p>`);
      parts.push(`<p><b>Keeping it good.</b> With ${esc(pp.name)}, ${esc(b.support)}. They can do the same for you if they ${esc(a.support.replace(/their/g, "your").replace(/them/g, "you"))}.</p>`);
    }
    if (me && them) {
      const syn = Astro.synastry(me, them), soft = syn.filter(x => x.family === "soft").length, hard = syn.filter(x => x.family === "hard").length;
      const moon = syn.find(x => (x.a === "Moon" || x.b === "Moon"));
      const tone = soft > hard * 1.4 ? "mostly flowing, an easy friendship that restores you both" : hard > soft * 1.4 ? "charged and growth-producing, a friendship that challenges you both to grow" : "a mix of ease and friction, with enough spark to keep it real";
      parts.push(`<p><b>In the charts.</b> Your contacts are ${tone} (${soft} flowing, ${hard} challenging). ${esc(C.elementPairs[pairKey(C.signs[me.sun.sign].element, C.signs[them.sun.sign].element)])}</p>`);
      if (moon) parts.push(`<p><b>Emotional bond.</b> Your ${esc(moon.a)} ${esc(AX.aspects[moon.key].verb)} their ${esc(moon.b)}. ${esc((pairOf(moon.a, moon.b) || [""])[0])}</p>`);
    }
    return parts.join("");
  }

  // ---------- Enneagram hub ----------
  const ARROWS = { 1: [7, 4], 2: [4, 8], 3: [6, 9], 4: [1, 2], 5: [8, 7], 6: [9, 3], 7: [5, 1], 8: [2, 5], 9: [3, 6] };
  function ennea(el) {
    const ti = typeInfo();
    if (!ti) {
      el.innerHTML = `${top()}<span class="eyebrow">Enneagram</span><h2>Find your type</h2><p>Nine patterns of personality, and the path of growth hidden inside each one. Take the Jornada assessment or choose the type you already know.</p><button class="btn" data-go="enneaChoice">${S.ennea.answers.some(a => a != null) ? "Continue the test" : "Find your type"}</button>`;
      return wire(el);
    }
    const [grow, stress] = ARROWS[ti.t], wings = [ti.t === 1 ? 9 : ti.t - 1, ti.t === 9 ? 1 : ti.t + 1];
    const full = ti.inst ? `../enneagram/result.html?r=${ti.inst.toLowerCase()}-${ti.t}` : null;
    const aff = ti.lib.affirmations ? pick(ti.lib.affirmations, dayOfYear()) : null, sc = enneaScores(), wg = wingOf();
    el.innerHTML = `${top()}<span class="eyebrow">Your Enneagram</span>
      <div class="ring" style="margin-bottom:16px"><div class="typebadge">${ti.t}</div><div><h2>${esc(ti.T.name)}</h2><div class="muted">${ti.inst ? esc(E.instincts[ti.inst].name) + " · " : ""}${esc(ti.T.center)} center</div></div></div>
      ${ti.sub ? `<div class="card glow"><span class="eyebrow">${esc(ti.sub.title)}</span><p style="margin:0">${esc(ti.sub.text)}</p></div>` : ""}
      ${sc ? `<button class="card resbtn" data-go="scores"><span class="eyebrow">Your full results</span>${miniRank(sc, ti.t)}<span class="link" style="padding:0">See all nine types, your wing and your subtypes</span></button>`
        : `<div class="card"><span class="eyebrow">Your full results</span><p class="muted" style="margin:0 0 12px">Take the Jornada assessment to see how you score on all nine types, which wing you lean toward and how your instincts stack.</p><button class="btn" data-go="enneaChoice">${S.ennea.answers.some(a => a != null) ? "Continue the test" : "Take the assessment"}</button></div>`}
      <div class="card"><span class="eyebrow">Core motivation</span><p>${esc(ti.T.motive)}</p><span class="eyebrow" style="margin-top:12px">Your growing edge</span><p style="margin:0">${esc(ti.lib.focus)}</p></div>
      <div class="card"><span class="eyebrow">Your arrows and wings</span>
        <div class="kv"><span>Growth, at your best</span><span>Moves toward ${grow} · ${esc(E.types[grow].name)}</span></div>
        <div class="kv"><span>Stress, under pressure</span><span>Moves toward ${stress} · ${esc(E.types[stress].name)}</span></div>
        ${wg ? `<div class="kv"><span>Your wing</span><span>${wg.balanced ? `Balanced · ${wings.join(" and ")}` : `${ti.t}w${wg.w} · ${esc(E.types[wg.w].name)}`}</span></div>` : `<div class="kv"><span>Wings</span><span>${wings.map(w => `${w} · ${esc(E.types[w].name)}`).join("<br>")}</span></div>`}
        <p class="muted" style="margin:10px 0 0">Notice the qualities of ${E.types[grow].name.replace(/^The /, "the ")} showing up when you feel secure, and the habits of ${E.types[stress].name.replace(/^The /, "the ")} when you are stretched thin.</p></div>
      ${ti.sub ? `<div class="card"><span class="eyebrow">Path of growth</span><p style="margin:0">${esc(ti.sub.growth)}</p></div>` : ""}
      <div class="card"><span class="eyebrow">Practices for your type</span>${ti.lib.tips.slice(0, isMember() ? 5 : 2).map(x => `<div class="kv2"><span style="color:var(--g2);margin:0">${esc(x)}</span></div>`).join("")}${isMember() ? "" : `<p class="muted" style="margin:10px 0 0">Members see every practice for their type. <button class="link" data-go="plan" style="padding:0">See membership</button></p>`}</div>
      ${aff ? `<div class="card light"><span class="eyebrow" style="color:var(--blue)">Today's affirmation</span><p style="margin:0;font-family:var(--serif);font-size:1.3rem">${esc(aff)}</p></div>` : ""}
      <h3 class="sec">Go deeper</h3>
      <div class="card">
        ${sc ? `<button class="deeper" data-go="scores"><b>Your full results</b><span>Your ranking, wing, instincts and subtypes</span></button>` : ""}
        <button class="deeper" data-share="ennea"><b>Share your type</b><span>A card for stories, posts and texts</span></button>
        ${full ? `<a class="deeper" href="${full}" target="_blank" rel="noopener"><b>Your subtype on the website</b><span>All 27 subtypes, in depth</span></a>` : ""}
        <a class="deeper" href="../doors/enneagram.html" target="_blank" rel="noopener"><b>The Enneagram door</b><span>How Jornada works with the Enneagram</span></a>
        <button class="deeper" data-res><b>Books and teachers</b><span>Chestnut, Riso and Hudson, Palmer, Maitri and more</span></button>
        <button class="deeper" data-go="enneaChoice"><b>Retake or change your type</b><span>Not sure it fits? Try again</span></button>
      </div>`;
    wire(el); el.querySelectorAll("[data-res]").forEach(b => b.onclick = () => go("resources"));
  }

  function miniRank(sc, t) {
    return `<div class="mini">${sc.types.slice(0, 3).map((x, n) => `<div class="mrow${x.k === t ? " me" : ""}"><b>${n + 1}</b><span>${x.k} · ${esc(E.types[x.k].name.replace(/^The /, ""))}</span><i><u style="width:${Math.max(3, pct100(x.v))}%"></u></i><em>${pct100(x.v)}</em></div>`).join("")}</div>`;
  }
  const bar = (label, v, on, sub) => `<div class="brow${on ? " me" : ""}"><div class="bl"><span>${label}</span><em>${pct100(v)}</em></div><i><u style="width:${Math.max(3, pct100(v))}%"></u></i>${sub ? `<small>${sub}</small>` : ""}</div>`;
  const CENTERS = { Gut: [8, 9, 1], Heart: [2, 3, 4], Head: [5, 6, 7] };
  function scores(el) {
    const sc = enneaScores(), ti = typeInfo();
    if (!sc) {
      el.innerHTML = `${top("ennea")}<span class="eyebrow">Your Enneagram</span><h2>Full results</h2>
        <div class="card"><p style="margin:0 0 12px">${ti ? "You chose your type directly, so there are no test scores yet." : "You haven't taken the assessment yet."} Take the Jornada assessment to see how you score on all nine types, which wing you lean toward and how your instincts stack.</p>
        <button class="btn" data-go="enneaChoice">${S.ennea.answers.some(a => a != null) ? "Continue the test" : "Take the assessment"}</button></div>`;
      return wire(el);
    }
    const t = S.ennea.type || sc.types[0].k, wg = wingOf(t), topT = sc.types[0].k;
    const instRank = sc.inst, stack = instRank.map(x => x.k);
    const myInst = S.ennea.inst || stack[0];
    const close = sc.types.filter(x => x.k !== t && Math.abs(x.v - scoreOf(sc, t)) <= 0.04).map(x => x.k);
    const taken = sc.date ? new Date(sc.date).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : "";
    const tri = Object.entries(CENTERS).map(([c, ks]) => { const best = ks.map(k => ({ k, v: scoreOf(sc, k) })).sort((a, b) => b.v - a.v)[0]; return { c, k: best.k }; })
      .sort((a, b) => (a.k === t ? -1 : b.k === t ? 1 : scoreOf(sc, b.k) - scoreOf(sc, a.k)));
    const subs = instRank.map(x => ({ k: x.k, v: x.v, id: x.k.toLowerCase() + "-" + t })).map(x => Object.assign(x, { S: E.subtypes[x.id] }));
    const [wa, wb] = wingPair(t);
    const hist = (S.ennea.history || []).slice(1);
    el.innerHTML = `${top("ennea")}<span class="eyebrow">Your Enneagram</span><h2>Full results</h2>
      <p class="muted" style="margin-top:-4px">${taken ? `Assessment taken ${esc(taken)}${sc.from === "web" ? " on the Jornada website" : ""}. ` : ""}Scores show how strongly each pattern showed up in your answers, from 0 to 100.</p>
      <div class="card glow"><div class="ring"><div class="typebadge">${t}</div><div><h3 style="margin:0">${t}${wg && !wg.balanced ? "w" + wg.w : ""} ${esc(E.instincts[myInst] ? E.instincts[myInst].short : "")}</h3><div class="muted">${esc(E.types[t].name)}${wg && !wg.balanced ? " with a " + wg.w + " wing" : ""} · ${esc(E.instincts[myInst].name)} subtype</div></div></div>
        ${t !== topT ? `<p class="muted" style="margin:12px 0 0">You chose type ${t}. Your highest score was type ${topT}, ${esc(E.types[topT].name)}.</p>` : close.length ? `<p class="muted" style="margin:12px 0 0">Type ${close.join(" and ")} scored close to yours. Many people see themselves in more than one type, so read both and notice which feels true.</p>` : ""}</div>

      <h3 class="sec">All nine types</h3>
      <div class="card rank">${sc.types.map((x, n) => `<details class="rk${x.k === t ? " me" : ""}"><summary><b>${n + 1}</b><span class="nm">${x.k} · ${esc(E.types[x.k].name.replace(/^The /, ""))}</span><i><u style="width:${Math.max(3, pct100(x.v))}%"></u></i><em>${pct100(x.v)}</em></summary>
        <p>${esc(E.types[x.k].motive)}</p><a class="link" href="../enneagram/type-${x.k}.html" target="_blank" rel="noopener">Read about type ${x.k}</a></details>`).join("")}
        <p class="fine" style="text-align:left;margin:10px 0 0">Tap any type to read its core motivation.</p></div>

      <h3 class="sec">Your wing</h3>
      <div class="card">${bar(`${t}w${wa} · ${esc(E.types[wa].name)}`, scoreOf(sc, wa), wg && !wg.balanced && wg.w === wa)}${bar(`${t}w${wb} · ${esc(E.types[wb].name)}`, scoreOf(sc, wb), wg && !wg.balanced && wg.w === wb)}
        <p style="margin:12px 0 0">${wg.balanced ? `Your two wings scored almost the same, so you may draw on both. Some days the ${esc(E.types[wa].name.replace(/^The /, ""))} shows up, other days the ${esc(E.types[wb].name.replace(/^The /, ""))}.` : `You lean toward a ${wg.w} wing. Your ${t} core takes on some of the ${esc(E.types[wg.w].name.replace(/^The /, ""))}: ${esc(E.types[wg.w].motive.replace(/^I want/, "wanting").replace(/\.$/, ""))}.`}</p></div>

      <h3 class="sec">Your instincts</h3>
      <div class="card">${instRank.map((x, n) => bar(`${n + 1}. ${esc(E.instincts[x.k].name)}`, x.v, x.k === myInst, esc(E.instincts[x.k].focus))).join("")}
        <p style="margin:12px 0 0">Your stacking is <b>${stack.join(" / ")}</b>. ${esc(E.instincts[stack[0]].name)} leads, and ${esc(E.instincts[stack[2]].name)} is your blind spot, the area that tends to get the least of your attention.</p></div>

      <h3 class="sec">Your type ${t} subtypes</h3>
      <div class="card rank">${subs.map(x => `<details class="rk sub${x.k === myInst ? " me" : ""}"${x.k === myInst ? " open" : ""}><summary><b>${x.k}</b><span class="nm">${esc(x.S.title)}${x.S.counter ? ` <span class="pill">Countertype</span>` : ""}</span><em>${pct100(x.v)}</em></summary>
        <p>${esc(x.S.text)}</p><span class="eyebrow" style="margin-top:10px">Path of growth</span><p>${esc(x.S.growth)}</p></details>`).join("")}
        <p class="fine" style="text-align:left;margin:10px 0 0">Each subtype is type ${t} shaped by one instinct. Yours is highlighted.</p></div>

      <h3 class="sec">Your strongest type in each center</h3>
      <div class="card">${tri.map(x => `<div class="kv"><span>${x.c} center</span><span>${x.k} · ${esc(E.types[x.k].name)}</span></div>`).join("")}
        <p class="muted" style="margin:10px 0 0">Some teachers call this your tritype: ${tri.map(x => x.k).join("")}. Your core type leads, and the other two color how you think and feel.</p></div>

      ${hist.length ? `<h3 class="sec">Earlier results</h3><div class="card">${hist.map(h => `<div class="kv"><span>${esc(new Date(h.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }))}</span><span>Type ${h.type} · ${esc(h.inst)}</span></div>`).join("")}</div>` : ""}
      <div class="stack" style="margin-top:18px"><button class="btn block" data-share="ennea">Share my type</button><button class="btn ghost block" id="rt">Retake the assessment</button><button class="btn ghost block" data-go="known">Change my type by hand</button></div>`;
    wire(el);
    el.querySelector("#rt").onclick = () => { S.ennea.answers = new Array(NQ).fill(null); save(); go("test"); };
  }
  // Results carried over from the website quiz (?ennea=sx-4&s=t1.t2...t9-sp.so.sx)
  function readWebResult() {
    try {
      const q = new URLSearchParams(location.search), r = (q.get("ennea") || "").toLowerCase(), s = q.get("s") || "";
      const m = r.match(/^(sp|so|sx)-([1-9])$/), h = s.match(/^([\d.]+)-([\d.]+)$/);
      if (m && h) {
        const t = h[1].split(".").map(Number), n = h[2].split(".").map(Number);
        if (t.length === 9 && n.length === 3 && t.concat(n).every(v => v >= 0 && v <= 100)) localStorage.setItem("jornada.pendingEnnea", JSON.stringify({ type: +m[2], inst: m[1].toUpperCase(), t, n, date: q.get("d") || new Date().toISOString() }));
      }
    } catch (e) {}
  }
  readWebResult();
  function takePending() { let p = null; try { p = JSON.parse(localStorage.getItem("jornada.pendingEnnea")); } catch (e) {} return p; }
  function applyPending(p) {
    const types = p.t.map((v, i) => ({ k: i + 1, v: v / 100 })).sort((a, b) => (b.k === p.type) - (a.k === p.type) || b.v - a.v);
    const inst = p.n.map((v, i) => ({ k: INST[i], v: v / 100 })).sort((a, b) => (b.k === p.inst) - (a.k === p.inst) || b.v - a.v);
    recordScores(types, inst, "web", p.date);
    try { localStorage.removeItem("jornada.pendingEnnea"); } catch (e) {}
    save();
  }
  function enneaImport(el) {
    const p = takePending(); if (!p) return go("ennea");
    const cur = S.ennea.type ? `Type ${S.ennea.type}${S.ennea.inst ? " " + S.ennea.inst : ""}` : "";
    el.innerHTML = `${top()}<span class="eyebrow">From the Jornada website</span><h2>Save these results?</h2>
      <div class="card glow"><div class="ring"><div class="typebadge">${p.type}</div><div><h3 style="margin:0">${esc(E.types[p.type].name)}</h3><div class="muted">${esc(E.instincts[p.inst].name)} subtype</div></div></div></div>
      <p class="muted">You took the assessment on the website. ${cur ? `This will replace ${esc(cur)} as your type. Your earlier results stay in your history.` : "Save them here to see your full ranking, wing and subtypes anytime."}</p>
      <div class="stack" style="margin-top:18px"><button class="btn block" id="sv">Save to my Jornada</button><button class="btn ghost block" id="no">Not now</button></div>`;
    el.querySelector("#sv").onclick = () => { applyPending(p); go("scores"); };
    el.querySelector("#no").onclick = () => { try { localStorage.removeItem("jornada.pendingEnnea"); } catch (e) {} go("today"); };
  }

  // ---------- Human Design hub ----------
  const HDT = {
    types: {
      "Generator": { strategy: "Wait to respond", sig: "Satisfaction", notself: "Frustration", text: "You carry steady, renewable life force. Your best work comes from responding to what life brings you, letting your gut say yes or no, rather than forcing things to start." },
      "Manifesting Generator": { strategy: "Wait to respond, then inform", sig: "Satisfaction and peace", notself: "Frustration and anger", text: "You are fast, multi-passionate and built to skip steps. Respond first with your gut, then let people know what you are about to do so they can move with you." },
      "Projector": { strategy: "Wait for the invitation", sig: "Success", notself: "Bitterness", text: "You are here to see others clearly and guide them. Your energy is not built for constant output. Recognition and invitation open the right doors." },
      "Manifestor": { strategy: "Inform before acting", sig: "Peace", notself: "Anger", text: "You are an initiator who can start things on your own. Informing the people around you before you move removes resistance and keeps your path clear." },
      "Reflector": { strategy: "Wait a lunar cycle", sig: "Surprise", notself: "Disappointment", text: "You mirror the health of your community. Big decisions need time. Let a full Moon cycle pass and talk it through before you decide." }
    },
    authority: {
      "Emotional": "Ride your emotional wave before deciding. Clarity comes over time, not in the moment. Sleep on it.",
      "Sacral": "Trust the gut response in the moment, the uh-huh or un-un. Questions with a yes or no answer help it speak.",
      "Splenic": "A quiet, instant knowing in the body. It speaks once and softly, so listen in the now.",
      "Ego Manifested": "Listen for what you truly want and say it out loud. Your will and your word guide you.",
      "Ego Projected": "Notice what your heart wants when you talk it through with someone you trust.",
      "Self-Projected": "Hear yourself speak. The truth of your direction shows up in your own voice.",
      "Mental (Environmental)": "Talk it through with trusted people and notice how different places feel. Clarity comes from the right environment.",
      "Lunar": "Give big decisions a full lunar cycle, about 28 days, and notice how you feel as the Moon moves."
    },
    lines: { 1: "Investigator, needs a solid foundation", 2: "Hermit, natural gifts that need time alone", 3: "Martyr, learns by trial and error", 4: "Opportunist, thrives through network and friendship", 5: "Heretic, practical solutions others project onto", 6: "Role Model, wisdom that ripens with time" },
    centers: {
      Head: ["Inspiration and mental pressure", "You keep a steady way of being inspired.", "You take in other people's questions. Not every question is yours to answer."],
      Ajna: ["Thinking and certainty", "You process in a consistent, reliable way.", "Your mind is flexible and can see many views. You don't have to be certain."],
      Throat: ["Expression and action", "You have a consistent voice and way of expressing.", "Wait for the right timing to speak, rather than speaking to be seen."],
      G: ["Identity, love and direction", "You have a fixed sense of self and direction.", "Your identity is fluid. The right places and people matter a great deal."],
      Heart: ["Willpower and worth", "You have reliable willpower. Keep your promises realistic.", "You have nothing to prove. Avoid promises driven by worth."],
      Sacral: ["Life force and work", "You have sustainable energy for the right work.", "Know when enough is enough. Rest before you are exhausted."],
      SolarPlexus: ["Emotions", "You move in an emotional wave. Clarity takes time.", "You feel others' emotions strongly. Not all of them are yours."],
      Spleen: ["Intuition, health and timing", "You have a steady inner sense of what is healthy.", "Notice what you hold on to that no longer feels good."],
      Root: ["Pressure and drive", "You handle pressure in a consistent way.", "Don't rush to escape pressure. Not every deadline is urgent."]
    }
  };
  const HD_POS = { Head: [120, 30, "tri"], Ajna: [120, 86, "tridown"], Throat: [120, 142, "sq"], G: [120, 198, "dia"], Heart: [168, 216, "trismall"], Sacral: [120, 262, "sq"], SolarPlexus: [192, 262, "triL"], Spleen: [48, 262, "triR"], Root: [120, 318, "sq"] };
  function bodygraph(hd) {
    const defined = new Set(hd.defined);
    let s = `<svg class="bodygraph" viewBox="0 0 240 350" role="img" aria-label="Human Design bodygraph">`;
    for (const [a, b] of window.JornadaHD.CHANNELS) {
      const ca = hd.gateCenter[a], cb = hd.gateCenter[b], on = hd.channels.some(c => c[0] === a && c[1] === b);
      const [x1, y1] = HD_POS[ca], [x2, y2] = HD_POS[cb];
      if (ca === cb) continue;
      s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${on ? "#9FDCCF" : "rgba(255,255,255,.12)"}" stroke-width="${on ? 4 : 2}" stroke-linecap="round"/>`;
    }
    const shape = (x, y, k, fill) => {
      const st = `fill="${fill}" stroke="rgba(255,255,255,.55)" stroke-width="1.2" stroke-linejoin="round"`;
      if (k === "sq") return `<rect x="${x - 20}" y="${y - 20}" width="40" height="40" rx="5" ${st}/>`;
      if (k === "tri") return `<path d="M${x} ${y - 22} L${x + 22} ${y + 16} L${x - 22} ${y + 16}Z" ${st}/>`;
      if (k === "tridown") return `<path d="M${x - 22} ${y - 16} L${x + 22} ${y - 16} L${x} ${y + 22}Z" ${st}/>`;
      if (k === "dia") return `<path d="M${x} ${y - 24} L${x + 24} ${y} L${x} ${y + 24} L${x - 24} ${y}Z" ${st}/>`;
      if (k === "trismall") return `<path d="M${x} ${y - 13} L${x + 14} ${y + 10} L${x - 14} ${y + 10}Z" ${st}/>`;
      if (k === "triL") return `<path d="M${x + 18} ${y - 22} L${x + 18} ${y + 22} L${x - 20} ${y}Z" ${st}/>`;
      return `<path d="M${x - 18} ${y - 22} L${x - 18} ${y + 22} L${x + 20} ${y}Z" ${st}/>`;
    };
    const col = { Head: "#E8C77A", Ajna: "#9FC6DC", Throat: "#C9B27C", G: "#E8C77A", Heart: "#E58B6B", Sacral: "#E58B6B", SolarPlexus: "#C9B27C", Spleen: "#C9B27C", Root: "#C9B27C" };
    for (const c in HD_POS) { const [x, y, k] = HD_POS[c]; s += shape(x, y, k, defined.has(c) ? col[c] : "#171d22"); }
    return s + `</svg>`;
  }
  function hdData() {
    const p = S.profile;
    if (!p.date || !p.place || p.timeUnknown || !p.time) return null;
    const k = p.date + p.time + p.place.zone; if (hdData.k === k) return hdData.v;
    try { hdData.v = window.JornadaHD.compute(Astro.localToUTC(p.date, p.time, p.place.zone)); hdData.k = k; return hdData.v; } catch (e) { return null; }
  }
  function design(el) {
    if (!isMember()) { el.innerHTML = `${top()}<span class="eyebrow">Human Design</span><h2>Your bodygraph</h2><p class="muted">Your Type, Strategy, Authority and Profile, calculated from your exact birth moment.</p>${locked("Human Design", "See your bodygraph, defined centers and channels, and how to make decisions in a way that fits your design.")}`; return wire(el); }
    const hd = hdData();
    if (!hd) {
      el.innerHTML = `${top()}<span class="eyebrow">Human Design</span><h2>Your bodygraph</h2><p>Human Design needs your exact birth date, time and place, because one activation can change in a matter of hours.</p><button class="btn" id="addb">${S.profile.date ? "Add your birth time" : "Add birth details"}</button>`;
      el.querySelector("#addb").onclick = () => go("birth", true); return;
    }
    const T = HDT.types[hd.type], [pl, dl] = hd.profile.split("/").map(Number);
    const act = b => `${hd.pers[b].gate}.${hd.pers[b].line}`, dact = b => `${hd.des[b].gate}.${hd.des[b].line}`;
    const allC = Object.keys(HD_POS);
    el.innerHTML = `${top()}<span class="eyebrow">Human Design</span><h2>${esc(hd.type)}</h2>
      <p class="muted">${esc(hd.profile)} Profile · ${esc(hd.authority)} Authority · ${esc(hd.definition)}</p>
      <div class="card wheelcard">${bodygraph(hd)}<div class="legend"><span><i style="background:#E8C77A"></i>defined center</span><span><i style="background:#2a3036"></i>open center</span><span><i style="background:#9FDCCF"></i>defined channel</span></div></div>
      <div class="card light"><span class="eyebrow" style="color:var(--blue)">Your type · ${esc(hd.type)}</span><p>${esc(T.text)}</p>
        <div class="kv lt"><span>Strategy</span><span>${esc(T.strategy)}</span></div><div class="kv lt"><span>Signature</span><span>${esc(T.sig)}</span></div><div class="kv lt"><span>Not-self theme</span><span>${esc(T.notself)}</span></div></div>
      <div class="card"><span class="eyebrow">Inner authority · ${esc(hd.authority)}</span><p style="margin:0">${esc(HDT.authority[hd.authority])}</p></div>
      <div class="card"><span class="eyebrow">Profile · ${esc(hd.profile)}</span><div class="kv2"><b>Conscious line ${pl}</b><span>${esc(HDT.lines[pl])}</span></div><div class="kv2"><b>Unconscious line ${dl}</b><span>${esc(HDT.lines[dl])}</span></div></div>
      <div class="card"><span class="eyebrow">Centers</span>${allC.map(c => { const on = hd.defined.includes(c), x = HDT.centers[c]; return `<div class="kv2"><b>${c === "SolarPlexus" ? "Solar Plexus" : c === "G" ? "G Center" : c} <i style="color:${on ? "#E8C77A" : "var(--g3)"}">${on ? "defined" : "open"}</i></b><span>${esc(x[0])}. ${esc(on ? x[1] : x[2])}</span></div>`; }).join("")}</div>
      <div class="card"><span class="eyebrow">Defined channels</span>${hd.channels.length ? hd.channels.map(([a, b]) => `<div class="kv"><span>Channel ${a}-${b}</span><span>${esc(hd.gateCenter[a].replace("SolarPlexus", "Solar Plexus"))} to ${esc(hd.gateCenter[b].replace("SolarPlexus", "Solar Plexus"))}</span></div>`).join("") : `<p class="muted" style="margin:0">No defined channels.</p>`}</div>
      <div class="card"><span class="eyebrow">Activations</span><table class="pt"><thead><tr><th></th><th>Planet</th><th>Personality</th><th>Design</th></tr></thead><tbody>${window.JornadaHD.BODIES.map(b => `<tr><td class="gl">${b === "Earth" ? "⊕" : g(b)}</td><td>${b === "Node" ? "North Node" : b === "SouthNode" ? "South Node" : b}</td><td>${act(b)}</td><td style="color:#E58B6B">${dact(b)}</td></tr>`).join("")}</tbody></table>
        <p class="fine" style="margin:10px 0 0">Design moment: ${hd.designDate.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}, when the Sun was 88° before its birth position.</p></div>
      <h3 class="sec">Go deeper</h3>
      <div class="card">
        <a class="deeper" href="../doors/human-design.html" target="_blank" rel="noopener"><b>The Human Design door</b><span>How Jornada works with Human Design</span></a>
        <a class="deeper" href="${esc(CFG.rachelBooking || "https://cal.com/jornada-rachel")}" target="_blank" rel="noopener"><b>A reading with a guide</b><span>Book time with Rachel</span></a>
      </div>
      <p class="fine">Human Design uses tropical positions and the mean lunar node. Results can differ slightly from other calculators at gate edges.</p>`;
    wire(el);
  }

  // ---------- Week ahead with summary and today's transits ----------
  function weekSummary() {
    const now = new Date(), out = { lines: [] };
    const d = chart() ? astroData() : null;
    const ay = x => (S.system === "vedic" ? Astro.ayanamsa(x) : 0);
    // sign changes and stations over 7 days
    const start = new Date(); start.setHours(12, 0, 0, 0);
    let prev = Astro.positions(start, ay(start), true);
    const ing = [], stat = [], phases = [];
    let prevPh = Astro.today(S.system, start).phase;
    for (let k = 1; k <= 7; k++) {
      const dt = new Date(start.getTime() + k * 864e5), cur = Astro.positions(dt, ay(dt), true);
      const day = dt.toLocaleDateString(undefined, { weekday: "long" });
      for (const b of ["Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"]) {
        if (cur[b].sign !== prev[b].sign) ing.push(`${b} enters ${cur[b].sign} on ${day}`);
        if (cur[b].retro !== prev[b].retro) stat.push(`${b} turns ${cur[b].retro ? "retrograde" : "direct"} around ${day}`);
      }
      const ph = Astro.today(S.system, dt).phase;
      if (ph !== prevPh && ["New Moon", "First Quarter", "Full Moon", "Last Quarter"].includes(ph)) phases.push(`${ph} in ${Astro.today(S.system, dt).moon.sign} on ${day}`);
      prevPh = ph; prev = cur;
    }
    const up = d ? d.up.filter(u => u.date - now < 7 * 864e5) : Astro.upcoming(now, 7, S.system, null);
    const coll = up.filter(u => u.kind === "collective").slice(0, 3), pers = up.filter(u => u.kind === "personal").slice(0, 3);
    const hard = up.filter(u => u.aspect.family === "hard").length, soft = up.filter(u => u.aspect.family === "soft").length;
    const mood = hard > soft + 1 ? "This is a week with some friction in it. Expect tension to surface and use it to clarify what matters." : soft > hard + 1 ? "This is a supportive week. Doors open more easily, so use the ease to move something forward." : "This week mixes ease and effort. Pace yourself and notice where things flow and where they push back.";
    out.text = mood;
    if (phases.length) out.lines.push(phases.join(". ") + ".");
    if (ing.length) out.lines.push(ing.join(". ") + ".");
    if (stat.length) out.lines.push(stat.join(". ") + ".");
    const fmt = u => `${u.date.toLocaleDateString(undefined, { weekday: "short" })}: ${u.a} ${u.aspect.key} ${u.kind === "personal" ? "your " : ""}${u.b}`;
    if (coll.length) out.lines.push(`For everyone: ${coll.map(fmt).join("; ")}. ${(pairOf(coll[0].a, coll[0].b) || ["", ""])[1]}`);
    if (pers.length) out.lines.push(`For you: ${pers.map(fmt).join("; ")}. ${(pairOf(pers[0].a, pers[0].b) || [""])[0]}`);
    out.today = d ? d.tr.list.slice(0, 3) : [];
    out.todayColl = d ? d.col.list.slice(0, 2) : (() => { try { return Astro.collective(now, S.system).list.slice(0, 2); } catch (e) { return []; } })();
    return out;
  }

  // ---------- Accounts, plans and billing ----------
  let SB = null, ME = null, USER = null, cloudTimer = null;
  const API = p => (CFG.apiBase || "").replace(/\/$/, "") + p;
  async function api(path, body) {
    const sess = SB ? (await SB.auth.getSession()).data.session : null;
    const r = await fetch(API(path), { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (sess ? sess.access_token : "") }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, j };
  }
  const isMember = () => !!(ME && ME.plan === "member");
  // Saves to the account. Changes also stay on this device with a time stamp, so if a save is cut off
  // (tab closed, phone locked, no signal) the newer copy here wins the next time the app opens and is sent up then.
  function pushCloud() {
    if (!SB || !USER) return Promise.resolve();
    clearTimeout(cloudTimer); cloudTimer = null;
    const data = S;
    return SB.from("user_state").upsert({ user_id: USER.id, data }).then(r => { if (r && r.error) throw r.error; syncShared(); }).catch(() => { cloudTimer = setTimeout(pushCloud, 15000); });
  }
  function cloudSave(now) {
    if (!SB || !USER) return;
    clearTimeout(cloudTimer);
    if (now) { pushCloud(); return; }
    cloudTimer = setTimeout(pushCloud, 1200);
  }
  const flushCloud = () => { if (cloudTimer) pushCloud(); };
  addEventListener("pagehide", flushCloud);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushCloud(); });
  addEventListener("online", flushCloud);
  // When the app comes back into view, pick up changes made on another device since this copy was loaded.
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState !== "visible" || !SB || !USER || cloudTimer) return;
    try {
      const r = (await SB.from("user_state").select("data").eq("user_id", USER.id).maybeSingle()).data;
      if (r && hasData(r.data) && (r.data.savedAt || 0) > (S.savedAt || 0)) {
        S = Object.assign(blank(), r.data); normalize();
        try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
        go(S.onboarded ? "today" : "welcome");
      }
    } catch (e) {}
  });
  // ---------- share cards ----------
  const CARD_W = 1080, CARD_H = 1920;
  function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
  function wrapLines(ctx, text, maxW) {
    const words = String(text).split(/\s+/), lines = []; let line = "";
    words.forEach(w => { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line); return lines;
  }
  function spaced(ctx, px) { try { ctx.letterSpacing = px + "px"; } catch (e) {} }
  async function drawCard(kind) {
    const c = document.createElement("canvas"); c.width = CARD_W; c.height = CARD_H; const x = c.getContext("2d");
    try { await Promise.all(['400 100px "Instrument Serif"', 'italic 400 100px "Instrument Serif"', '600 40px "Instrument Sans"', '400 40px "Roboto"', 'italic 300 40px "Roboto"'].map(f => document.fonts.load(f))); } catch (e) {}
    const g = x.createLinearGradient(0, 0, 0, CARD_H); g.addColorStop(0, "#131313"); g.addColorStop(.55, "#16222b"); g.addColorStop(1, "#1b3a50");
    x.fillStyle = g; x.fillRect(0, 0, CARD_W, CARD_H);
    const r = x.createRadialGradient(880, 260, 20, 880, 260, 760); r.addColorStop(0, "rgba(159,220,207,.22)"); r.addColorStop(1, "rgba(159,220,207,0)");
    x.fillStyle = r; x.fillRect(0, 0, CARD_W, CARD_H);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 140; i++) { x.fillStyle = `rgba(255,255,255,${.15 + rnd() * .5})`; x.beginPath(); x.arc(rnd() * CARD_W, rnd() * CARD_H * .7, rnd() * 2.2 + .4, 0, 7); x.fill(); }
    try { const logo = await loadImg("../assets/img/logo-white.svg"); const w = 360, h = w * (logo.height / logo.width || .2); x.drawImage(logo, (CARD_W - w) / 2, 150, w, h); } catch (e) {}
    x.textAlign = "center"; x.textBaseline = "alphabetic";
    const eyebrow = (t, y, col) => { x.font = '600 34px "Instrument Sans", sans-serif'; spaced(x, 9); x.fillStyle = col || "#9FDCCF"; x.fillText(t.toUpperCase(), CARD_W / 2 + 4, y); spaced(x, 0); };
    const serif = (t, y, size, col, italic) => { x.font = `${italic ? "italic " : ""}400 ${size}px "Instrument Serif", Georgia, serif`; x.fillStyle = col || "#fff"; x.fillText(t, CARD_W / 2, y); };
    const body = (t, y, size, col, maxW, lh, italic) => { x.font = `${italic ? "italic 300" : "400"} ${size}px "Roboto", sans-serif`; x.fillStyle = col || "rgba(255,255,255,.82)"; const ls = wrapLines(x, t, maxW || 820); ls.forEach((l, i) => x.fillText(l, CARD_W / 2, y + i * (lh || size * 1.45))); return y + ls.length * (lh || size * 1.45); };
    const rule = y => { x.strokeStyle = "rgba(159,220,207,.35)"; x.lineWidth = 2; x.beginPath(); x.moveTo(CARD_W / 2 - 60, y); x.lineTo(CARD_W / 2 + 60, y); x.stroke(); };
    const name = (S.profile.name || "").trim().split(/\s+/)[0];
    if (kind === "big3") {
      const ch = chart();
      eyebrow(name ? `${name}'s Big Three` : "My Big Three", 470);
      const rows = [["Sun", ch.sun, "Who I am"], ["Moon", ch.moon, "What I need"]].concat(ch.rising ? [["Rising", ch.rising, "How I meet the world"]] : []);
      let y = ch.rising ? 690 : 780;
      rows.forEach(([lab, p, sub]) => {
        eyebrow(`${lab} · ${sub}`, y, "rgba(255,255,255,.6)");
        serif(p.sign, y + 150, 150);
        body(C.signs[p.sign].key.replace(/, ([^,]*)$/, " and $1"), y + 220, 40, "#9FDCCF");
        y += 360;
      });
    } else if (kind === "ennea") {
      const ti = typeInfo(), wg = wingOf();
      eyebrow(name ? `${name}'s Enneagram` : "My Enneagram", 470);
      const cx = CARD_W / 2, cy = 720, rr = 170;
      const cg = x.createLinearGradient(cx - rr, cy - rr, cx + rr, cy + rr); cg.addColorStop(0, "#2D5A7A"); cg.addColorStop(1, "#9FDCCF");
      x.fillStyle = cg; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill();
      x.font = '400 230px "Instrument Serif", Georgia, serif'; x.fillStyle = "#131313"; x.textBaseline = "middle"; x.fillText(String(ti.t), cx, cy + 12); x.textBaseline = "alphabetic";
      serif(ti.T.name, 1030, 120);
      eyebrow([wg && !wg.balanced ? `${ti.t}w${wg.w}` : `Type ${ti.t}`, ti.inst ? E.instincts[ti.inst].name : ""].filter(Boolean).join(" · "), 1110);
      let y = 1220;
      if (ti.sub) { serif(ti.sub.title, y, 76, "#9FDCCF", true); y += 90; }
      rule(y); body(`“${ti.T.motive}”`, y + 90, 46, "rgba(255,255,255,.85)", 800, 66, true);
    } else {
      const now = new Date(), td = Astro.today(S.system, now), ti = typeInfo(), seed2 = dayOfYear(now);
      eyebrow(now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }), 470);
      serif(td.phase, 650, 120); serif(`in ${td.moon.sign}`, 780, 120, "#9FDCCF", true);
      rule(880);
      let y = body(C.moonThemes[td.moon.sign], 990, 50, "#fff", 820, 74);
      const tip = ti ? (ti.sub && seed2 % 3 === 0 ? ti.sub.daily : pick(ti.lib.tips, seed2)) : C.phases[td.phase];
      if (tip) { eyebrow(ti ? "Today's practice" : "The Moon asks", y + 110); body(tip, y + 200, 44, "rgba(255,255,255,.8)", 800, 66); }
    }
    x.font = '600 36px "Instrument Sans", sans-serif'; spaced(x, 4); x.fillStyle = "#9FDCCF"; x.fillText("jornadaway.com", CARD_W / 2, CARD_H - 130); spaced(x, 0);
    x.font = '400 30px "Roboto", sans-serif'; x.fillStyle = "rgba(255,255,255,.55)"; x.fillText("Astrology, the Enneagram and Human Design, every day", CARD_W / 2, CARD_H - 80);
    return c;
  }
  function share(el, kind) {
    const opts = [["big3", "Big Three", !!chart()], ["ennea", "Enneagram", !!typeInfo()], ["today", "Today", true]].filter(o => o[2]);
    kind = opts.some(o => o[0] === kind) ? kind : opts[0][0];
    el.innerHTML = `${top("profile")}<span class="eyebrow">Share cards</span><h2>Share your Jornada</h2>
      <div class="chips" style="margin:8px 0 16px">${opts.map(o => `<button class="chip ${o[0] === kind ? "on" : ""}" data-k="${o[0]}">${o[1]}</button>`).join("")}</div>
      <div class="cardprev"><p class="muted">Making your card...</p></div>
      <div class="stack" style="margin-top:16px"><button class="btn block" id="sh" disabled>Share</button><button class="btn ghost block" id="dl" disabled>Save image</button></div>
      <p class="fine">Sized for stories. Share it, post it or text it to a friend.</p>`;
    wire(el);
    el.querySelectorAll("[data-k]").forEach(b => b.onclick = () => go("share", b.dataset.k));
    drawCard(kind).then(c => {
      const prev = el.querySelector(".cardprev"); if (!prev) return;
      const url = c.toDataURL("image/png"); prev.innerHTML = `<img src="${url}" alt="Your Jornada card">`;
      c.toBlob(blob => {
        const file = new File([blob], `jornada-${kind}.png`, { type: "image/png" });
        const sh = el.querySelector("#sh"), dl = el.querySelector("#dl");
        const canFiles = navigator.canShare && navigator.canShare({ files: [file] });
        if (canFiles) { sh.disabled = false; sh.onclick = () => navigator.share({ files: [file], title: "Jornada", text: "jornadaway.com" }).catch(() => {}); }
        else sh.remove();
        dl.disabled = false; if (!canFiles) dl.className = "btn block";
        dl.onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); };
      }, "image/png");
    });
  }
  // ---------- friends: invites and connected accounts ----------
  let FRIENDS = [];
  function sharedRow() {
    const p = S.profile || {};
    return { user_id: USER.id, name: (p.name || "").trim().split(/\s+/)[0] || null, birth_date: p.date || null, birth_time: p.timeUnknown ? null : (p.time || null), place: p.place || null, ennea_type: S.ennea && S.ennea.type || null, ennea_inst: S.ennea && S.ennea.inst || null, updated_at: new Date().toISOString() };
  }
  let lastShared = "";
  function syncShared() {
    if (!SB || !USER || !S.shareProfile) return;
    const row = sharedRow(), k = JSON.stringify(Object.assign({}, row, { updated_at: 0 }));
    if (k === lastShared) return;
    lastShared = k;
    SB.from("shared_profiles").upsert(row).then(() => {}, () => { lastShared = ""; });
  }
  async function loadFriends() {
    if (!SB || !USER) return FRIENDS;
    try {
      const c = await SB.from("connections").select("friend_id").eq("user_id", USER.id);
      const ids = (c.data || []).map(x => x.friend_id);
      if (!ids.length) { FRIENDS = []; return FRIENDS; }
      const r = await SB.from("shared_profiles").select("*").in("user_id", ids);
      const byId = {}; (r.data || []).forEach(x => byId[x.user_id] = x);
      FRIENDS = ids.map(u => { const x = byId[u] || {}; return { id: "u:" + u, uid: u, linked: true, name: x.name || "Your friend", date: x.birth_date || "", time: x.birth_time || "", place: x.place || null, type: x.ennea_type || null, inst: x.ennea_inst || null }; });
    } catch (e) {}
    return FRIENDS;
  }
  const findPerson = id => S.people.find(x => x.id === id) || FRIENDS.find(x => x.id === id);
  function readInvite() {
    try { const t = new URLSearchParams(location.search).get("invite"); if (t && /^[a-z0-9]{16,64}$/i.test(t)) localStorage.setItem("jornada.pendingInvite", t); } catch (e) {}
  }
  readInvite();
  const pendingInvite = () => { try { return localStorage.getItem("jornada.pendingInvite"); } catch (e) { return null; } };
  async function acceptPendingInvite() {
    const t = pendingInvite(); if (!t || !SB || !USER) return null;
    try { localStorage.removeItem("jornada.pendingInvite"); } catch (e) {}
    const r = await SB.rpc("accept_invite", { p_token: t });
    if (r.error) return { error: /own invite/.test(r.error.message) ? "own" : /already used/.test(r.error.message) ? "used" : "invalid" };
    S.shareProfile = true; lastShared = ""; save(); syncShared();
    await loadFriends();
    return { friend: FRIENDS.find(x => x.uid === r.data) || null };
  }
  function invite(el) {
    el.innerHTML = `${top("profile")}<span class="eyebrow">Friends</span><h2>Invite a friend</h2>
      <p class="muted">Send this link to someone you'd like to compare charts with. When they open it and sign in, you'll be connected, and each of you will see the other in your friends list.</p>
      <div class="card"><span class="eyebrow">What you share</span><p style="margin:0">Your first name, birth date, birth time, birthplace and Enneagram type. Never your journal, check-ins or questions. Either of you can disconnect at any time.</p></div>
      <div id="iv" class="card glow"><p class="muted" style="margin:0">Creating your link...</p></div>
      <p class="fine">Each link works once and lasts 30 days.</p>`;
    wire(el);
    (async () => {
      const box = el.querySelector("#iv");
      const r = await SB.rpc("create_invite");
      if (r.error || !r.data) { box.innerHTML = `<p style="margin:0">We couldn't create a link right now. Please try again in a moment.</p>`; return; }
      S.shareProfile = true; lastShared = ""; save(); syncShared();
      const url = location.origin + location.pathname + "?invite=" + r.data;
      const msg = `${S.profile.name ? S.profile.name.split(" ")[0] + " invited you" : "I'd love you"} to compare our charts and Enneagram types on Jornada.`;
      box.innerHTML = `<span class="eyebrow">Your invite link</span><div class="linkbox">${esc(url)}</div>
        <div class="stack" style="margin-top:14px">${navigator.share ? `<button class="btn block" id="sh">Share link</button>` : ""}<button class="btn ${navigator.share ? "ghost " : ""}block" id="cp">Copy link</button></div><p class="msg" id="cm" role="status"></p>`;
      const cp = box.querySelector("#cp"), cm = box.querySelector("#cm");
      cp.onclick = async () => { try { await navigator.clipboard.writeText(url); cm.textContent = "Copied. Paste it into a text or email."; cm.className = "msg ok"; } catch (e) { cm.textContent = "Press and hold the link above to copy it."; } };
      const sh = box.querySelector("#sh"); if (sh) sh.onclick = () => navigator.share({ title: "Jornada", text: msg, url }).catch(() => {});
    })();
  }
  async function refreshMe() { try { const r = await api("/me"); if (r.ok) ME = r.j; } catch (e) {} return ME; }
  async function loadPremium() { if (!isMember() || AX.planets) return; try { const r = await api("/content/astro"); if (r.ok) Object.assign(AX, r.j); } catch (e) {} }
  const hasData = o => !!(o && (o.onboarded || (o.profile && o.profile.date) || (o.checkins && o.checkins.length) || (o.journal && o.journal.length)));
  function normalize() {
    if (!S.ennea || !S.ennea.answers || S.ennea.answers.length !== NQ) S.ennea = Object.assign({}, S.ennea, { answers: new Array(NQ).fill(null) });
    S.journal = S.journal || []; S.tarot = S.tarot || {}; S.people = S.people || []; S.asks = S.asks || []; S.checkins = S.checkins || [];
  }
  const locked = (title, text) => `<div class="card glow lock"><span class="eyebrow">Member</span><h3 style="margin:4px 0 6px">${esc(title)}</h3><p class="muted" style="margin:0 0 14px">${esc(text)}</p><button class="btn" data-go="plan">See membership</button></div>`;
  const usageLine = () => ME && ME.usage ? `${Math.max(0, ME.usage.limit - ME.usage.used)} of ${ME.usage.limit} questions left this month` : "";

  // ---------- Rewardful (partner program) ----------
  const partnersOn = () => !!(ME && ME.config && ME.config.features && ME.config.features.partners);
  const rwReady = (ms) => new Promise(res => {
    let done = false; const fin = () => { if (!done) { done = true; res(window.Rewardful || {}); } };
    try { window.rewardful && window.rewardful("ready", fin); } catch (e) {}
    setTimeout(fin, ms || 2500);                     // never block checkout if Rewardful doesn't load (ad blockers)
  });
  async function rwReferral() { const R = await rwReady(); return (R && R.referral) || ""; }
  // Tell the server about a partner link this visitor arrived through (saved once, for our own reporting).
  async function syncPartner() {
    if (!partnersOn() || !window.rewardful) return;
    const R = await rwReady(4000);
    if (!R || !R.referral) return;
    const tok = R.affiliate && R.affiliate.token;
    if (ME.partner && (!tok || ME.partner.code === tok)) return;
    const r = await api("/partner", { referral: R.referral, token: tok || "", clientVerified: !!R.affiliate });
    if (r.ok) await refreshMe();
  }
  // A typed partner code: attribute this visitor in Rewardful (its documented "source" call), then wait for the referral.
  async function applyPartnerSource(token) {
    if (!window.rewardful) return {};
    const before = (window.Rewardful && window.Rewardful.referral) || "";
    try { window.rewardful("source", token); } catch (e) {}
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 250));
      const R = window.Rewardful || {};
      if (R.referral && (R.referral !== before || (R.affiliate && R.affiliate.token && R.affiliate.token.toLowerCase() === token.toLowerCase()))) return R;
    }
    return window.Rewardful || {};
  }

  async function boot() {
    if (!window.supabase || !CFG.supabaseUrl) { view.innerHTML = `<div class="fade"><p style="padding:40px 0">Jornada couldn't load. Please check your connection and refresh.</p></div>`; return; }
    SB = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: "pkce" } });
    SB.auth.onAuthStateChange((ev, session) => {
      if (ev === "SIGNED_OUT") { USER = null; ME = null; S = blank(); go("auth"); }
      if (ev === "PASSWORD_RECOVERY") go("newpass");
    });
    view.innerHTML = `<div class="fade loading"><img class="logo" src="../assets/img/logo-white.svg" alt="Jornada"></div>`;
    const { data } = await SB.auth.getSession();
    if (!data.session) return go("auth");
    await enterAccount(data.session.user);
  }
  async function enterAccount(user) {
    USER = user;
    view.innerHTML = `<div class="fade loading"><img class="logo" src="../assets/img/logo-white.svg" alt="Jornada"><p class="muted">Opening your Jornada...</p></div>`;
    let legacy = null; try { legacy = JSON.parse(localStorage.getItem(LEGACY_KEY)); } catch (e) {}
    let row = null; try { row = (await SB.from("user_state").select("data").eq("user_id", user.id).maybeSingle()).data; } catch (e) {}
    let migrated = false;
    let mine = null; try { mine = JSON.parse(localStorage.getItem(LEGACY_KEY + "." + user.id)); } catch (e) {}
    const newerHere = hasData(mine) && mine.savedAt && (!row || !hasData(row.data) || mine.savedAt > (row.data.savedAt || 0));
    if (newerHere) { S = Object.assign(blank(), mine); SB.from("user_state").upsert({ user_id: user.id, data: S }).then(() => {}, () => {}); }
    else if (row && hasData(row.data)) S = Object.assign(blank(), row.data);
    else if (hasData(legacy)) {
      S = Object.assign(blank(), legacy);
      const up = await SB.from("user_state").upsert({ user_id: user.id, data: S, migrated_from_device: true });
      if (!up.error) { localStorage.removeItem(LEGACY_KEY); migrated = true; }
    } else {
      let cached = null; try { cached = JSON.parse(localStorage.getItem(LEGACY_KEY + "." + user.id)); } catch (e) {}
      S = hasData(cached) ? Object.assign(blank(), cached) : blank();
    }
    normalize();
    KEY = LEGACY_KEY + "." + user.id;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    await refreshMe(); await loadPremium();
    if (CFG.testServer && !document.getElementById("testbar")) document.body.insertAdjacentHTML("afterbegin", `<div id="testbar" style="position:fixed;top:0;left:0;right:0;z-index:999;background:#B4442C;color:#fff;font:600 12px/1.6 system-ui;text-align:center">TEST SERVER · Stripe test mode · <a href="?api=live" style="color:#fff">back to live</a></div>`);
    syncPartner().catch(() => {});
    const q = new URLSearchParams(location.search);
    if (q.get("billing") || location.hash === "#plan") return go("plan", q.get("billing") || "");
    if (migrated) S.migratedNote = true;
    loadFriends().then(() => {}, () => {});
    if (pendingInvite()) {
      const res = await acceptPendingInvite();
      if (location.search) history.replaceState(null, "", location.pathname);
      if (res) S.inviteNote = res.error ? { error: res.error } : { name: res.friend ? res.friend.name : "your friend", id: res.friend ? res.friend.id : null };
      if (S.onboarded) return go("profile");
    }
    const pend = takePending();
    if (pend) {
      if (location.search) history.replaceState(null, "", location.pathname);
      if (!S.ennea.scores && (!S.ennea.type || S.ennea.type === pend.type)) { applyPending(pend); if (S.onboarded) return go("scores"); }
      else if (S.onboarded) return go("enneaImport");
    }
    go(S.onboarded ? "today" : "welcome");
  }

  function auth(el, mode) {
    mode = mode || "signin";
    const redirect = location.origin + location.pathname;
    el.innerHTML = `<div class="authbox"><a class="logolink" href="../" target="_blank" rel="noopener" title="Visit jornadaway.com"><img class="logo" src="../assets/img/logo-white.svg" alt="Jornada"></a>
      <h1>${mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : "Welcome back"}</h1>
      <p class="muted">${mode === "signup" ? "Your Jornada lives in your account, so it's with you on every device." : mode === "reset" ? "We'll email you a link to set a new password." : "Sign in to continue your journey."}</p>
      ${CFG.googleSignIn && mode !== "reset" ? `<button class="btn ghost block" id="gg">Continue with Google</button><div class="or"><span>or</span></div>` : ""}
      <label class="f" for="ae">Email</label><input class="f" id="ae" type="email" autocomplete="email" inputmode="email">
      ${mode !== "reset" ? `<label class="f" for="ap">Password</label><input class="f" id="ap" type="password" autocomplete="${mode === "signup" ? "new-password" : "current-password"}" minlength="8">` : ""}
      <button class="btn block" id="go" style="margin-top:18px">${mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}</button>
      ${mode !== "reset" ? `<button class="link" id="ml">Email me a sign-in link instead</button>` : ""}
      <p class="msg" id="am" role="status"></p>
      <div class="authalt">${mode === "signin" ? `<button class="link" data-m="signup">New here? Create an account</button><button class="link" data-m="reset">Forgot password?</button>` : `<button class="link" data-m="signin">Already have an account? Sign in</button>`}</div>
      <p class="fine">${mode === "signup" ? `By creating an account you agree to our <a href="../terms.html" target="_blank" rel="noopener">Terms</a> and <a href="../privacy.html" target="_blank" rel="noopener">Privacy Policy</a>, and confirm you are 18 or older. ` : ""}Jornada is a tool for reflection and self-awareness, not therapy or medical advice.</p></div>`;
    const ae = el.querySelector("#ae"), ap = el.querySelector("#ap"), am = el.querySelector("#am"), btn = el.querySelector("#go");
    const pin = pendingInvite();
    if (pin && SB) SB.rpc("invite_info", { p_token: pin }).then(r => {
      if (!r.data) return;
      const h = el.querySelector("h1"); if (!h) return;
      h.insertAdjacentHTML("beforebegin", `<div class="card glow invitecard"><span class="eyebrow">You're invited</span><p style="margin:0">${esc(r.data)} invited you to compare charts and Enneagram types on Jornada. ${mode === "signin" ? "New here? Create a free account below." : "Create a free account to connect."}</p></div>`);
    }, () => {});
    const say = (t, ok) => { am.textContent = t; am.className = "msg" + (ok ? " ok" : ""); };
    el.querySelectorAll("[data-m]").forEach(b => b.onclick = () => go("auth", b.dataset.m));
    const busy = v => { btn.disabled = v; };
    btn.onclick = async () => {
      const email = ae.value.trim(); if (!/^\S+@\S+\.\S+$/.test(email)) return say("Please enter a valid email.");
      busy(true); say("");
      try {
        if (mode === "reset") { const { error } = await SB.auth.resetPasswordForEmail(email, { redirectTo: redirect }); if (error) throw error; say("Check your email for a link to set a new password.", true); }
        else if (mode === "signup") {
          if ((ap.value || "").length < 8) { busy(false); return say("Use at least 8 characters for your password."); }
          const { data, error } = await SB.auth.signUp({ email, password: ap.value, options: { emailRedirectTo: redirect } }); if (error) throw error;
          if (data.session) return enterAccount(data.user);
          say("Almost there. Check your email and tap the link to confirm your account.", true);
        } else {
          const { data, error } = await SB.auth.signInWithPassword({ email, password: ap.value }); if (error) throw error;
          return enterAccount(data.user);
        }
      } catch (e) { say(e.message || "Something went wrong. Please try again."); }
      busy(false);
    };
    const ml = el.querySelector("#ml"); if (ml) ml.onclick = async () => {
      const email = ae.value.trim(); if (!/^\S+@\S+\.\S+$/.test(email)) return say("Enter your email first.");
      const { error } = await SB.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect } });
      say(error ? error.message : "Check your email for a sign-in link.", !error);
    };
    const gg = el.querySelector("#gg"); if (gg) gg.onclick = () => SB.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirect } });
  }
  function newpass(el) {
    el.innerHTML = `<div class="authbox"><a class="logolink" href="../" target="_blank" rel="noopener" title="Visit jornadaway.com"><img class="logo" src="../assets/img/logo-white.svg" alt="Jornada"></a><h1>Set a new password</h1>
      <label class="f" for="np">New password</label><input class="f" id="np" type="password" autocomplete="new-password" minlength="8">
      <button class="btn block" id="go" style="margin-top:18px">Save password</button><p class="msg" id="am"></p></div>`;
    el.querySelector("#go").onclick = async () => {
      const v = el.querySelector("#np").value; const am = el.querySelector("#am");
      if (v.length < 8) { am.textContent = "Use at least 8 characters."; return; }
      const { data, error } = await SB.auth.updateUser({ password: v });
      if (error) { am.textContent = error.message; return; }
      enterAccount(data.user);
    };
  }

  function plan(el, billing) {
    if (location.search || location.hash) history.replaceState(null, "", location.pathname);
    const m = ME || {}, cfg = (m.config || {}), member = isMember();
    const fmt = d => d ? new Date(d).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : "";
    let banner = "";
    if (billing === "success" || billing === "beta" || billing === "trial") banner = `<div class="card glow" id="bn"><p style="margin:0">${member ? (billing === "beta" ? "Your beta membership is active. Welcome in." : billing === "trial" ? "Your free trial has started. Welcome in." : "Thank you. Your membership is active.") : "Thank you. Confirming your membership with Stripe..."}</p></div>`;
    if (billing === "cancel") banner = `<div class="card"><p style="margin:0">Checkout was canceled. Nothing was charged.</p></div>`;
    const pt0 = m.partner && m.partner.trialEligible ? m.partner : null, fo = !member && m.offers && m.offers.founding;
    if (billing === "partner" && pt0) banner = `<div class="card glow"><p style="margin:0">Partner code ${esc(pt0.code)} applied. Your first ${pt0.trialDays} days are free.</p></div>`;
    else if (billing === "partner" && m.partner) banner = `<div class="card"><p style="margin:0">Partner code ${esc(m.partner.code)} is saved on your account. The free month is for new Members, so it doesn't apply here, but you can still join below.</p></div>`;
    const cardNote = pt0 ? (pt0.requireCard ? `Your first ${pt0.trialDays} days are free. A card is needed to start, and you won't be charged until the free month ends. Cancel anytime before then and you pay nothing.` : `Your first ${pt0.trialDays} days are free, no card needed.`) : "Cancel anytime in one click.";
    const lbl = k => esc((pt0 ? `Free month, then ` : "") + ((cfg.prices && cfg.prices[k]) || (k === "monthly" ? "$9.99 a month" : "$89 a year")));
    const benefits = ["The full birth chart wheel, transits, tips and astrology questions", "Your Human Design bodygraph", "Friends and compatibility, with charts side by side", "The full library and resources", `Ask Jornada up to ${(cfg.plans && cfg.plans.member.askLimitPerMonth) || 100} questions a month, with memory of your check-ins`, "In-depth whole-chart readings"];
    const betaEnd = m.beta && m.cancelAt;
    el.innerHTML = `${top("profile")}<span class="eyebrow">Your plan</span><h2>${esc(m.planName || "Seeker")}</h2>
      ${banner}
      <div class="card"><div class="kv"><span>Plan</span><span>${member ? `Member${m.interval ? (m.interval === "year" ? ", yearly" : ", monthly") : ""}` : "Seeker (free)"}</span></div>
        ${member && m.status === "past_due" && m.graceUntil ? `<div class="kv"><span>Payment</span><span style="color:#E58B6B">Payment failed. Member access continues until ${fmt(m.graceUntil)}.</span></div>` : ""}
        ${member && m.price && !m.beta ? `<div class="kv"><span>Price</span><span>${esc(m.price)}</span></div>` : ""}
        ${member && m.cancelAt ? `<div class="kv"><span>${betaEnd ? "Free until" : "Ends"}</span><span>${fmt(m.cancelAt)}</span></div>` : member && m.periodEnd ? `<div class="kv"><span>Renews</span><span>${fmt(m.periodEnd)}</span></div>` : ""}
        <div class="kv"><span>Ask Jornada</span><span>${esc(usageLine())}</span></div></div>
      ${m.trial ? (m.trial.partner && m.hasCard ? `<div class="card light"><span class="eyebrow" style="color:var(--blue)">Free month</span><p style="margin:0">Your free month runs until ${fmt(m.trial.endsAt)}. After that your Member plan continues at ${esc(m.price || "")} on the card you added. To stop, cancel in Manage billing before then and you won't be charged.</p></div>` : `<div class="card light"><span class="eyebrow" style="color:var(--blue)">Free trial</span><p>Your free trial runs until ${fmt(m.trial.endsAt)}. No card is on file, so you won't be charged.</p><p class="muted" style="margin:0">To stay a Member after that at ${esc(m.price || (cfg.prices && cfg.prices.monthly) || "$9.99 a month")}, add a card in Manage billing before your trial ends. If you don't, you'll move to the free Seeker plan and keep everything you've saved.</p></div>`) : ""}
      ${betaEnd ? `<div class="card light"><span class="eyebrow" style="color:var(--blue)">Beta membership</span><p>Your free beta membership ends on ${fmt(m.cancelAt)}. You will not be charged. After that you move back to the free Seeker plan and keep everything you've saved.</p><p class="muted" style="margin:0 0 12px">Want to stay a Member? Add a card in Manage billing, then tap Keep Member.</p><button class="btn" id="kp">Keep Member after the beta</button><p class="msg" id="km"></p></div>` : ""}
      ${member ? `<button class="btn block" id="pt">Manage billing</button><p class="fine">Change plans, update your card, see invoices or cancel in one click.</p>`
        : `<div class="card"><span class="eyebrow">Become a Member</span><ul class="benefits">${benefits.map(b => `<li>${esc(b)}</li>`).join("")}</ul>
            ${pt0 ? `<p class="muted" style="margin:0 0 10px">Partner code ${esc(pt0.code)}: your first ${pt0.trialDays} days are free.</p>` : ""}
            <div class="stack"><button class="btn block" data-co="monthly">${lbl("monthly")}</button><button class="btn ghost block" data-co="annual">${lbl("annual")}</button></div><p class="fine" style="margin-bottom:0">${esc(cardNote)} Renews automatically until you cancel. <a href="../terms.html" target="_blank" rel="noopener">Terms</a> · <a href="../refunds.html" target="_blank" rel="noopener">Refunds</a></p></div>
          ${fo ? `<div class="card light"><span class="eyebrow" style="color:var(--blue)">Thank you for being here early</span><p>Because you joined Jornada before ${esc(new Date(((m.config && m.config.changeDate) || "2027-01-01") + "T12:00").toLocaleDateString(undefined, { month: "long", year: "numeric" }))}, you can become a Member at the founding price of ${esc(fo.label)}${pt0 ? ", after your free month" : ""}, if you join by ${esc(new Date(fo.until + "T12:00").toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }))}. You keep that price for as long as you stay a Member.</p><button class="btn block" data-co="annual" data-founding="1">Join at ${esc(fo.label)}</button></div>` : ""}
          <div class="card"><span class="eyebrow">${partnersOn() ? "Have a code?" : "Have a beta code?"}</span><div class="row" style="gap:8px;margin-top:8px"><input class="f" id="bc" placeholder="Enter code" autocapitalize="characters" style="margin:0;flex:1"><button class="btn" id="rd">${partnersOn() ? "Apply" : "Redeem"}</button></div><p class="msg" id="bm"></p><p class="fine" style="margin-bottom:0">${partnersOn() ? "Beta and gift codes never charge you and need no card. A partner code gives you your first month free." : "No card needed. A beta code never charges you; you only continue as a paying Member if you choose to add a card."}</p></div>`}
      <div class="card"><span class="eyebrow">Account</span><div class="kv"><span>Email</span><span>${esc(m.email || (USER && USER.email) || "")}</span></div><button class="link" id="so">Sign out</button></div>
      ${m.isAdmin ? `<button class="link" data-go="admin">Admin: beta codes and costs</button>` : ""}`;
    wire(el);
    const goUrl = async (path, body, msgEl) => { const r = await api(path, body || {}); if (r.ok && r.j.url) location.href = r.j.url; else if (msgEl) msgEl.textContent = r.j.error || "Something went wrong."; return r; };
    el.querySelectorAll("[data-co]").forEach(b => b.onclick = async () => {
      b.disabled = true; b.textContent = "Opening checkout...";
      const referral = partnersOn() ? await rwReferral() : "";
      const r = await goUrl("/checkout", { interval: b.dataset.co, founding: !!b.dataset.founding, ...(referral ? { referral } : {}) });
      if (!r.ok) { b.disabled = false; b.textContent = r.j.error || "Something went wrong. Try again."; }
    });
    const rd = el.querySelector("#rd"); if (rd) rd.onclick = async () => {
      const c = el.querySelector("#bc").value.trim(), bm = el.querySelector("#bm"); if (!c) return;
      rd.disabled = true; bm.textContent = "";
      let r = await api("/redeem", { code: c });
      if (!r.ok && r.j.partnerCheck && partnersOn()) {                 // the server couldn't check the code: ask Rewardful in the browser
        const R = await applyPartnerSource(c);
        r = await api("/redeem", { code: c, clientVerified: !!(R && R.affiliate) });
      }
      if (r.ok && r.j.url) { location.href = r.j.url; return; }
      if (r.ok && r.j.partner) {
        const R = (!ME.partner || ME.partner.code === r.j.partner) ? await applyPartnerSource(r.j.partner) : window.Rewardful || {};
        if (R && R.referral) await api("/partner", { referral: R.referral, token: r.j.partner });
        await refreshMe(); return go("plan", "partner");
      }
      bm.textContent = r.j.error || "Something went wrong."; rd.disabled = false;
    };
    const pt = el.querySelector("#pt"); if (pt) pt.onclick = () => { pt.disabled = true; pt.textContent = "Opening..."; goUrl("/portal", {}); };
    const kp = el.querySelector("#kp"); if (kp) kp.onclick = async () => { kp.disabled = true; const r = await api("/keep", {}); if (r.ok) { await refreshMe(); go("plan"); } else { el.querySelector("#km").textContent = r.j.text || r.j.error || "Something went wrong."; kp.disabled = false; } };
    el.querySelector("#so").onclick = () => SB.auth.signOut();
    if ((billing === "success" || billing === "beta" || billing === "trial") && !member) {
      let n = 0; const poll = async () => { await refreshMe(); if (isMember()) { await loadPremium(); return go("plan", billing); } if (++n < 15) setTimeout(poll, 2000); else { const bn = el.querySelector("#bn"); if (bn) bn.innerHTML = `<p style="margin:0">Your payment went through. Your plan will update in a minute or two. Pull to refresh or reopen the app.</p>`; } };
      setTimeout(poll, 1500);
    }
  }

  function admin(el) {
    if (!ME || !ME.isAdmin) return go("profile");
    el.innerHTML = `${top("plan")}<span class="eyebrow">Admin</span><h2>Beta codes and costs</h2><p class="muted" id="ad">Loading...</p>`;
    wire(el);
    api("/admin/overview").then(r => {
      if (!r.ok) { el.querySelector("#ad").textContent = r.j.error || "Couldn't load."; return; }
      const o = r.j, d = x => x ? new Date(x).toLocaleDateString() : "";
      const def = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10);
      el.innerHTML = `${top("plan")}<span class="eyebrow">Admin · Stripe ${esc(o.mode)} mode</span><h2>Beta codes and costs</h2>
        <div class="card"><span class="eyebrow">New beta code</span>
          <label class="f">Code</label><input class="f" id="cc" placeholder="e.g. FRIENDS-OF-JORNADA" autocapitalize="characters">
          <label class="f">Type</label><select class="f" id="ck"><option value="months">Free months (no card, ends on its own)</option><option value="trial">Free trial in days (no card, continues monthly if they add a card)</option></select>
          <div class="grid2"><div><label class="f" id="cml">Free months</label><input class="f" id="cm" type="number" min="1" max="365" value="3"></div><div><label class="f">Max people</label><input class="f" id="cx" type="number" min="1" value="25"></div></div>
          <label class="f">Expires on</label><input class="f" id="ce" type="date" value="${def}">
          <button class="btn block" id="cg" style="margin-top:14px">Create code</button><p class="msg" id="cmg"></p></div>
        <div class="card"><span class="eyebrow">Codes</span>${o.codes.length ? o.codes.map(c => `<div class="kv2"><b>${esc(c.code)} ${c.active ? "" : '<span class="tag">inactive</span>'}</b><span>${c.kind === "trial" ? `${c.days}-day free trial` : `${c.percentOff}% off for ${c.months} months`} · ${c.timesRedeemed} of ${c.maxRedemptions || "unlimited"} used · expires ${d(c.expiresAt)}${c.active ? ` · <button class="link" data-off="${esc(c.id)}" style="padding:0">Turn off</button>` : ""}</span></div>`).join("") : `<p class="muted">No codes yet.</p>`}</div>
        <div class="card"><span class="eyebrow">Who redeemed</span>${o.redemptions.length ? `<table class="pt"><thead><tr><th>Email</th><th>Code</th><th>Date</th><th>Free until</th></tr></thead><tbody>${o.redemptions.map(x => `<tr><td>${esc(x.email || "")}</td><td>${esc(x.code)}${x.kind === "trial" ? " (trial)" : x.kind === "partner_trial" ? " (partner trial)" : x.kind === "partner_comp" ? " (partner comp)" : ""}</td><td>${d(x.redeemed_at)}</td><td>${d(x.free_until)}${x.converted_to_paid ? " · paid" : ""}</td></tr>`).join("")}</tbody></table>` : `<p class="muted">No redemptions yet.</p>`}</div>
        ${o.comps ? `<div class="card"><span class="eyebrow">Partner comp codes · ${o.comps.filter(c => c.redeemed).length} of ${o.comps.length} redeemed</span>
          <p class="muted" style="margin:4px 0 10px">12 months of Member free, single use, no card, ends on its own. Unused codes expire June 30, 2027.</p>
          ${o.comps.length < o.compsExpected ? `<button class="btn ghost" id="cpg">Create partner comp codes (${o.compsExpected - o.comps.length} to create)</button><p class="msg" id="cpm"></p>` : ""}
          ${o.comps.length ? `<table class="pt"><thead><tr><th>Code</th><th>Status</th><th>Redeemed by</th><th>Free until</th></tr></thead><tbody>${o.comps.map(c => `<tr><td>${esc(c.code)}</td><td>${c.redeemed ? "Redeemed " + d(c.redeemedAt) : c.active ? "Unused" : "Off"}</td><td>${esc(c.email || "")}</td><td>${d(c.freeUntil)}</td></tr>`).join("")}</tbody></table>` : ""}</div>` : ""}
        ${o.partners ? `<div class="card"><span class="eyebrow">People who came through a partner</span>${o.partners.length ? `<table class="pt"><thead><tr><th>Email</th><th>Partner</th><th>Plan</th><th>Joined</th></tr></thead><tbody>${o.partners.map(x => `<tr><td>${esc(x.email || "")}</td><td>${esc(x.partner_code)}</td><td>${esc(x.plan_status || x.plan)}${x.has_paid ? " · paid" : ""}</td><td>${d(x.created_at)}</td></tr>`).join("")}</tbody></table><p class="fine" style="margin-bottom:0">Commissions are tracked and paid in Rewardful.</p>` : `<p class="muted">None yet.</p>`}</div>` : ""}
        ${o.testServer ? `<div class="card"><span class="eyebrow">Test tools</span><p class="muted">End a test account's free trial now, so its first test payment happens.</p><input class="f" id="tet" placeholder="gen+name@jornadaway.com"><button class="btn ghost" id="teb">End trial now</button><p class="msg" id="tem"></p></div>` : ""}
        <div class="card"><span class="eyebrow">Ask Jornada cost by person and month</span>${o.costs.length ? `<table class="pt"><thead><tr><th>Email</th><th>Month</th><th>Qs</th><th>Cost</th></tr></thead><tbody>${o.costs.map(x => `<tr><td>${esc(x.email || "")}</td><td>${esc(x.month)}</td><td>${x.questions}</td><td>$${Number(x.cost_usd || 0).toFixed(3)}</td></tr>`).join("")}</tbody></table>` : `<p class="muted">No questions yet.</p>`}</div>
        <div class="card"><span class="eyebrow">Members</span>${o.members.length ? o.members.map(x => `<div class="kv"><span>${esc(x.email || "")}</span><span>${esc(x.plan_status || "")}${x.beta_code ? " · beta " + esc(x.beta_code) : x.plan_interval ? " · " + esc(x.plan_interval) : ""}${x.plan_amount != null && !x.beta_code ? " · $" + (x.plan_amount / 100).toFixed(2) : ""}${x.partner_code ? " · via " + esc(x.partner_code) : ""}</span></div>`).join("") : `<p class="muted">No members yet.</p>`}</div>
        <div class="card"><span class="eyebrow">Setup</span><p class="muted">Run after changing prices in the config, or when switching Stripe to live mode.</p><button class="btn ghost" id="sy">Sync Stripe</button> <button class="btn ghost" id="md">Check AI models</button><pre class="out" id="so2"></pre></div>`;
      wire(el);
      el.querySelector("#ck").onchange = e => { const t = e.target.value === "trial"; el.querySelector("#cml").textContent = t ? "Free days" : "Free months"; el.querySelector("#cm").value = t ? 45 : 3; };
      el.querySelector("#cg").onclick = async () => {
        const b = el.querySelector("#cg"), mg = el.querySelector("#cmg"); b.disabled = true; mg.textContent = "";
        const kind = el.querySelector("#ck").value;
        const r2 = await api("/admin/codes", { kind, code: el.querySelector("#cc").value, months: el.querySelector("#cm").value, days: el.querySelector("#cm").value, maxRedemptions: el.querySelector("#cx").value, expiresAt: el.querySelector("#ce").value });
        if (r2.ok) go("admin"); else { mg.textContent = r2.j.error || "Couldn't create the code."; b.disabled = false; }
      };
      el.querySelectorAll("[data-off]").forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap to confirm"; return; } await api("/admin/codes/deactivate", { id: b.dataset.off }); go("admin"); });
      const cpg = el.querySelector("#cpg"); if (cpg) cpg.onclick = async () => { cpg.disabled = true; cpg.textContent = "Creating codes..."; let r4 = await api("/admin/comps", {}); while (r4.ok && r4.j.remaining > 0) { cpg.textContent = `Creating codes... ${r4.j.remaining} left`; r4 = await api("/admin/comps", {}); } if (r4.ok) go("admin"); else { el.querySelector("#cpm").textContent = r4.j.error || "Couldn't create them."; cpg.disabled = false; } };
      const teb = el.querySelector("#teb"); if (teb) teb.onclick = async () => { teb.disabled = true; const r4 = await api("/admin/test/end-trial", { email: el.querySelector("#tet").value.trim() }); el.querySelector("#tem").textContent = r4.ok ? "Trial ended. Status: " + r4.j.status : (r4.j.error || "Couldn't end it."); teb.disabled = false; };
      const out = el.querySelector("#so2");
      el.querySelector("#sy").onclick = async () => { out.textContent = "Syncing..."; const r3 = await api("/admin/setup", {}); out.textContent = JSON.stringify(r3.j, null, 2); };
      el.querySelector("#md").onclick = async () => { out.textContent = "Checking..."; const r3 = await api("/admin/models"); out.textContent = JSON.stringify(r3.j.configured || r3.j, null, 2); };
    });
  }

  function friendRows() {
    const all = FRIENDS.concat(S.people);
    return all.length ? all.map(x => `<div class="kv"><span>${esc(x.name)}${x.linked ? ` <span class="pill sm">Connected</span>` : ""}</span><button class="link" data-m="${x.id}" style="padding:0">View</button></div>`).join("") : `<p class="muted" style="margin:6px 0 0">Compare your chart and type with a partner, friend or family member.</p>`;
  }
  function profile(el) {
    const p = S.profile, ti = typeInfo();
    const n = S.inviteNote; delete S.inviteNote;
    const sv = SAVED_NOTE; SAVED_NOTE = "";
    const note = !n ? "" : n.error ? `<div class="card"><p style="margin:0">${n.error === "own" ? "That's your own invite link. Send it to a friend so they can connect with you." : n.error === "used" ? "That invite link has already been used. Ask your friend to send a new one." : "That invite link has expired or isn't valid. Ask your friend to send a new one."}</p></div>` : `<div class="card glow"><span class="eyebrow">Connected</span><p style="margin:0">You and ${esc(n.name)} are now connected. Tap their name below to compare your charts and types.</p></div>`;
    el.innerHTML = `${top()}<span class="eyebrow">Profile</span><h2>${esc(p.name || "You")}</h2>
      ${note}${sv ? `<div class="card glow"><p style="margin:0">${esc(sv)}</p></div>` : ""}
      <div class="card ${isMember() ? "" : "glow"}"><div class="row"><span class="eyebrow" style="margin:0">Your plan</span><button class="link" data-go="plan" style="padding:0">${isMember() ? "Manage" : "Upgrade"}</button></div>
        <h3 style="margin:6px 0 2px">${isMember() ? "Member" : "Seeker (free)"}</h3><p class="muted" style="margin:0">${esc(usageLine())}</p></div>
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">Your details</span><button class="link" id="eb">Edit</button></div>
        <div class="kv"><span>Name</span><span>${esc(p.name || "Not set")}</span></div>
        <div class="kv"><span>Date</span><span>${p.date ? new Date(p.date + "T12:00").toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : "Not set"}</span></div>
        <div class="kv"><span>Time</span><span>${p.timeUnknown ? "Unknown" : esc(p.time || "Not set")}</span></div>
        <div class="kv"><span>Place</span><span>${p.place ? esc(p.place.name) : "Not set"}</span></div></div>
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">Enneagram</span><button class="link" id="ee">${ti ? "Edit" : "Add"}</button></div>
        ${ti ? `<div class="kv"><span>Type</span><span>${ti.t} · ${esc(ti.T.name)}</span></div><div class="kv"><span>Instinct</span><span>${ti.inst ? esc(E.instincts[ti.inst].name) : "Not set"}</span></div><button class="link" data-go="result">View my result</button>` : `<p class="muted">Not set yet.</p>`}</div>
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">My chart</span><button class="link" data-go="astro">Open</button></div><p class="muted" style="margin:6px 0 0">Your full birth chart wheel, transits, tips and astrology questions.</p></div>
      <div class="card" id="fr"><div class="row"><span class="eyebrow" style="margin:0">Friends</span><button class="link" data-go="person">Add by hand</button></div>
        ${friendRows()}
        <button class="btn block" data-go="invite" style="margin-top:14px">Invite a friend</button>
        <p class="muted" style="margin:10px 0 0;font-size:.85rem">Invite someone to connect your accounts, or add a person by hand with their birth details.</p></div>
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">Share cards</span><button class="link" data-go="share">Open</button></div><p class="muted" style="margin:6px 0 0">Beautiful cards of your Big Three, your Enneagram type and today's sky, ready for stories and texts.</p></div>
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">Resources</span><button class="link" data-go="resources">Open</button></div><p class="muted" style="margin:6px 0 0">Books and teachers for going deeper into archetypal astrology, Vedic astrology and the Enneagram.</p></div>
      <div class="card"><span class="eyebrow">Astrology system</span><div class="toggle" style="margin-top:6px"><button data-s="tropical" class="${S.system === "tropical" ? "on" : ""}">Western</button><button data-s="vedic" class="${S.system === "vedic" ? "on" : ""}">Vedic</button></div></div>
      <div class="card"><span class="eyebrow">Your data</span><p class="muted">Saved to your account, so it is with you on every device where you sign in.</p>
        <button class="link" id="ex">Download my data</button><br><button class="link danger" id="rm">Erase my Jornada data and start over</button><br><button class="link" data-go="plan">Account and sign out</button></div>
      <p class="fine">Jornada Way · jornadaway.com<br>A tool for reflection and self-awareness, not medical or psychological advice.<br><a href="../terms.html" target="_blank" rel="noopener">Terms</a> · <a href="../privacy.html" target="_blank" rel="noopener">Privacy</a> · <a href="../refunds.html" target="_blank" rel="noopener">Refunds</a> · <a href="mailto:hello@jornadaway.com">hello@jornadaway.com</a></p>`;
    wire(el);
    el.querySelector("#eb").onclick = () => go("birth", true);
    const wireM = () => el.querySelectorAll("[data-m]").forEach(b => b.onclick = () => go("match", /^u:/.test(b.dataset.m) ? b.dataset.m : +b.dataset.m));
    wireM();
    loadFriends().then(() => { const fr = el.querySelector("#fr"); if (!fr) return; const html = friendRows(); fr.querySelectorAll(".row ~ .kv, .row + p.muted").forEach(x => x.remove()); fr.querySelector(".row").insertAdjacentHTML("afterend", html); wireM(); });
    el.querySelector("#ee").onclick = () => go("enneaChoice", true);
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { S.system = b.dataset.s; save(); go("profile"); });
    el.querySelector("#ex").onclick = () => {
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: "application/json" }));
      a.download = "jornada-data.json"; a.click();
    };
    el.querySelector("#rm").onclick = () => {
      const b = el.querySelector("#rm");
      if (b.dataset.sure) { S = blank(); save(); go("welcome"); }
      else { b.dataset.sure = 1; b.textContent = "Tap again to permanently delete"; }
    };
  }

  boot();
})();
