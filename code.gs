/**
 * ORDER SYSTEM BACKEND (Google Apps Script + Google Sheet)
 *
 * SETUP (beginner steps):
 * 1. Go to sheets.google.com and create a new blank Google Sheet. Name it "Suree Orders".
 * 2. In the sheet, click Extensions > Apps Script. Delete everything and paste this whole file. Click Save.
 * 3. Edit the CONFIG below (email, brand, WhatsApp, packages and prices).
 * 4. In the toolbar pick the function "setup" and click Run. Allow all permissions
 *    (Advanced > Go to project (unsafe) > Allow). This is normal for your own script.
 * 5. Click Deploy > New deployment > gear icon > Web app.
 *      Execute as: Me
 *      Who has access: Anyone
 *    Click Deploy and copy the Web app URL (ends with /exec).
 * 6. Paste that URL into ORDER_API_URL at the top of script.js.
 * 7. If you change this code later: Deploy > Manage deployments > Edit > Version: New version > Deploy.
 */

// ===== CONFIG =====
const OWNER_EMAIL = "suree.pk@gmail.com";
const BRAND_NAME = "Suree.pk";
const SHEET_NAME = "Orders";
const WHATSAPP_NUMBER = "923001234567";
const ID_PREFIX = "SUR";
// Prices here are the real ones used in emails (the website cannot change them).
const PACKAGES = { "Starter": "PKR 15,000", "Business": "PKR 35,000", "Premium": "PKR 75,000" };
// ==================

const HEADERS = ["Order ID", "Date", "Name", "Email", "Phone", "Package", "Price", "Details", "Status", "Token"];

function setup() { getSheet_(); MailApp.getRemainingDailyQuota(); }

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) { sh = ss.insertSheet(SHEET_NAME); }
  if (sh.getLastRow() === 0) { sh.appendRow(HEADERS); sh.setFrozenRows(1); }
  return sh;
}
function esc_(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").trim(); }
function clean_(s, max) { return esc_(String(s == null ? "" : s).slice(0, max)); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function webUrl_() { return ScriptApp.getService().getUrl(); }

// ---------- Customer submits an order ----------
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const d = JSON.parse(e.postData.contents);
    if (d.company) return json_({ ok: true, orderId: ID_PREFIX + "-0000" }); // honeypot: bots fill this
    const name = clean_(d.name, 80), email = String(d.email || "").trim().toLowerCase().slice(0, 120);
    const phone = clean_(d.phone, 30), pkg = clean_(d.package, 40), details = clean_(d.details, 2000), refs = clean_(d.refs, 500);
    if (name.length < 2 || !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email) || phone.replace(/\D/g, "").length < 10 || details.length < 10)
      return json_({ ok: false, error: "Invalid input" });
    const price = PACKAGES[d.package] || clean_(d.price, 40);

    const props = PropertiesService.getScriptProperties();
    const n = Number(props.getProperty("counter") || 1000) + 1;
    props.setProperty("counter", String(n));
    const id = ID_PREFIX + "-" + n;
    const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "").slice(0, 32);
    const full = details + (refs ? "\nReferences: " + refs : "");

    const sh = getSheet_();
    const row = sh.getLastRow() + 1;
    const range = sh.getRange(row, 1, 1, HEADERS.length);
    range.setNumberFormat("@"); // plain text: stops spreadsheet formula injection
    range.setValues([[id, new Date().toISOString(), name, email, phone, pkg, price, full, "Pending", token]]);

    const base = webUrl_() + "?id=" + id + "&token=" + token + "&action=";
    sendMail_(OWNER_EMAIL, "New order " + id + " - " + pkg + " (" + price + ")",
      "<h2 style='margin:0 0 16px;font-size:22px'>New order " + id + "</h2>" + table_([
        ["Customer", name], ["Email", email], ["Phone", phone], ["Package", pkg], ["Price", "<b>" + esc_(price) + "</b>"], ["Requirements", full.replace(/\n/g, "<br>")]
      ]) + "<p style='margin-top:24px'>" + btn_(base + "accept", "ACCEPT", true) + btn_(base + "decline", "DECLINE", false) + "</p>", email);
    sendMail_(email, "We received your order " + id,
      "<h2 style='margin:0 0 12px;font-size:22px'>Thank you, " + name + "!</h2><p>We received your order and will review it shortly. You will get another email once it is accepted or declined.</p>" +
      table_([["Order ID", "<b>" + id + "</b>"], ["Package", pkg], ["Price", esc_(price)]]) + "<p>You can track it on our website using your Order ID and this email address.</p>");
    return json_({ ok: true, orderId: id });
  } catch (err) {
    return json_({ ok: false, error: "Server error" });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

// ---------- Owner clicks Accept/Decline, or website checks status ----------
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === "status") return status_(p);
  if (p.action === "accept" || p.action === "decline") return decide_(p);
  return page_(BRAND_NAME, "The order system is running.");
}

