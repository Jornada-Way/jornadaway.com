// Jornada Way site scripts

// Form endpoints.
// inquiry  -> Web3Forms (https://web3forms.com). Paste the access key below.
// waitlist -> Mailchimp (unchanged).
const JORNADA_FORMS = {
inquiry: "web3forms",
waitlist: "mailchimp"
};

// Web3Forms access key for rachel@jornadaway.com.
// Form "Jornada Inquiry" in the Web3Forms dashboard (https://web3forms.com).
// This key is meant to be public; it is safe in this file.
const JORNADA_WEB3FORMS = {
endpoint: "https://api.web3forms.com/submit",
accessKey: "db3efb7c-f588-4a9c-bdd6-ae62b800a005",
fallbackEmail: "rachel@jornadaway.com"
};

// Mailchimp: "Jornada Way Website" embedded form in the main audience, tagged "Jornada Way".
const JORNADA_MAILCHIMP = {
url: "https://daughterofdirtandstars.us19.list-manage.com/subscribe/post-json",
u: "5676aba5c19c6555e904d469a",
id: "238f0de556",
f_id: "007bc2e1f0",
tags: "647",
honey: "b_5676aba5c19c6555e904d469a_238f0de556"
};

function mailchimpSubscribe(email) {
return new Promise((resolve, reject) => {
const cb = "jornadaMc" + Date.now();
const m = JORNADA_MAILCHIMP;
const q = new URLSearchParams({ u: m.u, id: m.id, f_id: m.f_id, tags: m.tags, EMAIL: email, [m.honey]: "", c: cb });
const s = document.createElement("script");
const done = () => { delete window[cb]; s.remove(); };
window[cb] = res => { done(); resolve(res); };
s.onerror = () => { done(); reject(new Error("network")); };
s.src = m.url + "?" + q.toString();
document.body.appendChild(s);
setTimeout(() => { if (window[cb]) { done(); reject(new Error("timeout")); } }, 12000);
});
}

// Readable label for the chosen offering (e.g. "Rachel: Dreamwork").
function offeringLabel(form) {
const sel = form.querySelector("#offering");
if (!sel || !sel.value) return "Not sure yet";
const opt = sel.options[sel.selectedIndex];
const group = opt && opt.parentElement && opt.parentElement.label;
return (group ? group + ": " : "") + (opt ? opt.textContent : sel.value);
}

// Sends the inquiry through Web3Forms. Retries once on a network/server hiccup.
async function sendInquiry(form) {
const cfg = JORNADA_WEB3FORMS;
if (!cfg.accessKey || /PASTE-YOUR/.test(cfg.accessKey)) throw new Error("no access key");
const fd = new FormData(form);
const payload = {};
fd.forEach((v, k) => { if (k !== "botcheck") payload[k] = v; });
payload.offering = offeringLabel(form);
const who = payload.name ? " from " + payload.name : "";
const body = Object.assign({
access_key: cfg.accessKey,
subject: "New Jornada inquiry" + who + " (" + payload.offering + ")",
from_name: "Jornada Website",
botcheck: fd.get("botcheck") ? true : ""
}, payload);
if (payload.email) body.replyto = payload.email;

let lastErr;
for (let attempt = 0; attempt < 2; attempt++) {
try {
const ctrl = new AbortController();
const t = setTimeout(() => ctrl.abort(), 15000);
const res = await fetch(cfg.endpoint, {
method: "POST",
headers: { "Content-Type": "application/json", Accept: "application/json" },
body: JSON.stringify(body),
signal: ctrl.signal
});
clearTimeout(t);
const out = await res.json().catch(() => ({}));
if (res.ok && out.success) return out;
lastErr = new Error((out.body && out.body.message) || out.message || ("HTTP " + res.status));
if (res.status >= 400 && res.status < 500 && res.status !== 429) break; // not worth retrying
} catch (e) {
lastErr = e;
}
await new Promise(r => setTimeout(r, 1500));
}
throw lastErr || new Error("send failed");
}

