/* ===== EDIT HERE ===== */
const ORDER_API_URL = "PASTE_YOUR_WEB_APP_URL_HERE"; // from Google Apps Script deploy
const CONFIG = {
  brand: "Suree.pk",
  whatsapp: "+923304931665",          // country code + number, no + or spaces
  email: "officialsuree.pk@gmail.com",
  instagram: "https://instagram.com/suree.pk",
  plans: [                            // edit names, prices and features here
    { name: "Starter",  price: "PKR 15,000", feats: ["1-page website", "Mobile responsive", "Contact form", "1 revision"] },
    { name: "Business", price: "PKR 35,000", hot: true, feats: ["Up to 6 pages", "Custom animations", "SEO setup", "WhatsApp button", "3 revisions"] },
    { name: "Premium",  price: "PKR 75,000", feats: ["Unlimited pages", "Order or booking system", "Priority support", "Unlimited revisions"] }
  ]
};
/* ===================== */

const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "power3.out", DUR = 0.9; // one easing + duration used everywhere
const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;

/* fill config into page */
$$("[data-brand]").forEach(e => e.textContent = CONFIG.brand);
$$("[data-wa]").forEach(a => a.href = "https://api.whatsapp.com/send/?phone=%2B923304931665&text&type=phone_number&app_absent=0" + CONFIG.whatsapp);
$$("[data-mail]").forEach(a => a.href = "mailto:" + CONFIG.email);
$$("[data-ig]").forEach(a => a.href = CONFIG.instagram);
$("#yr").textContent = new Date().getFullYear();
$("#plans").innerHTML = CONFIG.plans.map(p => `<article class="plan${p.hot ? " hot" : ""}"><h3>${p.name}</h3><p class="price">${p.price}</p><ul>${p.feats.map(f => `<li>${f}</li>`).join("")}</ul><button class="btn mag" data-order="${p.name}">Order Now</button></article>`).join("");
$("#pkg").innerHTML = CONFIG.plans.map(p => `<option value="${p.name}">${p.name} - ${p.price}</option>`).join("");
const mq = $(".mq div"); mq.innerHTML += mq.innerHTML;

/* nav, menu, anchors */
const burger = $("#burger"), menu = $("#menu");
function toggleMenu(open) {
  menu.classList.toggle("open", open);
  burger.setAttribute("aria-expanded", open);
  menu.setAttribute("aria-hidden", !open);
}
burger.onclick = () => toggleMenu(!menu.classList.contains("open"));
let lenis;
const goTo = t => lenis ? lenis.scrollTo(t, { offset: -60 }) : $(t).scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
$$('a[href^="#"]').forEach(a => a.addEventListener("click", e => {
  const t = a.getAttribute("href"); if (t.length < 2 || !$(t)) return;
  e.preventDefault(); toggleMenu(false); goTo(t);
}));
$("#top").onclick = () => goTo("#home");
addEventListener("scroll", () => {
  $("#nav").classList.toggle("s", scrollY > 40);
  $("#prog").style.transform = `scaleX(${scrollY / (document.documentElement.scrollHeight - innerHeight || 1)})`;
}, { passive: true });

/* FAQ */
$$(".q button").forEach(b => b.onclick = () => {
  const a = b.nextElementSibling, open = b.getAttribute("aria-expanded") === "true";
  $$(".q button").forEach(x => { x.setAttribute("aria-expanded", "false"); x.nextElementSibling.style.maxHeight = 0; });
  if (!open) { b.setAttribute("aria-expanded", "true"); a.style.maxHeight = a.scrollHeight + "px"; }
});

/* testimonials slider */
let si = 0; const slides = $$("blockquote"), track = $(".track");
const slide = n => { si = (n + slides.length) % slides.length; track.style.transform = `translateX(-${si * 100}%)`; };
$("#next").onclick = () => slide(si + 1); $("#prev").onclick = () => slide(si - 1);
if (!reduce) setInterval(() => slide(si + 1), 6000);

/* modal + order form */
const ov = $("#ov"), form = $("#oform"), err = $("#err");
let lastFocus;
function show(id) { ["oform", "busy", "done"].forEach(x => $("#" + x).hidden = x !== id); }
function openModal(pkg) {
  lastFocus = document.activeElement; show("oform"); err.textContent = "";
  if (pkg) $("#pkg").value = pkg;
  ov.classList.add("open"); lenis && lenis.stop();
  if (window.gsap && !reduce) { gsap.fromTo(ov, { opacity: 0 }, { opacity: 1, duration: .5, ease: EASE }); gsap.fromTo("#modal", { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: DUR, ease: EASE }); }
  $("#on").focus();
}
function closeModal() {
  const end = () => { ov.classList.remove("open"); lenis && lenis.start(); lastFocus && lastFocus.focus(); };
  window.gsap && !reduce ? gsap.to(ov, { opacity: 0, duration: .4, ease: EASE, onComplete: end }) : end();
}
document.addEventListener("click", e => { const b = e.target.closest("[data-order]"); if (b) openModal(b.dataset.order); });
$("#close").onclick = $("#ok").onclick = closeModal;
ov.addEventListener("click", e => { if (e.target === ov) closeModal(); });
addEventListener("keydown", e => { if (e.key === "Escape" && ov.classList.contains("open")) closeModal(); });