function findRow_(id) {
  const sh = getSheet_(), data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) if (String(data[i][0]) === String(id)) return { sh: sh, row: i + 1, v: data[i] };
  return null;
}

function status_(p) {
  const r = findRow_(String(p.id || "").trim().toUpperCase());
  if (!r || String(r.v[3]).toLowerCase() !== String(p.email || "").trim().toLowerCase()) return json_({ ok: false });
  return json_({ ok: true, status: r.v[8] }); // never returns token or other data
}

function decide_(p) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const r = findRow_(p.id);
    if (!r || !p.token || String(r.v[9]) !== String(p.token)) return page_("Invalid link", "This link is not valid.");
    if (r.v[8] !== "Pending") return page_("Already processed", "Order " + esc_(r.v[0]) + " is already <b>" + esc_(r.v[8]) + "</b>. No changes were made.");
    const ok = p.action === "accept", id = r.v[0], name = r.v[2], email = r.v[3], pkg = r.v[5], price = r.v[6];
    r.sh.getRange(r.row, 9).setValue(ok ? "Accepted" : "Declined");
    const wa = "https://wa.me/" + WHATSAPP_NUMBER;
    if (ok) sendMail_(email, "Your order " + id + " is accepted",
      "<h2 style='margin:0 0 12px;font-size:22px'>Your order is accepted</h2><p>Hi " + name + ", great news! We have accepted your order.</p>" +
      table_([["Order ID", "<b>" + id + "</b>"], ["Package", pkg], ["Price", price]]) +
      "<p><b>Next steps</b></p><p>1. We will message you on WhatsApp to confirm details and payment.<br>2. We start with your design draft.<br>3. You review, we refine and launch.</p><p>" + btn_(wa, "Message us on WhatsApp", true) + "</p>");
    else sendMail_(email, "Your order " + id + " is declined",
      "<h2 style='margin:0 0 12px;font-size:22px'>Your order is declined</h2><p>Hi " + name + ", thank you for your interest. Unfortunately we are unable to take order <b>" + id + "</b> (" + pkg + ") at this time.</p><p>If you would like to discuss it, please contact us:<br>Email: " + OWNER_EMAIL + "<br>WhatsApp: +" + WHATSAPP_NUMBER + "</p>");
    return page_(ok ? "Order accepted" : "Order declined", "Order <b>" + esc_(id) + "</b> (" + esc_(name) + ") is now <b>" + (ok ? "Accepted" : "Declined") + "</b>. The customer has been emailed.");
  } catch (err) {
    return page_("Error", "Something went wrong. Please try again.");
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

// ---------- HTML helpers ----------
function page_(title, msg) {
  return HtmlService.createHtmlOutput(
    "<!DOCTYPE html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'><base target='_top'></head>" +
    "<body style='margin:0;background:#000;color:#fff;font-family:Arial,sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;box-sizing:border-box'>" +
    "<div style='max-width:480px'><div style='font-size:14px;color:#888;margin-bottom:24px'>" + BRAND_NAME + "</div>" +
    "<h1 style='font-size:40px;margin:0 0 16px;letter-spacing:-1px'>" + title + "</h1><p style='color:#E5E5E5;line-height:1.6'>" + msg + "</p></div></body></html>"
  ).setTitle(title + " | " + BRAND_NAME);
}
function btn_(url, label, solid) {
  return "<a href='" + url + "' style='display:inline-block;padding:16px 34px;margin:6px 8px 6px 0;font-weight:bold;text-decoration:none;border:2px solid #000;" + (solid ? "background:#000;color:#fff" : "background:#fff;color:#000") + "'>" + label + "</a>";
}
function table_(rows) {
  return "<table width='100%' cellpadding='0' cellspacing='0' style='border-collapse:collapse;margin:16px 0'>" + rows.map(function (r) {
    return "<tr><td style='padding:10px 0;border-top:1px solid #E5E5E5;color:#888;width:130px;vertical-align:top'>" + r[0] + "</td><td style='padding:10px 0;border-top:1px solid #E5E5E5'>" + r[1] + "</td></tr>";
  }).join("") + "</table>";
}
function sendMail_(to, subject, inner, replyTo) {
  const html = "<div style='background:#f2f2f2;padding:24px 12px;font-family:Arial,sans-serif'><div style='max-width:560px;margin:auto;background:#fff;border:1px solid #E5E5E5'>" +
    "<div style='background:#000;color:#fff;padding:22px 24px;font-size:22px;font-weight:bold'>" + BRAND_NAME + "</div>" +
    "<div style='padding:28px 24px;color:#000;font-size:15px;line-height:1.6'>" + inner + "</div>" +
    "<div style='padding:16px 24px;border-top:1px solid #E5E5E5;color:#888;font-size:12px'>" + BRAND_NAME + " | WhatsApp +" + WHATSAPP_NUMBER + " | " + OWNER_EMAIL + "</div></div></div>";
  const opt = { to: to, subject: subject, htmlBody: html, name: BRAND_NAME };
  if (replyTo) opt.replyTo = replyTo;
  MailApp.sendEmail(opt);
}