// If sending fails, give the visitor a one-click email with everything they typed already filled in,
// so no inquiry is ever lost.
function inquiryFallback(form, note) {
const email = JORNADA_WEB3FORMS.fallbackEmail;
const fd = new FormData(form);
const lines = [];
fd.forEach((v, k) => { if (k !== "botcheck" && k !== "offering" && String(v).trim()) lines.push(k + ": " + v); });
lines.splice(2, 0, "offering: " + offeringLabel(form));
const href = "mailto:" + email +
"?subject=" + encodeURIComponent("Jornada inquiry") +
"&body=" + encodeURIComponent(lines.join("\n"));
if (note) {
note.innerHTML = 'We couldn’t send your note just now. <a class="inquiry-fallback">Click here to send it by email</a> (everything you wrote is already filled in), or write to <a href="mailto:' + email + '">' + email + '</a>.';
const link = note.querySelector(".inquiry-fallback");
link.href = href;
link.addEventListener("click", ev => { ev.stopPropagation(); ev.preventDefault(); window.location.href = href; });
}
}

document.addEventListener("DOMContentLoaded", () => {
// Header background on scroll
const header = document.querySelector(".site-header");
const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 40);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

// Mobile nav
const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".nav");
if (toggle && nav) {
toggle.addEventListener("click", () => {
const open = nav.classList.toggle("open");
toggle.setAttribute("aria-expanded", open);
document.body.style.overflow = open ? "hidden" : "";
});
nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
nav.classList.remove("open");
document.body.style.overflow = "";
}));
}

// Reveal on scroll
const io = new IntersectionObserver(entries => {
entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
}, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach(el => io.observe(el));

// Prefill inquiry form from ?offering= or from Inquire buttons
const select = document.querySelector("#offering");
if (select) {
const params = new URLSearchParams(location.search);
const pre = params.get("offering");
if (pre) select.value = pre;
document.querySelectorAll("[data-offering]").forEach(btn => {
btn.addEventListener("click", () => { select.value = btn.dataset.offering; });
});
}

// Writings filter
const filterBtns = document.querySelectorAll(".filters button");
filterBtns.forEach(btn => btn.addEventListener("click", () => {
filterBtns.forEach(b => b.classList.remove("on"));
btn.classList.add("on");
const who = btn.dataset.filter;
document.querySelectorAll(".writing").forEach(w => {
w.style.display = (who === "all" || w.dataset.author === who) ? "" : "none";
});
}));

// Forms
document.querySelectorAll("form[data-form]").forEach(form => {
// Hidden spam trap for the inquiry form (people never see or fill it; bots do).
if (form.dataset.form === "inquiry" && !form.querySelector('[name="botcheck"]')) {
const trap = document.createElement("input");
trap.type = "checkbox";
trap.name = "botcheck";
trap.tabIndex = -1;
trap.setAttribute("aria-hidden", "true");
trap.style.display = "none";
form.appendChild(trap);
}

form.addEventListener("submit", async ev => {
ev.preventDefault();
const note = form.querySelector(".form-note") || form.parentElement.querySelector(".form-note");
const endpoint = JORNADA_FORMS[form.dataset.form];
const submitBtn = form.querySelector('[type="submit"], button:not([type])');
if (!endpoint) {
if (note) note.textContent = "Thank you. This form is almost ready. Please check back very soon.";
return;
}
if (endpoint === "mailchimp") {
const email = (form.querySelector('input[type="email"]') || {}).value || "";
try {
const res = await mailchimpSubscribe(email);
const msg = String(res && res.msg || "");
if (res && res.result === "success") {
form.reset();
if (note) note.textContent = /confirm/i.test(msg)
? "Almost there. Check your inbox to confirm your subscription."
: "You're on the list. We'll be in touch as the journey unfolds.";
} else if (/already subscribed/i.test(msg)) {
if (note) note.textContent = "You're already on the list. Thank you for walking with us.";
} else {
if (note) note.textContent = "Please check your email address and try again.";
}
} catch {
if (note) note.textContent = "Something went wrong. Please try again in a moment.";
}
return;
}
if (endpoint === "web3forms") {
const label = submitBtn ? submitBtn.textContent : "";
if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Sending…"; }
if (note) note.textContent = "";
try {
await sendInquiry(form);
form.reset();
if (note) note.textContent = "Thank you. We received your note and will reach out personally.";
} catch (err) {
console.warn("Jornada inquiry not sent:", err && err.message);
inquiryFallback(form, note);
} finally {
if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = label; }
}
return;
}
});
});
});

