import { createRequire } from "node:module";
import fs from "node:fs";
const req = createRequire(import.meta.url);
const sharp = req("sharp");
const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
// Usage: node scripts/pdf-cover.mjs <logo.png> <in.pdf> <out.pdf> ["Title"] ["Subtitle"]
const [,, logoPath, inPdf, outPdf, title = "RAS Pre Exam", subtitle = "Scheme & Syllabus"] = process.argv;

// Full logo (torch + ATC + tagline), white/checker bg -> transparent
const { data, info } = await sharp(logoPath)
  .extract({ left: 200, top: 140, width: 870, height: 790 })
  .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < data.length; i += 4) {
  const r = data[i], g = data[i+1], b = data[i+2];
  const mx = Math.max(r,g,b), mn = Math.min(r,g,b);
  if (mn > 185 && mx - mn < 25) data[i+3] = 0;
}
const logo = await sharp(data, { raw: info }).resize(900).png({ compressionLevel: 9 }).toBuffer();

const src = await PDFDocument.load(fs.readFileSync(inPdf), { ignoreEncryption: true });
const { width: W, height: H } = src.getPage(0).getSize();
const page = src.insertPage(0, [W, H]);
const img = await src.embedPng(logo);
const bold = await src.embedFont(StandardFonts.HelveticaBold);
const reg = await src.embedFont(StandardFonts.Helvetica);
const navy = rgb(0.03, 0.22, 0.32), orange = rgb(0.94, 0.53, 0.2), grey = rgb(0.3, 0.33, 0.37);

// Frame
const m = 28;
page.drawRectangle({ x: m, y: m, width: W - 2*m, height: H - 2*m, borderColor: navy, borderWidth: 2 });
page.drawRectangle({ x: m+6, y: m+6, width: W - 2*m - 12, height: H - 2*m - 12, borderColor: orange, borderWidth: 0.8 });

const center = (t, f, s, y, c) => page.drawText(t, { x: (W - f.widthOfTextAtSize(t, s)) / 2, y, size: s, font: f, color: c });

// Logo
const lw = W * 0.42, lh = lw * img.height / img.width;
let y = H - 75 - lh;
page.drawImage(img, { x: (W - lw) / 2, y, width: lw, height: lh });

// Institute name
y -= 52; center("ATC AJMER", bold, 34, y, navy);
y -= 22; center("RAS  |  IAS  |  Rajasthan Competitive Exams", reg, 12, y, grey);
y -= 28; page.drawRectangle({ x: W/2 - 60, y, width: 120, height: 2.5, color: orange });

// Document title
y -= 46; center(title, bold, 22, y, orange);
y -= 26; center(subtitle, bold, 18, y, navy);

// Contact card
const cw = W - 2*m - 70, ch = 150, cx = (W - cw) / 2, cy = m + 48;
page.drawRectangle({ x: cx, y: cy, width: cw, height: ch, color: rgb(0.96, 0.97, 0.98), borderColor: navy, borderWidth: 1 });
page.drawRectangle({ x: cx, y: cy + ch - 28, width: cw, height: 28, color: navy });
center("CONTACT US", bold, 12, cy + ch - 19, rgb(1,1,1));
let ty = cy + ch - 52;
const line = (label, val) => {
  const s = 11, lt = label + "  ", total = bold.widthOfTextAtSize(lt, s) + reg.widthOfTextAtSize(val, s);
  const x = (W - total) / 2;
  page.drawText(lt, { x, y: ty, size: s, font: bold, color: orange });
  page.drawText(val, { x: x + bold.widthOfTextAtSize(lt, s), y: ty, size: s, font: reg, color: navy });
  ty -= 21;
};
line("Address:", "131/10B, 1st Floor, Vijay Sadan, Ajmer Hospital Street,");
center("Civil Lines, Ajmer (Rajasthan) - 305001", reg, 11, ty, navy); ty -= 21;
line("Phone:", "+91 94609 71727,  +91 63505 56400");
line("Website:", "www.atcajmer.com");
line("Email:", "atcajmer2019@gmail.com");

fs.writeFileSync(outPdf, await src.save());
console.log("ok", src.getPageCount(), "pages", W, H);
