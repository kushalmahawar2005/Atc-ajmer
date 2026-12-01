import { createRequire } from "node:module";
import fs from "node:fs";
const req = createRequire(import.meta.url);
const sharp = req("sharp");
const { PDFDocument } = await import("pdf-lib");
// Usage: node scripts/pdf-watermark.mjs <logo.png> <in.pdf> <out.pdf> [opacity]
const [,, logoPath, inPdf, outPdf, opacity = "0.08"] = process.argv;

// Crop logo art and turn baked-in white/checker background transparent
const { data, info } = await sharp(logoPath)
  .extract({ left: 200, top: 140, width: 870, height: 790 })
  .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < data.length; i += 4) {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (min > 185 && max - min < 25) data[i + 3] = 0;
}
const logo = await sharp(data, { raw: info }).resize(600).png({ palette: true, compressionLevel: 9 }).toBuffer();

const pdf = await PDFDocument.load(fs.readFileSync(inPdf), { ignoreEncryption: true });
const img = await pdf.embedPng(logo);
for (const page of pdf.getPages()) {
  const { width, height } = page.getSize();
  const w = Math.min(width, height) * 0.6;
  const h = w * (img.height / img.width);
  page.drawImage(img, { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h, opacity: +opacity });
}
fs.writeFileSync(outPdf, await pdf.save());
console.log("ok", pdf.getPageCount(), "pages");