/* Contact menu: Gmail, default email app, or copy address */
(function () {
let menu = null;
function close() { if (menu) { menu.remove(); menu = null; } }
document.addEventListener("click", (e) => {
const a = e.target.closest('a[href^="mailto:"]');
if (!a || a.classList.contains("inquiry-fallback")) { if (menu && !menu.contains(e.target)) close(); return; }
e.preventDefault();
if (menu && menu.dataset.for === a.href) { close(); return; }
close();
const email = a.getAttribute("href").replace(/^mailto:/, "").split("?")[0];
const gmail = "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(email);
menu = document.createElement("div");
menu.className = "contact-menu";
menu.dataset.for = a.href;
menu.innerHTML =
'<a href="' + gmail + '" target="_blank" rel="noopener">Open in Gmail</a>' +
'<a href="mailto:' + email + '" data-direct>Use my email app</a>' +
'<button type="button">Copy ' + email + '</button>';
menu.querySelector("[data-direct]").addEventListener("click", (ev) => {
ev.stopPropagation(); window.location.href = "mailto:" + email; close();
});
menu.querySelector("button").addEventListener("click", async (ev) => {
ev.stopPropagation();
try { await navigator.clipboard.writeText(email); ev.target.textContent = "Copied"; }
catch { ev.target.textContent = email; }
setTimeout(close, 1200);
});
menu.querySelector("a[target]").addEventListener("click", () => setTimeout(close, 100));
document.body.appendChild(menu);
const r = a.getBoundingClientRect();
const left = Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - menu.offsetWidth - 12);
menu.style.left = Math.max(12, left) + "px";
menu.style.top = (r.bottom + window.scrollY + 8) + "px";
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
window.addEventListener("resize", close);
})();

/* Booking: Cal.com scheduling for Rachel (no Stripe payment at booking) */
(function () {
const RACHEL = {
book: "https://cal.com/jornada-rachel"
};
function btn(cls, href, text) {
const a = document.createElement("a");
a.className = "btn " + cls;
a.href = href; a.target = "_blank"; a.rel = "noopener";
a.textContent = text;
return a;
}
document.querySelectorAll(".offer a[data-offering]").forEach((inq) => {
const slug = inq.dataset.offering;
const isRachel = slug.indexOf("rachel-") === 0 && slug !== "rachel-retreat";
if (!isRachel) return;
const row = document.createElement("div");
row.className = "offer-actions";
inq.parentNode.insertBefore(row, inq);
row.appendChild(btn("btn-primary", RACHEL.book, "Book Online"));
row.appendChild(inq);
});
document.querySelectorAll('a[href="mailto:rachel@jornadaway.com"]').forEach((c) => {
if (c.closest(".offer, .contact-menu, footer")) return;
const b = btn(c.classList.contains("btn-primary") ? "btn-ghost" : "btn-primary", RACHEL.book, "Book Online");
b.style.marginLeft = "10px";
if (c.style.marginTop) b.style.marginTop = c.style.marginTop;
c.after(b);
});
})();

// Rewardful partner tracking (public key; safe to publish). Records visits from partner links like ?via=CODE.
(function (w, r) { w._rwq = r; w[r] = w[r] || function () { (w[r].q = w[r].q || []).push(arguments); }; })(window, "rewardful");
(function () {
  if (document.querySelector("script[data-rewardful]")) return;
  var s = document.createElement("script");
  s.async = true; s.src = "https://r.wdfl.co/rw.js"; s.setAttribute("data-rewardful", "8d872a");
  document.head.appendChild(s);
})();
