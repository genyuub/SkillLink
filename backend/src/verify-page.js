// Server-rendered public page that confirms whether a certificate code is genuine.
const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** @param {{code:string, holderName:string, fieldTitle:string, issuedAt:Date|string, tilesCount:number}|null} cert */
export function verifyPageHtml(cert, code, nonce) {
  const date = cert ? new Date(cert.issuedAt).toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Manila" }) : "";
  const body = cert
    ? `<div class="badge ok">✔ Valid certificate</div>
       <h1>${escapeHtml(cert.holderName)}</h1>
       <p>completed the <strong>${escapeHtml(cert.fieldTitle)}</strong> roadmap on SkillLink, finishing all ${Number(cert.tilesCount)} skills and passing a quick knowledge check for each.</p>
       <dl><dt>Issued</dt><dd>${escapeHtml(date)}</dd><dt>Certificate code</dt><dd>${escapeHtml(cert.code)}</dd></dl>
       <p class="note">This is a SkillLink certificate of completion. It is not an accredited qualification.</p>`
    : `<div class="badge bad">✖ Certificate not found</div>
       <h1>No certificate matches this code</h1>
       <p>Check the code for typos (it looks like <code>SL-CERT-XXXXXXXXXX</code>). If the code was copied from a certificate, that certificate may not be genuine.</p>
       <p class="note">Code checked: <code>${escapeHtml(String(code).slice(0, 40))}</code></p>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>SkillLink certificate check</title>
<style nonce="${nonce}">body{margin:0;font:16px/1.5 system-ui,sans-serif;background:#0A2E1A;color:#14291f;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:20px}
.card{background:#fff;border-radius:18px;padding:28px;max-width:520px;width:100%;box-shadow:0 10px 40px rgba(0,0,0,.3)}
.brand{color:#1B5E3C;font-weight:800;letter-spacing:.5px;margin-bottom:14px}
.badge{display:inline-block;padding:4px 14px;border-radius:99px;font-weight:700;font-size:14px;margin-bottom:10px}.ok{background:#e3f5ea;color:#1B5E3C}.bad{background:#fbe9e7;color:#b3261e}
h1{margin:6px 0 10px;font-size:26px}dl{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;background:#f4f8f5;padding:12px 16px;border-radius:12px}dt{color:#5b7166}dd{margin:0;font-weight:600}
.note{color:#5b7166;font-size:13px}code{background:#f4f8f5;padding:1px 6px;border-radius:6px}</style></head>
<body><div class="card"><div class="brand">SkillLink · Your Skills. Our Future.</div>${body}</div></body></html>`;
}
