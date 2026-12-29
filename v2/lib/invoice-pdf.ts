/**
 * The PDF invoice for a shop order, drawn from the stored record and nothing
 * else — so the PDF, the production page and the total that was charged are
 * one set of numbers (lib/shop-orders.ts).
 *
 * pdf-lib with the built-in Helvetica: no font files to ship, and WinAnsi
 * covers everything a quote holds once smart quotes and the like are folded
 * to plain Latin-1 (pdfText below). A character the font cannot draw throws in
 * pdf-lib, and an invoice that fails on a customer's emoji is worse than one
 * that prints "?".
 */

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

import { SHOP } from "./shop";
import { formatMoney, statusLabel, type ShopOrderRecord } from "./shop-orders";

/** Folds text to what Helvetica (WinAnsi) can draw. */
export function pdfText(value: string): string {
  return value
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/×/g, "x")
    // Latin-1 (accents, the middle dot) is in WinAnsi; anything past it is not.
    .replace(/[^\x20-\x7E\u00A0-\u00FF\n]/g, "?");
}

/** Splits text into lines no wider than `width` at `size`. */
export function wrapText(value: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];

  for (const paragraph of pdfText(value).split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= width || !line) {
        line = candidate;
      } else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }

  return out;
}

const INK = rgb(0.1, 0.1, 0.1);
const MUTED = rgb(0.4, 0.4, 0.4);
const RULE = rgb(0.8, 0.8, 0.8);

export async function renderInvoicePdf(
  record: ShopOrderRecord,
  options: { printedAt?: Date } = {}
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Invoice ${record.id}`);
  doc.setAuthor(SHOP.name);
  doc.setCreator("labs.gorillasalem.com");

  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const margin = 48;
  const pageWidth = 612; // US Letter
  const pageHeight = 792;
  const right = pageWidth - margin;

  let page: PDFPage = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const newPageIfNeeded = (needed: number) => {
    if (y - needed < margin) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  const draw = (
    value: string,
    x: number,
    opts: { font?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; alignRight?: boolean } = {}
  ) => {
    const font = opts.font ?? regular;
    const size = opts.size ?? 10;
    const safe = pdfText(value);
    const drawX = opts.alignRight ? x - font.widthOfTextAtSize(safe, size) : x;
    page.drawText(safe, { x: drawX, y, size, font, color: opts.color ?? INK });
  };

  // Header: shop on the left, invoice facts on the right.
  draw(SHOP.name, margin, { font: bold, size: 18 });
  draw("INVOICE", right, { font: bold, size: 18, alignRight: true });
  y -= 16;
  draw(`${SHOP.street}, ${SHOP.city}, ${SHOP.stateCode}`, margin, { color: MUTED });
  draw(record.id, right, { alignRight: true });
  y -= 13;
  draw(SHOP.email, margin, { color: MUTED });
  draw(`Date: ${record.createdAt.slice(0, 10)}`, right, { alignRight: true });
  y -= 13;
  const paid = record.payment?.paidAt
    ? `Paid ${record.payment.paidAt.slice(0, 10)}`
    : statusLabel(record.status);
  draw(paid, right, { alignRight: true, font: bold });
  y -= 28;

  // Bill to / delivery.
  draw("Bill to", margin, { font: bold });
  draw("Delivery", 330, { font: bold });
  y -= 14;
  const billTo = [
    record.customer.name,
    record.customer.company,
    record.customer.email,
    record.customer.phone,
  ].filter(Boolean);
  const delivery = [
    record.delivery.method === "Ship"
      ? `Ship to ZIP ${record.delivery.zip}${record.delivery.shipMethod ? ` (${record.delivery.shipMethod})` : ""}`
      : `Pickup at ${SHOP.street}, ${SHOP.city}`,
    record.delivery.needBy ? `Needed by ${record.delivery.needBy}` : "",
  ].filter(Boolean);
  for (let i = 0; i < Math.max(billTo.length, delivery.length); i += 1) {
    if (billTo[i]) draw(billTo[i], margin);
    if (delivery[i]) draw(delivery[i], 330);
    y -= 13;
  }
  y -= 14;

  // Line table.
  const colQty = 380;
  const colUnit = 470;
  const descWidth = colQty - margin - 50;

  const rule = () => {
    page.drawLine({
      start: { x: margin, y: y + 4 },
      end: { x: right, y: y + 4 },
      thickness: 0.5,
      color: RULE,
    });
  };

  draw("Description", margin, { font: bold });
  draw("Qty", colQty, { font: bold, alignRight: true });
  draw("Unit", colUnit, { font: bold, alignRight: true });
  draw("Amount", right, { font: bold, alignRight: true });
  y -= 6;
  rule();
  y -= 12;

  for (const line of record.lines) {
    const wrapped = wrapText(line.description, regular, 9.5, descWidth);
    newPageIfNeeded(wrapped.length * 12 + 10);

    wrapped.forEach((part, index) => {
      draw(part, margin, { size: 9.5, font: index === 0 ? bold : regular });
      if (index === 0) {
        draw(String(line.quantity), colQty, { alignRight: true, size: 9.5 });
        draw(
          line.kind === "goods" && line.quantity !== 1
            ? `$${line.unitPrice.toFixed(line.unitPrice < 1 ? 4 : 2)}`
            : formatMoney(line.unitPrice),
          colUnit,
          { alignRight: true, size: 9.5 }
        );
        draw(formatMoney(line.amount), right, { alignRight: true, size: 9.5 });
      }
      y -= 12;
    });
    y -= 4;
    rule();
    y -= 10;
  }

  // Totals.
  newPageIfNeeded(80);
  y -= 4;
  const totalRow = (label: string, value: string, strong = false) => {
    draw(label, colUnit, { alignRight: true, font: strong ? bold : regular });
    draw(value, right, { alignRight: true, font: strong ? bold : regular });
    y -= 15;
  };
  totalRow("Subtotal", formatMoney(record.totals.subtotal));
  if (record.totals.taxRatePercent !== null) {
    totalRow(`MA sales tax (${record.totals.taxRatePercent}%)`, formatMoney(record.totals.tax));
  }
  totalRow("Total", formatMoney(record.totals.total), true);
  if (record.payment?.paidAt && record.payment.amount !== null) {
    totalRow("Paid", `-${formatMoney(record.payment.amount)}`);
    totalRow(
      "Balance due",
      formatMoney(Math.max(0, Math.round((record.totals.total - record.payment.amount) * 100) / 100)),
      true
    );
  }

  y -= 20;
  newPageIfNeeded(30);
  draw(`Thank you. Questions: ${SHOP.email}`, margin, { color: MUTED, size: 9 });

  const printedAt = options.printedAt ?? new Date();
  doc.setCreationDate(printedAt);
  doc.setModificationDate(printedAt);

  return doc.save();
}
