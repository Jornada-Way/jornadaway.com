/* Jornada astrology core: Sun, Moon and Rising (Whole Sign), tropical or Vedic (Lahiri). Needs astronomy-engine. */
(function (root) {
  const A = root.Astronomy || (typeof require !== "undefined" ? require("./package/astronomy.js") : null);
  const SIGNS = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
  const norm = d => ((d % 360) + 360) % 360;
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

  // Offset (minutes) of an IANA zone at a given UTC instant.
  function tzOffsetMin(zone, utcMs) {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const p = Object.fromEntries(f.formatToParts(new Date(utcMs)).map(x => [x.type, x.value]));
    const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return (asUTC - utcMs) / 60000;
  }
  // Local wall-clock time in a zone -> UTC Date.
  function localToUTC(dateStr, timeStr, zone) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const [hh, mm] = (timeStr || "12:00").split(":").map(Number);
    let guess = Date.UTC(y, m - 1, d, hh, mm);
    for (let i = 0; i < 3; i++) guess = Date.UTC(y, m - 1, d, hh, mm) - tzOffsetMin(zone, guess) * 60000;
    return new Date(guess);
  }
  function ayanamsa(date) { // Lahiri, degrees
    const yrs = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / (365.25 * 864e5);
    return 23.8532 + 0.0139689 * yrs;
  }
  function sunLon(date) { return A.SunPosition(date).elon; }
  function moonLon(date) { return A.EclipticGeoMoon(date).lon; }
  function ascendant(date, lat, lon) {
    const gast = A.SiderealTime(date);              // hours
    const ramc = norm(gast * 15 + lon);
    const t = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / (36525 * 864e5);
    const eps = rad(23.4392911 - 0.0130042 * t);
    const r = rad(ramc), f = rad(lat);
    return norm(deg(Math.atan2(Math.cos(r), -(Math.sin(r) * Math.cos(eps) + Math.tan(f) * Math.sin(eps)))));
  }
  function place(lonDeg) { const l = norm(lonDeg); const i = Math.floor(l / 30); return { sign: SIGNS[i], index: i, degree: Math.floor(l - i * 30), lon: l }; }

  function chart(p, system) {
    const utc = localToUTC(p.date, p.time, p.zone);
    const ay = system === "vedic" ? ayanamsa(utc) : 0;
    const out = { utc, system, sun: place(sunLon(utc) - ay), moon: place(moonLon(utc) - ay) };
    if (p.time && p.lat != null) {
      out.rising = place(ascendant(utc, p.lat, p.lon) - ay);
      out.houses = SIGNS.map((_, h) => SIGNS[(out.rising.index + h) % 12]); // Whole Sign
    }
    return out;
  }
  function today(system, when) {
    const d = when || new Date();
    const ay = system === "vedic" ? ayanamsa(d) : 0;
    const ph = A.MoonPhase(d); // 0..360
    const names = ["New Moon","Waxing Crescent","First Quarter","Waxing Gibbous","Full Moon","Waning Gibbous","Last Quarter","Waning Crescent"];
    return { moon: place(moonLon(d) - ay), sun: place(sunLon(d) - ay), phase: names[Math.floor(norm(ph + 22.5) / 45) % 8], phaseAngle: ph };
  }
  const api = { SIGNS, chart, today, localToUTC, ayanamsa };
  if (typeof module !== "undefined") module.exports = api; else root.JornadaAstro = api;
})(typeof window !== "undefined" ? window : globalThis);
