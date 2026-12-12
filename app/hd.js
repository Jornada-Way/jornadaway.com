/* Jornada Human Design core: personality and design activations, gates and lines, channels, centers,
   Type, Strategy, Authority, Profile and Definition. Tropical positions, mean lunar node. */
(function (root) {
  const Astro = root.JornadaAstro;
  // Gate order around the wheel, starting with Gate 41 at 2°00' Aquarius (302°).
  const WHEEL = [41, 19, 13, 49, 30, 55, 37, 63, 22, 36, 25, 17, 21, 51, 42, 3, 27, 24, 2, 23, 8, 20, 16, 35, 45, 12, 15, 52, 39, 53, 62, 56, 31, 33, 7, 4, 29, 59, 40, 64, 47, 6, 46, 18, 48, 57, 32, 50, 28, 44, 1, 43, 14, 34, 9, 5, 26, 11, 10, 58, 38, 54, 61, 60];
  const CENTERS = {
    Head: [64, 61, 63], Ajna: [47, 24, 4, 17, 43, 11], Throat: [62, 23, 56, 35, 12, 45, 33, 8, 31, 20, 16],
    G: [1, 13, 25, 46, 2, 15, 10, 7], Heart: [21, 40, 26, 51], Sacral: [5, 14, 29, 59, 9, 3, 42, 27, 34],
    SolarPlexus: [6, 37, 22, 36, 30, 55, 49], Spleen: [48, 57, 44, 50, 32, 28, 18], Root: [53, 60, 52, 19, 39, 41, 58, 38, 54]
  };
  const CHANNELS = [[1, 8], [2, 14], [3, 60], [4, 63], [5, 15], [6, 59], [7, 31], [9, 52], [10, 20], [10, 34], [10, 57], [11, 56], [12, 22], [13, 33], [16, 48], [17, 62], [18, 58], [19, 49], [20, 34], [20, 57], [21, 45], [23, 43], [24, 61], [25, 51], [26, 44], [27, 50], [28, 38], [29, 46], [30, 41], [32, 54], [34, 57], [35, 36], [37, 40], [39, 55], [42, 53], [47, 64]];
  const gateCenter = {}; for (const c in CENTERS) for (const gt of CENTERS[c]) gateCenter[gt] = c;
  const MOTORS = ["Sacral", "SolarPlexus", "Heart", "Root"];
  const BODIES = ["Sun", "Earth", "Moon", "Node", "SouthNode", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
  const norm = d => ((d % 360) + 360) % 360;

  function gateLine(lon) {
    const off = norm(lon - 302), idx = Math.floor(off / 5.625), within = off - idx * 5.625;
    return { gate: WHEEL[idx], line: Math.floor(within / 0.9375) + 1 };
  }
  function activations(date) {
    const L = b => b === "Earth" ? norm(Astro.lonOf("Sun", date) + 180) : b === "SouthNode" ? norm(Astro.lonOf("Node", date) + 180) : Astro.lonOf(b, date);
    const out = {}; for (const b of BODIES) out[b] = gateLine(L(b)); return out;
  }
  // The design moment: when the Sun was 88° of longitude before its birth position (about 88 days earlier).
  function designDate(birth) {
    const target = norm(Astro.lonOf("Sun", birth) - 88);
    let t = new Date(birth.getTime() - 88.5 * 864e5);
    for (let i = 0; i < 8; i++) { let d = target - Astro.lonOf("Sun", t); if (d > 180) d -= 360; if (d < -180) d += 360; t = new Date(t.getTime() + (d / 0.98565) * 864e5); }
    return t;
  }
  function compute(birthUTC) {
    const pers = activations(birthUTC), dd = designDate(birthUTC), des = activations(dd);
    const gates = new Set(); for (const b of BODIES) { gates.add(pers[b].gate); gates.add(des[b].gate); }
    const channels = CHANNELS.filter(([a, b]) => gates.has(a) && gates.has(b));
    const defined = new Set(); channels.forEach(([a, b]) => { defined.add(gateCenter[a]); defined.add(gateCenter[b]); });
    // graph of defined centers
    const adj = {}; channels.forEach(([a, b]) => { const x = gateCenter[a], y = gateCenter[b]; (adj[x] = adj[x] || new Set()).add(y); (adj[y] = adj[y] || new Set()).add(x); });
    const reach = (from, to) => { const seen = new Set([from]), q = [from]; while (q.length) { const c = q.shift(); if (c === to) return true; for (const n of adj[c] || []) if (!seen.has(n)) { seen.add(n); q.push(n); } } return false; };
    const motorToThroat = defined.has("Throat") && MOTORS.some(m => defined.has(m) && reach(m, "Throat"));
    let type;
    if (!defined.size) type = "Reflector";
    else if (defined.has("Sacral")) type = motorToThroat ? "Manifesting Generator" : "Generator";
    else type = motorToThroat ? "Manifestor" : "Projector";
    let authority;
    if (type === "Reflector") authority = "Lunar";
    else if (defined.has("SolarPlexus")) authority = "Emotional";
    else if (defined.has("Sacral")) authority = "Sacral";
    else if (defined.has("Spleen")) authority = "Splenic";
    else if (defined.has("Heart")) authority = reach("Heart", "Throat") ? "Ego Manifested" : "Ego Projected";
    else if (defined.has("G") && reach("G", "Throat")) authority = "Self-Projected";
    else authority = "Mental (Environmental)";
    // definition: count connected groups of defined centers
    const seen = new Set(); let groups = 0;
    for (const c of defined) if (!seen.has(c)) { groups++; const q = [c]; seen.add(c); while (q.length) { const x = q.shift(); for (const n of adj[x] || []) if (!seen.has(n)) { seen.add(n); q.push(n); } } }
    const definition = ["No Definition", "Single Definition", "Split Definition", "Triple Split Definition", "Quadruple Split Definition"][groups] || "Split Definition";
    const profile = `${pers.Sun.line}/${des.Sun.line}`;
    return { pers, des, designDate: dd, gates: [...gates].sort((a, b) => a - b), channels, defined: [...defined], type, authority, definition, profile, gateCenter };
  }
  const api = { compute, CENTERS, CHANNELS, BODIES, gateLine };
  root.JornadaHD = api;
})(typeof window !== "undefined" ? window : globalThis);