const post = d => fetch(ORDER_API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(d) }).then(r => r.json());
const isMail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
form.addEventListener("submit", async e => {
  e.preventDefault();
  const p = CONFIG.plans.find(x => x.name === $("#pkg").value) || CONFIG.plans[0];
  const d = { name: $("#on").value.trim(), email: $("#oe").value.trim(), phone: $("#op").value.trim(), package: p.name, price: p.price, details: $("#od").value.trim(), refs: $("#or").value.trim(), company: $("#hp").value };
  if (d.name.length < 2) return err.textContent = "Please enter your full name.";
  if (!isMail(d.email)) return err.textContent = "Please enter a valid email address.";
  if (d.phone.replace(/\D/g, "").length < 10) return err.textContent = "Please enter a valid phone or WhatsApp number.";
  if (d.details.length < 10) return err.textContent = "Please describe what you need (at least 10 characters).";
  if (ORDER_API_URL.indexOf("http") !== 0) return err.textContent = "Order system is not connected yet. Paste your Web App URL in script.js.";
  err.textContent = ""; show("busy");
  try {
    const r = await post(d);
    if (!r.ok) throw new Error(r.error || "Failed");
    $("#oid").textContent = r.orderId; show("done"); form.reset();
    window.gsap && !reduce && gsap.from("#done > *", { y: 30, opacity: 0, stagger: .1, duration: DUR, ease: EASE });
  } catch (x) {
    show("oform"); err.textContent = "Could not send your order. Check your connection and try again, or contact us on WhatsApp.";
  }
});

/* track order */
$("#tform").addEventListener("submit", async e => {
  e.preventDefault();
  const out = $("#tres"), id = $("#tid").value.trim(), em = $("#tem").value.trim();
  if (!id || !isMail(em)) return out.textContent = "Enter your Order ID and the email you used.";
  if (ORDER_API_URL.indexOf("http") !== 0) return out.textContent = "Order system is not connected yet.";
  out.textContent = "Checking...";
  try {
    const r = await fetch(ORDER_API_URL + "?action=status&id=" + encodeURIComponent(id) + "&email=" + encodeURIComponent(em)).then(x => x.json());
    out.textContent = r.ok ? "Status: " + r.status : "No order found. Check your Order ID and email.";
  } catch (x) { out.textContent = "Could not check right now. Please try again."; }
});

/* free quote -> WhatsApp */
$("#qform").addEventListener("submit", e => {
  e.preventDefault();
  const n = $("#qn").value.trim(), m = $("#qm").value.trim(), em = $("#qe").value.trim();
  if (!n || !m) return;
  const t = `Hi ${CONFIG.brand}, I'm ${n}. ${m}${em ? " (Email: " + em + ")" : ""}`;
  window.open("https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent(t), "_blank");
});

/* ===== animations ===== */
function split(el) {
  el.setAttribute("aria-label", el.textContent.trim());
  el.innerHTML = el.textContent.trim().split(/\s+/).map(w => `<span class="w" aria-hidden="true"><span>${w}</span></span>`).join(" ");
  return $$(".w>span", el);
}
const loader = $("#loader");
if (!window.gsap || !window.ScrollTrigger || reduce) {
  loader.remove();
} else {
  gsap.registerPlugin(ScrollTrigger);
  if (window.Lenis) {
    lenis = new Lenis({ duration: 1.1 });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  }
  const hero = split($("[data-hero]"));
  gsap.set(hero, { yPercent: 115 }); gsap.set(".hero p,.hero .btn", { opacity: 0, y: 24 });
  gsap.timeline()
    .to("#loader .lg", { opacity: 1, duration: .6, ease: EASE })
    .to("#loader .bar i", { scaleX: 1, duration: 1.1, ease: "power1.inOut" }, "<")
    .to(loader, { yPercent: -100, duration: DUR, ease: "power3.inOut", onComplete: () => loader.remove() }, "+=.2")
    .to(hero, { yPercent: 0, duration: DUR, stagger: .08, ease: EASE }, "-=.4")
    .to(".hero p,.hero .btn", { opacity: 1, y: 0, duration: DUR, stagger: .1, ease: EASE }, "-=.5");

  gsap.to(".hero .bg", { yPercent: 12, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  $$("[data-split]").forEach(h => gsap.from(split(h), { yPercent: 110, duration: DUR, stagger: .07, ease: EASE, scrollTrigger: { trigger: h, start: "top 88%", once: true } }));
  $$("[data-rv]").forEach(el => gsap.from(el, { y: 40, opacity: 0, duration: DUR, ease: EASE, scrollTrigger: { trigger: el, start: "top 90%", once: true } }));
  $$("[data-st]").forEach(g => gsap.from(g.children, { y: 50, opacity: 0, duration: DUR, stagger: .12, ease: EASE, scrollTrigger: { trigger: g, start: "top 85%", once: true } }));
  $$("[data-count]").forEach(c => { const o = { v: 0 }; gsap.to(o, { v: +c.dataset.count, duration: 1.6, ease: EASE, onUpdate: () => c.textContent = Math.round(o.v), scrollTrigger: { trigger: c, start: "top 90%", once: true } }); });
  gsap.to(".tl .line", { scaleY: 1, ease: "none", scrollTrigger: { trigger: ".tl", start: "top 70%", end: "bottom 70%", scrub: true } });

  if (fine) {
    const fol = $("#fol"), cur = $("#cur");
    const fx = gsap.quickTo(fol, "x", { duration: .45, ease: EASE }), fy = gsap.quickTo(fol, "y", { duration: .45, ease: EASE });
    addEventListener("pointermove", e => { gsap.set(cur, { x: e.clientX, y: e.clientY }); fx(e.clientX); fy(e.clientY); });
    document.addEventListener("pointerover", e => fol.classList.toggle("v", !!e.target.closest("[data-cursor]")));
    $$(".mag").forEach(m => {
      const mx = gsap.quickTo(m, "x", { duration: .5, ease: EASE }), my = gsap.quickTo(m, "y", { duration: .5, ease: EASE });
      m.addEventListener("pointermove", e => { const r = m.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * .3); my((e.clientY - r.top - r.height / 2) * .3); });
      m.addEventListener("pointerleave", () => { mx(0); my(0); });
    });
  }
}