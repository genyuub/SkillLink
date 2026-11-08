// Builds the printable certificate. Pure (no React Native imports) so it can be unit-tested.
export interface CertificateData { holderName: string; fieldTitle: string; tilesCount: number; issuedAt: string; code: string; verifyUrl: string }

export const escapeHtml = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export const certificateDate = (iso: string) => new Date(iso).toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Manila" });

/** 842 x 595 px (A4 landscape at 72 dpi). Pass the same width/height to expo-print. */
export function certificateHtml(c: CertificateData): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @page { size: 842px 595px; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; width: 842px; height: 595px; font-family: Georgia, 'Times New Roman', serif; color: #14291f; background: #fff; }
  .frame { position: absolute; inset: 18px; border: 6px solid #1B5E3C; padding: 6px; }
  .inner { height: 100%; border: 1.5px solid #2D7A56; text-align: center; padding: 30px 50px; position: relative; }
  .brand { color: #1B5E3C; font: 800 20px/1 Arial, sans-serif; letter-spacing: 3px; }
  .tag { color: #5b7166; font: 12px Arial, sans-serif; margin-top: 4px; letter-spacing: 1px; }
  h1 { font-size: 40px; margin: 26px 0 6px; color: #0A2E1A; letter-spacing: 1px; }
  .sub { font: 15px Arial, sans-serif; color: #374151; }
  .name { font-size: 38px; margin: 14px 0 10px; color: #1B5E3C; border-bottom: 1.5px solid #cfe3d6; display: inline-block; padding: 0 28px 6px; }
  .text { font: 16px/1.5 Arial, sans-serif; color: #14291f; max-width: 600px; margin: 8px auto; }
  .field { font-weight: 700; color: #0A2E1A; }
  .foot { position: absolute; left: 50px; right: 50px; bottom: 26px; display: flex; justify-content: space-between; align-items: flex-end; font: 12px Arial, sans-serif; color: #5b7166; text-align: left; }
  .foot b { color: #14291f; }
  .small { font-size: 10px; color: #8a9a91; max-width: 330px; }
  </style></head><body><div class="frame"><div class="inner">
    <div class="brand">SKILLLINK</div><div class="tag">YOUR SKILLS. OUR FUTURE.</div>
    <h1>Certificate of Completion</h1>
    <div class="sub">This certifies that</div>
    <div class="name">${escapeHtml(c.holderName)}</div>
    <div class="text">has completed the <span class="field">${escapeHtml(c.fieldTitle)}</span> roadmap on SkillLink, finishing all ${Number(c.tilesCount)} skills and passing a quick knowledge check for each one.</div>
    <div class="foot">
      <div><div>Issued <b>${escapeHtml(certificateDate(c.issuedAt))}</b></div><div>Certificate code <b>${escapeHtml(c.code)}</b></div></div>
      <div class="small">Verify this certificate at<br><b>${escapeHtml(c.verifyUrl)}</b><br>A SkillLink certificate of completion; not an accredited qualification.</div>
    </div>
  </div></div></body></html>`;
}
