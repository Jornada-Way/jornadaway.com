/* Jornada web app (prototype). All data stays in this browser (localStorage). */
(function () {
  const E = window.JORNADA_ENNEAGRAM, C = window.JORNADA_CONTENT, Astro = window.JornadaAstro;
  const KEY = "jornada.app.v1";
  const view = document.getElementById("view"), tabs = document.getElementById("tabs");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const PART = 12, NQ = E.questions.length, PARTS = Math.ceil(NQ / PART);
  const INST = ["SP", "SO", "SX"];
  const HOUSES = ["Self and presence", "Resources and worth", "Mind and voice", "Home and roots", "Creativity and joy", "Work and wellbeing", "Partnership", "Intimacy and change", "Meaning and travel", "Calling and career", "Community and hopes", "Rest and the unseen"];

  // ---------- state ----------
  function blank() { return { profile: {}, ennea: { answers: new Array(NQ).fill(null) }, system: "tropical", checkins: [], journal: [], tarot: {}, people: [], asks: [], onboarded: false }; }
  let S;
  try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { S = blank(); }
  if (!S.ennea.answers || S.ennea.answers.length !== NQ) S.ennea.answers = new Array(NQ).fill(null);
  S.journal = S.journal || []; S.tarot = S.tarot || {}; S.people = S.people || []; S.asks = S.asks || [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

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

  // ---------- routing ----------
  function go(name, arg) {
    const screens = { welcome, name: stepName, birth: stepBirth, interests: stepInterests, enneaChoice, known, test, result, today, checkin, reward, chartView, profile, tarot, journal, compose, person, match, ask, answer };
    view.scrollTop = 0; window.scrollTo(0, 0);
    const main = ["today", "checkin", "chartView", "profile", "reward", "tarot", "journal", "compose", "person", "match", "ask", "answer"].includes(name);
    tabs.hidden = !main;
    tabs.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.tab === ({ chartView: "profile", person: "profile", match: "profile", reward: "today", checkin: "today", answer: "ask", compose: "journal" }[name] || name)));
    view.innerHTML = "";
    const el = document.createElement("div"); el.className = "fade"; view.appendChild(el);
    screens[name](el, arg);
  }
  tabs.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    go(b.dataset.tab);
  });
  const top = (back) => `<div class="top">${back ? `<button class="link" data-back="${back}">Back</button>` : `<img class="logo" src="../assets/img/logo-white.svg" alt="Jornada">`}<span></span></div>`;
  function wire(el) { el.querySelectorAll("[data-back]").forEach(b => b.onclick = () => go(b.dataset.back)); el.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go)); }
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
  function stepBirth(el, fromProfile) {
    const p = S.profile;
    el.innerHTML = `${top(fromProfile ? "profile" : "name")}${fromProfile ? "" : progress(2, 4)}<h2>When and where were you born?</h2>
      <p class="muted">This maps your Sun, Moon and Rising. Birth time makes your Rising sign accurate.</p>
      <label class="f">Astrology system</label>${sysToggle()}
      <p class="muted" id="sysnote" style="margin-top:8px">${S.system === "vedic" ? "Vedic (sidereal) astrology follows the stars' actual positions. Signs shift about 24 degrees from Western." : "Western (tropical) astrology is the system most apps use, tied to the seasons."} You can switch anytime.</p>
      <label class="f" for="bd">Birth date</label><input class="f" type="date" id="bd" value="${esc(p.date || "")}">
      <label class="f" for="bt">Birth time</label><input class="f" type="time" id="bt" value="${esc(p.time || "")}">
      <label class="check"><input type="checkbox" id="tu" ${p.timeUnknown ? "checked" : ""}> I don't know my birth time</label>
      <label class="f" for="bp">Birthplace</label><input class="f" id="bp" placeholder="City, e.g. Santa Fe" autocomplete="off" value="">
      <div class="results" id="rs" hidden></div>
      <div class="picked" id="pk">${p.place ? "Selected: " + esc(p.place.name) : ""}</div>
      <div style="margin-top:26px"><button class="btn block" id="nx">Continue</button></div>`;
    wire(el);
    const bd = el.querySelector("#bd"), bt = el.querySelector("#bt"), tu = el.querySelector("#tu"), pk = el.querySelector("#pk"), nx = el.querySelector("#nx");
    let place = p.place || null;
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => {
      S.system = b.dataset.s; save();
      el.querySelectorAll("[data-s]").forEach(x => x.classList.toggle("on", x === b));
      el.querySelector("#sysnote").textContent = (S.system === "vedic" ? "Vedic (sidereal) astrology follows the stars' actual positions. Signs shift about 24 degrees from Western." : "Western (tropical) astrology is the system most apps use, tied to the seasons.") + " You can switch anytime.";
    });
    const chk = () => { bt.disabled = tu.checked; nx.disabled = !(bd.value && place && (tu.checked || bt.value)); };
    [bd, bt, tu].forEach(x => x.oninput = chk); tu.onchange = chk; chk();
    placeSearch(el, pl => { place = pl; pk.textContent = "Selected: " + pl.name; chk(); });
    nx.onclick = () => {
      Object.assign(S.profile, { date: bd.value, time: tu.checked ? "" : bt.value, timeUnknown: tu.checked, place }); save();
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
    const answered = S.ennea.answers.filter(a => a != null).length;
    el.innerHTML = `${top(fromProfile ? "profile" : "interests")}${fromProfile ? "" : progress(4, 4)}<h2>Your Enneagram type</h2>
      <p class="muted">The Enneagram maps nine core motivations. Knowing yours is the heart of your daily guidance.</p>
      <div class="options" style="margin-top:16px">
        <button class="opt" id="o1"><strong>${answered ? "Continue the test" : "Take the Jornada test"}</strong><span>${PARTS} short parts of ${PART} questions, about 3 minutes each. Pause anytime.${answered ? ` ${answered} of ${NQ} answered.` : ""}</span></button>
        <button class="opt" id="o2"><strong>I already know my type</strong><span>Choose your type and instinct.</span></button>
        ${fromProfile ? "" : `<button class="opt" id="o3"><strong>Maybe later</strong><span>Start with astrology and come back to this.</span></button>`}
      </div>`;
    wire(el);
    el.querySelector("#o1").onclick = () => go("test");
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
      el.querySelector("#nx").onclick = () => { Object.assign(S.ennea, { type: t, inst, source: "known" }); S.onboarded = true; save(); go("result"); };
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
      Object.assign(S.ennea, { type: r.types[0].k, inst: r.inst[0].k, source: "test", scores: { types: r.types, inst: r.inst } });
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
      <div class="stack" style="margin-top:18px"><button class="btn block" data-go="today">Go to Today</button>${full ? `<a class="btn ghost block" href="${full}" target="_blank" rel="noopener">Read your full result</a>` : ""}</div>`;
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
    el.innerHTML = `<div class="top"><img class="logo" src="../assets/img/logo-white.svg" alt="Jornada"><span class="pill">${S.system === "vedic" ? "Vedic" : "Western"}</span></div>
      <div class="hello"><div class="date">${now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</div><h1>${greet}${p.name ? ", " + esc(p.name) : ""}</h1></div>
      <div class="card glow" style="margin-top:18px"><div class="moonrow">${moonSVG(td.phaseAngle)}<div><span class="eyebrow">${esc(td.phase)} in ${esc(td.moon.sign)}</span><p style="margin:0">${esc(C.moonThemes[td.moon.sign])}</p></div></div>
        <p class="muted" style="margin:12px 0 0">${esc(C.phases[td.phase])}</p></div>
      ${combined ? `<div class="card light"><span class="eyebrow" style="color:var(--blue)">Your reflection today</span><p>${esc(combined)}</p>${tip ? `<p style="margin:0"><b>Try this:</b> ${esc(tip)}</p>` : ""}</div>`
        : tip ? `<div class="card light"><span class="eyebrow" style="color:var(--blue)">Today's practice</span><p style="margin:0">${esc(tip)}</p></div>` : ""}
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">How are you feeling?</span>${todayC ? `<button class="link" data-go="checkin" style="padding:0">${C.moods[todayC.mood - 1].label} · edit</button>` : `<button class="link" data-go="checkin" style="padding:0">History</button>`}</div>
        ${todayC ? `<p style="margin:10px 0 0">${esc(C.moods[todayC.mood - 1].note)}</p>` : `<div class="moods">${C.moods.map(m => `<button class="mood" data-m="${m.id}"><i></i>${m.label}</button>`).join("")}</div>`}
        ${week()}<p class="muted" style="margin:8px 0 0">Your last 7 days</p></div>
      <div class="card glow"><div class="row"><span class="eyebrow" style="margin:0">Ask Jornada</span><button class="link" data-go="ask" style="padding:0">Ask</button></div><p class="muted" style="margin:6px 0 0">Ask a question and get guidance from your type and chart.</p></div>
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">Today's card</span><button class="link" data-go="tarot">${S.tarot[dayKey()] != null ? "Open" : "Draw"}</button></div>${S.tarot[dayKey()] != null ? `<h3 style="margin-top:6px">${esc(C.tarot[S.tarot[dayKey()]].name)}</h3><p class="muted" style="margin:4px 0 0">${esc(C.tarot[S.tarot[dayKey()]].key)}</p>` : `<p class="muted" style="margin:6px 0 0">Pull a card for reflection.</p>`}</div>
      ${weekAhead()}
      ${ti ? `<div class="card"><span class="eyebrow">Enneagram snapshot</span><div class="ring"><div class="typebadge">${ti.t}</div><div><h3>${esc(ti.T.name)}</h3><div class="muted">${ti.sub ? esc(ti.sub.title) + " · " : ""}Focus: ${esc(ti.lib.focus)}</div></div></div></div>`
        : `<div class="card"><span class="eyebrow">Enneagram</span><p>Discover your type to unlock personalized daily guidance.</p><button class="btn" data-go="enneaChoice">${S.ennea.answers.some(a => a != null) ? "Continue the test" : "Find your type"}</button></div>`}
      ${ch ? `<div class="card"><div class="row"><span class="eyebrow" style="margin:0">Astrology snapshot</span><button class="link" data-go="chartView">Full chart</button></div>
        <div class="big3"><div><small>Sun</small><b>${ch.sun.sign}</b><em>${ch.sun.degree}°</em></div><div><small>Moon</small><b>${ch.moon.sign}</b><em>${ch.moon.degree}°</em></div><div><small>Rising</small><b>${ch.rising ? ch.rising.sign : "?"}</b><em>${ch.rising ? ch.rising.degree + "°" : "needs time"}</em></div></div></div>`
        : `<div class="card"><span class="eyebrow">Astrology</span><p>Add your birth details to see your Sun, Moon and Rising.</p><button class="btn" id="addb">Add birth details</button></div>`}`;
    wire(el);
    el.querySelectorAll(".mood").forEach(b => b.onclick = () => go("checkin", +b.dataset.m));
    const ab = el.querySelector("#addb"); if (ab) ab.onclick = () => go("birth", true);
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
      moods: moods.join(", ")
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
  function ask(el) {
    const t = thread();
    const starters = ["What do I most need to know about myself right now?", "Why do I keep getting overwhelmed?", "What do I need in a partner?", "Should I take the leap I've been considering?", "What is my purpose in this season?"];
    const bubbles = t.msgs.map((m, i) => m.role === "user"
      ? `<div class="msg me">${esc(m.content)}</div>`
      : `<div class="msg ai">${md(m.content)}<div class="msgact"><button class="link" data-j="${i}">Save to journal</button></div></div>`).join("");
    el.innerHTML = `<div class="top"><img class="logo" src="../assets/img/logo-white.svg" alt="Jornada"><div>${t.msgs.length ? `<button class="link" id="nw">New conversation</button>` : ""}${(S.threads || []).filter(x => x.msgs.length && x.id !== t.id).length ? ` <button class="link" id="hs">Past</button>` : ""}</div></div>
      ${t.msgs.length ? "" : `<span class="eyebrow">Ask Jornada</span><h2>What's on your heart?</h2><p class="muted">Ask anything about love, work, stress, purpose or a choice in front of you. Jornada answers through your Enneagram, your chart and today's Moon.</p>
        <div class="chips" style="margin:14px 0 6px">${starters.map(q => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>
        ${!typeInfo() || !chart() ? `<p class="fine">Answers get much more personal once your Enneagram type and birth details are added in Profile.</p>` : ""}`}
      <div class="thread" id="th">${bubbles}</div>
      ${t.msgs.length ? `<a class="rachel" href="${esc(CFG.rachelBooking || "https://cal.com/jornada-rachel")}" target="_blank" rel="noopener"><span>Want to go deeper?</span><b>Book a session with Rachel</b></a>` : ""}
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
      } else if (CFG.askEndpoint) {
        try {
          const r = await fetch(CFG.askEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: t.msgs.slice(-12), profile: askProfile() }) });
          const j = await r.json().catch(() => ({}));
          reply = j.text || (r.status === 429 ? "You've reached today's limit for questions. Come back tomorrow." : null);
        } catch (e) { reply = null; }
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
      <div class="history">${list.map(x => `<div class="item"><span class="dot"></span><div style="flex:1"><button class="link" data-t="${x.id}" style="padding:0;text-align:left;color:#fff;text-decoration:none">${esc(x.msgs[0].content)}</button><div class="muted" style="font-size:.78rem">${new Date(x.ts || x.id).toLocaleDateString()} · ${Math.ceil(x.msgs.length / 2)} question${x.msgs.length > 2 ? "s" : ""}</div></div></div>`).join("")}</div>`;
    wire(el);
    el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { S.threadId = +b.dataset.t; save(); go("ask"); });
  }
  function weekAhead() {
    const rows = []; let last = null;
    for (let k = 0; k < 7; k++) {
      const d = new Date(); d.setDate(d.getDate() + k); d.setHours(12, 0, 0, 0);
      const m = Astro.today(S.system, d).moon.sign;
      rows.push(`<div class="kv"><span>${k === 0 ? "Today" : d.toLocaleDateString(undefined, { weekday: "short" })}</span><span>${m !== last ? "Moon enters " : "Moon in "}${m}</span></div>`);
      last = m;
    }
    return `<details class="card"><summary class="row" style="cursor:pointer;list-style:none"><span class="eyebrow" style="margin:0">Your week ahead</span><span class="link" style="padding:0">Show</span></summary><p class="muted" style="margin:10px 0 4px">The Moon changes sign every two to three days, shifting the emotional weather.</p>${rows.join("")}</details>`;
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
  function person(el) {
    let place = null, type = null;
    el.innerHTML = `${top("profile")}<span class="eyebrow">Compatibility</span><h2>Add someone</h2><p class="muted">A partner, friend or family member. Only you can see this.</p>
      <label class="f" for="pn">Name</label><input class="f" id="pn">
      <label class="f" for="pd">Birth date</label><input class="f" type="date" id="pd">
      <label class="f" for="pt">Birth time <span class="muted">(optional)</span></label><input class="f" type="time" id="pt">
      <label class="f" for="bp">Birthplace <span class="muted">(optional, needed for Rising)</span></label><input class="f" id="bp" placeholder="City" autocomplete="off"><div class="results" id="rs" hidden></div><div class="picked" id="pk"></div>
      <label class="f">Their Enneagram type <span class="muted">(optional)</span></label>
      <div class="chips">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="chip" data-t="${n}">${n}</button>`).join("")}</div>
      <div style="margin-top:24px"><button class="btn block" id="sv" disabled>See compatibility</button></div>`;
    wire(el);
    const pn = el.querySelector("#pn"), pd = el.querySelector("#pd"), pt = el.querySelector("#pt"), sv = el.querySelector("#sv");
    const chk = () => sv.disabled = !(pn.value.trim() && pd.value); pn.oninput = chk; pd.oninput = chk;
    placeSearch(el, pl => { place = pl; el.querySelector("#pk").textContent = "Selected: " + pl.name; });
    el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { type = type === +b.dataset.t ? null : +b.dataset.t; el.querySelectorAll("[data-t]").forEach(x => x.classList.toggle("on", +x.dataset.t === type)); });
    sv.onclick = () => { const id = Date.now(); S.people.push({ id, name: pn.value.trim(), date: pd.value, time: pt.value || "", place, type }); save(); go("match", id); };
  }
  function match(el, id) {
    const pp = S.people.find(x => x.id === id); if (!pp) return go("profile");
    const me = chart(), them = personChart(pp), ti = typeInfo();
    const line = (label, a, b) => { const ea = C.signs[a.sign].element, eb = C.signs[b.sign].element; return `<div class="place"><span class="eyebrow">${label}</span><h3>${a.sign} &amp; ${b.sign}<span>${ea} · ${eb}</span></h3><p style="margin:6px 0 0">${esc(C.elementPairs[pairKey(ea, eb)])}</p></div>`; };
    let body = "";
    if (me && them) {
      body += `<div class="card">${line("Sun to Sun · core selves", me.sun, them.sun)}${line("Moon to Moon · emotional needs", me.moon, them.moon)}${line("Your Moon to their Sun", me.moon, them.sun)}${me.rising && them.rising ? line("Rising to Rising · first impressions", me.rising, them.rising) : ""}</div>`;
    } else body += `<div class="card"><p>Add your own birth details to compare charts.</p></div>`;
    if (ti && pp.type) {
      const tc = E.types[pp.type].center;
      body += `<div class="card"><span class="eyebrow">Enneagram · ${ti.t} &amp; ${pp.type}</span><h3>${esc(ti.T.name)} and ${esc(E.types[pp.type].name)}</h3><p style="margin:6px 0 0">${esc(C.centerPairs[centerKey(ti.T.center, tc)])}</p><p class="muted" style="margin:8px 0 0">${esc(pp.name)}'s core motivation: ${esc(E.types[pp.type].motive)}</p></div>`;
    }
    el.innerHTML = `${top("profile")}<span class="eyebrow">Compatibility</span><h2>You &amp; ${esc(pp.name)}</h2>
      ${them ? `<div class="big3"><div><small>Sun</small><b>${them.sun.sign}</b></div><div><small>Moon</small><b>${them.moon.sign}</b></div><div><small>Rising</small><b>${them.rising ? them.rising.sign : "?"}</b></div></div>` : ""}
      <div style="margin-top:14px">${body}</div>
      <button class="link danger" id="rm">Remove ${esc(pp.name)}</button>`;
    wire(el);
    el.querySelector("#rm").onclick = () => { const b = el.querySelector("#rm"); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap to confirm"; return; } S.people = S.people.filter(x => x.id !== id); save(); go("profile"); };
  }
  function chartView(el) {
    const ch = chart();
    const tog = sysToggle();
    if (!ch) {
      el.innerHTML = `${top()}<span class="eyebrow">Your chart</span><h2>Add your birth details</h2><p>Your Sun, Moon and Rising come from your birth date, time and place.</p><button class="btn" id="addb">Add birth details</button>`;
      el.querySelector("#addb").onclick = () => go("birth", true); return;
    }
    const pl = (label, x, kind) => `<div class="place"><span class="eyebrow">${label}</span><h3>${x.sign}<span>${x.degree}° · ${C.signs[x.sign].element} · ${C.signs[x.sign].mode}</span></h3><p style="margin:6px 0 0">${esc(C.signs[x.sign][kind])}</p><p class="muted" style="margin:6px 0 0">Themes: ${esc(C.signs[x.sign].key)}</p></div>`;
    el.innerHTML = `<div class="top"><button class="link" data-back="profile">Profile</button>${tog}</div>
      <span class="eyebrow">Your chart</span><h2>${esc(S.profile.name || "Your")}${S.profile.name ? "'s" : ""} Big Three</h2>
      <p class="muted">${esc(S.profile.place.name)} · ${new Date(S.profile.date + "T12:00").toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}${S.profile.timeUnknown ? "" : " · " + esc(S.profile.time)}</p>
      <div class="card">${pl("Sun · your core self", ch.sun, "sun")}${pl("Moon · your emotional nature", ch.moon, "moon")}${ch.rising ? pl("Rising · how you meet the world", ch.rising, "rising") : `<div class="place"><span class="eyebrow">Rising</span><p>Add your birth time to calculate your Rising sign and houses.</p></div>`}</div>
      ${ch.houses ? `<div class="card"><span class="eyebrow">Whole Sign houses</span><p class="muted">Each house is one full sign, starting from your Rising.</p><div class="houses">${ch.houses.map((s, i) => `<div><b>${i + 1} · ${s}</b>${HOUSES[i]}</div>`).join("")}</div></div>` : ""}
      <p class="fine">${S.system === "vedic" ? "Vedic (sidereal) positions use the Lahiri ayanamsa." : "Western (tropical) zodiac with Whole Sign houses."} Switch anytime above.</p>`;
    wire(el);
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { S.system = b.dataset.s; save(); go("chartView"); });
  }
  function profile(el) {
    const p = S.profile, ti = typeInfo();
    el.innerHTML = `${top()}<span class="eyebrow">Profile</span><h2>${esc(p.name || "You")}</h2>
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">Birth details</span><button class="link" id="eb">Edit</button></div>
        <div class="kv"><span>Date</span><span>${p.date ? new Date(p.date + "T12:00").toLocaleDateString() : "Not set"}</span></div>
        <div class="kv"><span>Time</span><span>${p.timeUnknown ? "Unknown" : esc(p.time || "Not set")}</span></div>
        <div class="kv"><span>Place</span><span>${p.place ? esc(p.place.name) : "Not set"}</span></div></div>
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">Enneagram</span><button class="link" id="ee">${ti ? "Change" : "Add"}</button></div>
        ${ti ? `<div class="kv"><span>Type</span><span>${ti.t} · ${esc(ti.T.name)}</span></div><div class="kv"><span>Instinct</span><span>${ti.inst ? esc(E.instincts[ti.inst].name) : "Not set"}</span></div><button class="link" data-go="result">View my result</button>` : `<p class="muted">Not set yet.</p>`}</div>
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">My chart</span><button class="link" data-go="chartView">Open</button></div><p class="muted" style="margin:6px 0 0">Sun, Moon, Rising and your 12 houses.</p></div>
      <div class="card"><div class="row"><span class="eyebrow" style="margin:0">Compatibility</span><button class="link" data-go="person">Add someone</button></div>
        ${S.people.length ? S.people.map(x => `<div class="kv"><span>${esc(x.name)}</span><button class="link" data-m="${x.id}" style="padding:0">View</button></div>`).join("") : `<p class="muted" style="margin:6px 0 0">Compare your chart and type with a partner, friend or family member.</p>`}</div>
      <div class="card"><span class="eyebrow">Astrology system</span><div class="toggle" style="margin-top:6px"><button data-s="tropical" class="${S.system === "tropical" ? "on" : ""}">Western</button><button data-s="vedic" class="${S.system === "vedic" ? "on" : ""}">Vedic</button></div></div>
      <div class="card"><span class="eyebrow">Your data</span><p class="muted">Everything is saved only in this browser on this device.</p>
        <button class="link" id="ex">Download my data</button><br><button class="link danger" id="rm">Delete everything and start over</button></div>
      <p class="fine">Jornada Way · jornadaway.com<br>A tool for reflection and self-awareness, not medical or psychological advice.</p>`;
    wire(el);
    el.querySelector("#eb").onclick = () => go("birth", true);
    el.querySelectorAll("[data-m]").forEach(b => b.onclick = () => go("match", +b.dataset.m));
    el.querySelector("#ee").onclick = () => go("enneaChoice", true);
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { S.system = b.dataset.s; save(); go("profile"); });
    el.querySelector("#ex").onclick = () => {
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: "application/json" }));
      a.download = "jornada-data.json"; a.click();
    };
    el.querySelector("#rm").onclick = () => {
      const b = el.querySelector("#rm");
      if (b.dataset.sure) { localStorage.removeItem(KEY); S = blank(); go("welcome"); }
      else { b.dataset.sure = 1; b.textContent = "Tap again to permanently delete"; }
    };
  }

  go(S.onboarded ? "today" : "welcome");
})();
