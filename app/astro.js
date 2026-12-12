/* Jornada astrology core. Full natal chart (Sun to Pluto, lunar nodes, Ascendant, Midheaven),
   Whole Sign houses, aspects, transits and an upcoming-aspect scanner.
   Tropical (Western) or sidereal (Vedic, Lahiri ayanamsa). Needs astronomy-engine. */
(function (root) {
  const A = root.Astronomy;
  const SIGNS = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
  const BODIES = ["Sun","Moon","Mercury","Venus","Mars","Jupiter","Saturn","Uranus","Neptune","Pluto"];
  const ASPECTS = [
    { key: "conjunction", angle: 0, glyph: "☌", family: "conj" },
    { key: "opposition", angle: 180, glyph: "☍", family: "hard" },
    { key: "square", angle: 90, glyph: "□", family: "hard" },
    { key: "trine", angle: 120, glyph: "△", family: "soft" },
    { key: "sextile", angle: 60, glyph: "✶", family: "soft" }
  ];
  const norm = d => ((d % 360) + 360) % 360;
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const DAY = 864e5;

  function tzOffsetMin(zone, utcMs) {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const p = Object.fromEntries(f.formatToParts(new Date(utcMs)).map(x => [x.type, x.value]));
    const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return (asUTC - utcMs) / 60000;
  }
  function localToUTC(dateStr, timeStr, zone) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const [hh, mm] = (timeStr || "12:00").split(":").map(Number);
    let guess = Date.UTC(y, m - 1, d, hh, mm);
    for (let i = 0; i < 3; i++) guess = Date.UTC(y, m - 1, d, hh, mm) - tzOffsetMin(zone, guess) * 60000;
    return new Date(guess);
  }
  function ayanamsa(date) { const yrs = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / (365.25 * DAY); return 23.8532 + 0.0139689 * yrs; }
  const centuries = date => (date.getTime() - Date.UTC(2000, 0, 1, 12)) / (36525 * DAY);
  function obliquity(date) { return 23.4392911 - 0.0130042 * centuries(date); }

  // Geocentric ecliptic longitude, true equinox of date.
  function lonOf(body, date) {
    if (body === "Sun") return A.SunPosition(date).elon;
    if (body === "Moon") return A.EclipticGeoMoon(date).lon;
    if (body === "Node") return norm(125.04452 - 1934.136261 * centuries(date)); // mean North Node
    const v = A.RotateVector(A.Rotation_EQJ_ECT(date), A.GeoVector(body, date, true));
    return norm(deg(Math.atan2(v.y, v.x)));
  }
  function angles(date, lat, lon) {
    const ramc = norm(A.SiderealTime(date) * 15 + lon);
    const eps = rad(obliquity(date)), r = rad(ramc), f = rad(lat);
    const asc = norm(deg(Math.atan2(Math.cos(r), -(Math.sin(r) * Math.cos(eps) + Math.tan(f) * Math.sin(eps)))));
    const mc = norm(deg(Math.atan2(Math.sin(r), Math.cos(r) * Math.cos(eps))));
    return { asc, mc };
  }
  function place(lonDeg) {
    const l = norm(lonDeg), i = Math.floor(l / 30), within = l - i * 30;
    return { sign: SIGNS[i], index: i, degree: Math.floor(within), minute: Math.floor((within % 1) * 60), lon: l };
  }
  function speedOf(body, date) {
    if (body === "Node") return -0.053;
    const a = lonOf(body, new Date(date.getTime() - DAY / 2)), b = lonOf(body, new Date(date.getTime() + DAY / 2));
    let d = b - a; if (d > 180) d -= 360; if (d < -180) d += 360; return d;
  }
  // Every body at a moment, shifted by the ayanamsa for Vedic.
  function positions(date, ay, withSpeed) {
    const out = {};
    for (const b of BODIES.concat(["Node"])) {
      const p = place(lonOf(b, date) - ay);
      if (withSpeed) { p.speed = speedOf(b, date); p.retro = p.speed < 0 && b !== "Sun" && b !== "Moon"; }
      out[b] = p;
    }
    out.SouthNode = place(out.Node.lon + 180);
    return out;
  }

  function chart(p, system) {
    const utc = localToUTC(p.date, p.time || "12:00", p.zone || "UTC");
    const ay = system === "vedic" ? ayanamsa(utc) : 0;
    const planets = positions(utc, ay, true);
    const out = { utc, system, planets, sun: planets.Sun, moon: planets.Moon, timeKnown: !!p.time };
    if (p.time && p.lat != null) {
      const a = angles(utc, p.lat, p.lon);
      out.rising = place(a.asc - ay); out.mc = place(a.mc - ay);
      out.houses = SIGNS.map((_, h) => SIGNS[(out.rising.index + h) % 12]);
      for (const k in planets) planets[k].house = ((planets[k].index - out.rising.index + 12) % 12) + 1;
    }
    return out;
  }
  function today(system, when) {
    const d = when || new Date();
    const ay = system === "vedic" ? ayanamsa(d) : 0;
    const ph = A.MoonPhase(d);
    const names = ["New Moon","Waxing Crescent","First Quarter","Waxing Gibbous","Full Moon","Waning Gibbous","Last Quarter","Waning Crescent"];
    return { moon: place(lonOf("Moon", d) - ay), sun: place(lonOf("Sun", d) - ay), phase: names[Math.floor(norm(ph + 22.5) / 45) % 8], phaseAngle: ph };
  }

  // ---------- aspects ----------
  const sep = (a, b) => { const d = Math.abs(norm(a - b)); return d > 180 ? 360 - d : d; };
  function aspectBetween(l1, l2, maxOrb) {
    const s = sep(l1, l2);
    let best = null;
    for (const asp of ASPECTS) { const o = Math.abs(s - asp.angle); const lim = typeof maxOrb === "function" ? maxOrb(asp) : maxOrb; if (o <= lim && (!best || o < best.orb)) best = { ...asp, orb: o }; }
    return best;
  }
  // natal aspects: orb 8 for luminaries, 6 otherwise (smaller for sextile)
  function natalAspects(ch) {
    const pts = Object.entries(ch.planets).filter(([k]) => k !== "SouthNode");
    if (ch.rising) pts.push(["Ascendant", ch.rising], ["Midheaven", ch.mc]);
    const out = [];
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const [a, pa] = pts[i], [b, pb] = pts[j];
      if ((a === "Ascendant" && b === "Midheaven") || (a === "Node" || b === "Node") && !["Sun", "Moon", "Ascendant"].includes(a === "Node" ? b : a)) continue;
      const lum = [a, b].some(x => x === "Sun" || x === "Moon");
      const asp = aspectBetween(pa.lon, pb.lon, x => (x.key === "sextile" ? 4 : lum ? 8 : 6));
      if (asp) out.push({ a, b, ...asp });
    }
    return out.sort((x, y) => x.orb - y.orb);
  }
  const SLOW = { Mars: 2, Jupiter: 3, Saturn: 3, Uranus: 3, Neptune: 3, Pluto: 3, Node: 2, Sun: 1.5, Mercury: 1.5, Venus: 1.5 };
  // Transits from the sky at `date` to a natal chart.
  function transits(natal, date, system) {
    const ay = system === "vedic" ? ayanamsa(date) : 0;
    const sky = positions(date, ay, true), skyNext = positions(new Date(date.getTime() + DAY), ay, false);
    const targets = Object.entries(natal.planets).filter(([k]) => !["SouthNode"].includes(k));
    if (natal.rising) targets.push(["Ascendant", natal.rising], ["Midheaven", natal.mc]);
    const out = [];
    for (const t of Object.keys(SLOW)) for (const [n, np] of targets) {
      if (n === "Node" && !["Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"].includes(t)) continue;
      const asp = aspectBetween(sky[t].lon, np.lon, a => SLOW[t] * (a.key === "sextile" ? 0.7 : 1));
      if (!asp) continue;
      const nextOrb = Math.abs(sep(skyNext[t].lon, np.lon) - asp.angle);
      out.push({ transit: t, natal: n, ...asp, applying: nextOrb < asp.orb, retro: sky[t].retro, sign: sky[t].sign, house: natal.rising ? ((sky[t].index - natal.rising.index + 12) % 12) + 1 : null });
    }
    const weight = { Pluto: 9, Neptune: 8, Uranus: 8, Saturn: 7, Jupiter: 6, Node: 5, Mars: 4, Sun: 2, Venus: 2, Mercury: 2 };
    const nw = n => (["Sun", "Moon", "Ascendant", "Midheaven"].includes(n) ? 2 : ["Mercury", "Venus", "Mars"].includes(n) ? 1 : 0);
    return { sky, list: out.sort((x, y) => (weight[y.transit] + nw(y.natal) - y.orb) - (weight[x.transit] + nw(x.natal) - x.orb)) };
  }
  // Collective sky: aspects among the moving planets themselves (no Moon).
  function collective(date, system) {
    const ay = system === "vedic" ? ayanamsa(date) : 0;
    const sky = positions(date, ay, true), skyNext = positions(new Date(date.getTime() + DAY), ay, false);
    const bodies = ["Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
    const slow = ["Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
    const out = [];
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i], b = bodies[j];
      if (a === "Sun" && (b === "Mercury" || b === "Venus")) continue;
      const both = slow.includes(a) && slow.includes(b);
      const lim = (slow.includes(a) || slow.includes(b)) ? 2.5 : 2;
      const outerOrb = { conjunction: 8, opposition: 8, square: 7, trine: 6, sextile: 4 };
      const asp = aspectBetween(sky[a].lon, sky[b].lon, x => both ? outerOrb[x.key] : lim * (x.key === "sextile" ? 0.7 : 1));
      if (!asp) continue;
      const nextOrb = Math.abs(sep(skyNext[a].lon, skyNext[b].lon) - asp.angle);
      out.push({ a, b, ...asp, applying: nextOrb < asp.orb, era: both });
    }
    const retro = Object.entries(sky).filter(([k, v]) => v.retro && k !== "Node" && k !== "SouthNode").map(([k]) => k);
    return { sky, list: out.sort((x, y) => (y.era - x.era) || (x.orb - y.orb)), retro };
  }
  // Exact aspects coming up in the next `days` days (collective, and optionally to a natal chart).
  function upcoming(date, days, system, natal) {
    const res = [], start = new Date(date); start.setUTCHours(12, 0, 0, 0);
    const bodies = ["Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
    const diffs = (sky) => {
      const m = {};
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j]; if (a === "Sun" && (b === "Mercury" || b === "Venus")) continue;
        const s = sep(sky[a].lon, sky[b].lon); for (const asp of ASPECTS) m[`c|${a}|${b}|${asp.key}`] = s - asp.angle;
      }
      if (natal) for (const t of ["Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"]) for (const n of ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"].concat(natal.rising ? ["Ascendant", "Midheaven"] : [])) {
        const nl = n === "Ascendant" ? natal.rising.lon : n === "Midheaven" ? natal.mc.lon : natal.planets[n].lon;
        const s = sep(sky[t].lon, nl); for (const asp of ASPECTS) m[`p|${t}|${n}|${asp.key}`] = s - asp.angle;
      }
      return m;
    };
    const ay0 = system === "vedic" ? ayanamsa(start) : 0;
    let prev = diffs(positions(start, ay0, false));
    for (let k = 1; k <= days; k++) {
      const d = new Date(start.getTime() + k * DAY), ay = system === "vedic" ? ayanamsa(d) : 0;
      const cur = diffs(positions(d, ay, false));
      for (const key in cur) {
        const a = prev[key], b = cur[key];
        if (Math.abs(a) < 6 && Math.abs(b) < 6 && ((a <= 0 && b >= 0) || (a >= 0 && b <= 0))) {
          const [kind, x, y, asp] = key.split("|");
          const f = Math.abs(a) / (Math.abs(a) + Math.abs(b) || 1);
          res.push({ kind: kind === "c" ? "collective" : "personal", a: x, b: y, aspect: ASPECTS.find(z => z.key === asp), date: new Date(d.getTime() - DAY + f * DAY) });
        }
      }
      prev = cur;
    }
    return res.sort((x, y) => x.date - y.date);
  }
  // Synastry: one chart's points to another's.
  function synastry(c1, c2) {
    const pts = c => { const o = Object.entries(c.planets).filter(([k]) => !["SouthNode", "Node"].includes(k)); if (c.rising) o.push(["Ascendant", c.rising]); return o; };
    const out = [];
    for (const [a, pa] of pts(c1)) for (const [b, pb] of pts(c2)) {
      const lum = [a, b].some(x => x === "Sun" || x === "Moon" || x === "Ascendant");
      const asp = aspectBetween(pa.lon, pb.lon, x => (x.key === "sextile" ? 3 : lum ? 6 : 4.5));
      if (asp) out.push({ a, b, ...asp });
    }
    const w = n => ({ Sun: 3, Moon: 3, Ascendant: 2.5, Venus: 2.5, Mars: 2, Mercury: 1.5, Jupiter: 1, Saturn: 1.5 }[n] || 0.5);
    return out.sort((x, y) => (w(y.a) + w(y.b) - y.orb * 0.6) - (w(x.a) + w(x.b) - x.orb * 0.6));
  }
  const api = { SIGNS, BODIES, ASPECTS, chart, today, positions, transits, collective, upcoming, natalAspects, synastry, localToUTC, ayanamsa, lonOf, place };
  if (typeof module !== "undefined") module.exports = api; else root.JornadaAstro = api;
})(typeof window !== "undefined" ? window : globalThis);
