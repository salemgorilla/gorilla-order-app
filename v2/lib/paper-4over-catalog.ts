/**
 * 4OVER PAPER PRODUCTS — GENERATED from gorilla-lab/4over/products.json
 * (read from the shop's 4over account, 2026-12-15). Do not edit by hand:
 * change the JSON and regenerate, so the catalogue and the cost sheets
 * (lib/paper-4over-sheets.ts) can never disagree.
 *
 * Gabe, 2026-12-15: "add every product to the paper section". One standard
 * 4over spec per kind of product; `spec4over` is the exact 4over setup the
 * cost was read for, so the shop orders the same thing it priced.
 */
export type FourOverProductId =
  | "greeting-cards"
  | "postcards"
  | "flyers"
  | "brochures"
  | "presentation-folders"
  | "announcement-cards"
  | "booklets"
  | "bookmarks"
  | "door-hangers"
  | "envelopes"
  | "event-tickets"
  | "hang-tags"
  | "letterhead"
  | "magnets"
  | "menus"
  | "ncr-forms"
  | "notepads"
  | "social-cards"
  | "table-tents"
  | "trading-cards"
  | "calendars";
export type FourOverProduct = {
  id: FourOverProductId;
  label: string;
  singular: string;
  blurb: string;
  size: { label: string; widthInches: number; heightInches: number };
  stock: string;
  quantities: number[];
  /** The exact 4over product and options the cost was read for. Shop-facing. */
  spec4over: string;
  /** Shipping weight of the stock against 4over 14pt C2S (1). See lib/paper-shipping.ts. */
  shipStockFactor: number;
  /** Printed and blank on back (or inside) cost the same here. */
  blankBackSamePrice: boolean;
  /** Chip wording for printed / blank on the second side. */
  sideLabels: [string, string];
  /** Set when the product has one way of printing (no printed or blank choice). */
  sidesFixed?: string;
};
export const fourOverProducts: FourOverProduct[] = [
  {
    id: "greeting-cards",
    label: "Greeting Cards",
    singular: "Greeting Card",
    blurb: "Folded 5 x 7 in cards (7 x 10 flat), 14 pt, UV coated outside. Envelopes not included.",
    size: { label: "5\" x 7\" folded (7\" x 10\" flat)", widthInches: 7, heightInches: 10 },
    stock: "14pt UV Coated",
    quantities: [25, 50, 75, 100, 250, 500, 1000, 2500, 5000, 10000],
    spec4over: "4over Standard Greeting Cards: 7\" x 10\", 14PT C2S, 4/4, UV Coating Front Only, Score in Half, No Gift Card Slits, No Blank Envelopes, 4 business days",
    shipStockFactor: 1,
    blankBackSamePrice: true,
    sideLabels: ["Printed inside", "Blank inside"],
  },
  {
    id: "postcards",
    label: "Postcards",
    singular: "Postcard",
    blurb: "4 x 6 in postcards, 14 pt, UV coated on the front.",
    size: { label: "4\" x 6\"", widthInches: 4, heightInches: 6 },
    stock: "14pt UV Coated",
    quantities: [25, 50, 75, 100, 250, 500, 1000, 2500, 5000, 7500, 10000, 15000, 20000, 25000, 30000, 35000, 40000, 45000, 50000, 55000, 60000, 65000, 70000, 75000, 80000, 85000, 90000, 95000, 100000],
    spec4over: "4over 14pt Postcards: 4\" x 6\", Rectangle, 14PT C2S, 4/4, UV Coating Front Only, No Scoring, No Bundling, 4 business days",
    shipStockFactor: 1,
    blankBackSamePrice: true,
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "flyers",
    label: "Flyers",
    singular: "Flyer",
    blurb: "Flat 8.5 x 11 in flyers on 100 lb gloss text, full color both sides.",
    size: { label: "8.5\" x 11\"", widthInches: 8.5, heightInches: 11 },
    stock: "100lb Gloss Text",
    quantities: [100, 250, 500, 1000, 2000, 2500, 3000, 4000, 5000, 6000, 7000, 7500, 8000, 9000, 10000, 15000, 20000, 25000, 30000, 35000, 40000, 45000, 50000, 55000, 60000, 65000, 70000, 75000, 80000, 85000, 90000, 95000, 100000],
    spec4over: "4over Flat Flyers & Brochures: 8.5\" x 11\", 100LB Gloss Book, 4/4, Aqueous Coating, FLAT - No Folding, 4 business days",
    shipStockFactor: 0.5,
    blankBackSamePrice: true,
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "brochures",
    label: "Trifold Brochures",
    singular: "Trifold Brochure",
    blurb: "8.5 x 11 in, folded in three, 100 lb gloss text, full color both sides. Folding included.",
    size: { label: "8.5\" x 11\" (folds to 3.67\" x 8.5\")", widthInches: 8.5, heightInches: 11 },
    stock: "100lb Gloss Text",
    quantities: [100, 250, 500, 1000, 2000, 2500, 3000, 4000, 5000, 6000, 7000, 7500, 8000, 9000, 10000, 15000, 20000, 25000, 30000, 35000, 40000, 45000, 50000, 55000, 60000, 65000, 70000, 75000, 80000, 85000, 90000, 95000, 100000],
    spec4over: "4over Tri-Fold Brochures: 8.5\" x 11\", 100LB Gloss Book, 4/4, Aqueous Coating, Tri-Fold / Letter Fold, 4 business days",
    shipStockFactor: 0.5,
    blankBackSamePrice: true,
    sideLabels: ["Printed both sides", "Printed outside only"],
  },
  {
    id: "presentation-folders",
    label: "Presentation Folders",
    singular: "Presentation Folder",
    blurb: "9 x 12 in folders with two pockets and a business card slit, 14 pt, UV coated outside.",
    size: { label: "9\" x 12\"", widthInches: 9, heightInches: 12 },
    stock: "14pt UV Coated",
    quantities: [250, 500, 1000, 2500, 5000, 10000, 15000, 20000, 25000],
    spec4over: "4over 9x12 Presentation Folder: 9\" x 12\", 14PT C2S, 4/0, UV on 4-color side, 2 Pockets, Business Card Slit On Right (Back) Pocket - Horizontal, No CD Slit, 4 business days",
    shipStockFactor: 2.6,
    blankBackSamePrice: false,
    sidesFixed: "Printed outside, blank inside",
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "announcement-cards",
    label: "Announcement Cards",
    singular: "Announcement Card",
    blurb: "Flat 5 x 7 in cards for invitations and announcements, 14 pt uncoated (easy to write on). Envelopes not included.",
    size: { label: "5\" x 7\"", widthInches: 5, heightInches: 7 },
    stock: "14pt Uncoated",
    quantities: [100, 250, 500, 1000, 2500, 5000, 10000],
    spec4over: "4over Standard Announcement Cards: 5\" x 7\", Rectangle, 14PT Uncoated, 4/4, No Coating, No Blank Envelopes, 4 business days",
    shipStockFactor: 1,
    blankBackSamePrice: true,
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "booklets",
    label: "Booklets",
    singular: "Booklet",
    blurb: "5.5 x 8.5 in saddle-stitched booklets, 16 pages on 100 lb gloss text, full color throughout.",
    size: { label: "5.5\" x 8.5\", 16 pages", widthInches: 5.5, heightInches: 8.5 },
    stock: "100lb Gloss Text, self cover",
    quantities: [250, 500, 1000, 2500, 5000, 10000, 15000, 20000, 25000],
    spec4over: "4over Gloss Booklets: 5.5\" x 8.5\" - 16 page, 100LB Gloss Book (cover 100LB Gloss Book), 4/4, Aqueous Coating, Long Edge, Saddle Stitch, 4 business days",
    shipStockFactor: 4,
    blankBackSamePrice: false,
    sidesFixed: "Full color on every page",
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "bookmarks",
    label: "Bookmarks",
    singular: "Bookmark",
    blurb: "2 x 7 in bookmarks, 14 pt, UV coated, full color both sides.",
    size: { label: "2\" x 7\"", widthInches: 2, heightInches: 7 },
    stock: "14pt UV Coated",
    quantities: [100, 250, 500, 1000, 2500, 5000, 10000, 15000, 20000, 25000, 30000, 35000, 40000, 45000, 50000, 55000, 60000, 65000, 70000, 75000, 80000, 85000, 90000, 95000, 100000],
    spec4over: "4over 2x7 Bookmarks: 2\" x 7\", 14PT C2S, 4/4, UV on 4-color side, No Drill Hole, 4 business days",
    shipStockFactor: 1,
    blankBackSamePrice: true,
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "door-hangers",
    label: "Door Hangers",
    singular: "Door Hanger",
    blurb: "3.5 x 8.5 in door hangers with the standard hole cut, 14 pt, UV coated both sides.",
    size: { label: "3.5\" x 8.5\"", widthInches: 3.5, heightInches: 8.5 },
    stock: "14pt UV Coated",
    quantities: [250, 500, 1000, 2500, 5000, 10000, 15000, 20000, 25000],
    spec4over: "4over Standard Door Hangers: 3.5\" x 8.5\", 14PT C2S, 4/4, UV on 4-color side, Regular Door Hangers, Standard Die Cut, 4 business days",
    shipStockFactor: 1,
    blankBackSamePrice: true,
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "envelopes",
    label: "Envelopes",
    singular: "Envelope",
    blurb: "#10 business envelopes (4.125 x 9.5 in), 70 lb premium opaque, full color on the front, no window.",
    size: { label: "#10 (4.125\" x 9.5\")", widthInches: 4.125, heightInches: 9.5 },
    stock: "70lb Premium Opaque",
    quantities: [250, 500, 1000, 2500, 5000, 10000, 15000, 20000, 25000],
    spec4over: "4over Offset Envelopes: 4.125\" x 9.5\", 70LB Premium Opaque, 4/0, No Coating, No Window, 4 business days",
    shipStockFactor: 0.75,
    blankBackSamePrice: false,
    sidesFixed: "Printed on the front",
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "event-tickets",
    label: "Event Tickets",
    singular: "Event Ticket",
    blurb: "2 x 5.5 in tickets with a tear-off stub (perforated 1.5 in from the right), 16 pt, UV coated. Not numbered.",
    size: { label: "2\" x 5.5\"", widthInches: 2, heightInches: 5.5 },
    stock: "16pt UV Coated",
    quantities: [100, 250, 500, 1000, 2500],
    spec4over: "4over Standard Event Tickets: 2\" x 5.5\", 16PT C2S, 4/4, UV on 4-color side, Perforation 1.5\" from Right, No Numbering, 4 business days",
    shipStockFactor: 1.14,
    blankBackSamePrice: true,
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "hang-tags",
    label: "Hang Tags",
    singular: "Hang Tag",
    blurb: "2 x 3.5 in tags with a 1/8 in drilled hole, 14 pt, aqueous coated, full color both sides. String not included.",
    size: { label: "2\" x 3.5\"", widthInches: 2, heightInches: 3.5 },
    stock: "14pt Aqueous Coated",
    quantities: [250, 500, 1000, 2500, 5000, 7500, 10000, 15000, 20000, 25000],
    spec4over: "4over Standard Hang Tags: 2\" x 3.5\", Rectangle, 14PT C2S, 4/4, Aqueous Coating, Standard Drill Hole 1/8\", 4 business days. Note: 4over lists 7,500 cheaper than 5,000; kept as shown.",
    shipStockFactor: 1,
    blankBackSamePrice: true,
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "letterhead",
    label: "Letterhead",
    singular: "Letterhead",
    blurb: "8.5 x 11 in letterhead on 70 lb premium opaque, full color on the front.",
    size: { label: "8.5\" x 11\"", widthInches: 8.5, heightInches: 11 },
    stock: "70lb Premium Opaque",
    quantities: [250, 500, 1000, 2500, 5000, 10000, 15000, 20000, 25000],
    spec4over: "4over Premium Opaque Letterheads: 8.5\" x 11\", Offset, 70LB Premium Opaque, 4/0, No Coating, FLAT - No Folding, No Blank Envelopes, No second blank sheets, 4 business days",
    shipStockFactor: 0.36,
    blankBackSamePrice: false,
    sidesFixed: "Printed on the front",
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "magnets",
    label: "Magnets",
    singular: "Magnet",
    blurb: "Business card size magnets (2 x 3.5 in), 17 pt magnet, full color, UV coated front.",
    size: { label: "2\" x 3.5\"", widthInches: 2, heightInches: 3.5 },
    stock: "17pt Magnet",
    quantities: [250, 500, 1000, 2000, 5000],
    spec4over: "4over Standard Magnets (UV Coating): 2\" x 3.5\" (US Standard), Rectangle, 17PT Magnet, 4/0, UV Coating Front Only, 4 business days",
    shipStockFactor: 2.5,
    blankBackSamePrice: false,
    sidesFixed: "Printed on the front",
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "menus",
    label: "Menus",
    singular: "Menu",
    blurb: "Flat 8.5 x 11 in menus on 100 lb gloss cover, UV coated both sides (wipes clean).",
    size: { label: "8.5\" x 11\"", widthInches: 8.5, heightInches: 11 },
    stock: "100lb Gloss Cover, UV coated",
    quantities: [500, 1000, 2000, 2500, 3000, 4000, 5000, 6000, 7000, 7500, 8000, 9000, 10000, 15000, 20000, 25000],
    spec4over: "4over Common Menus: 8.5\" x 11\", 100LB Gloss Cover, 4/4, UV on 4-color side, FLAT - No Folding, No Scoring and Folding, 4 business days",
    shipStockFactor: 0.9,
    blankBackSamePrice: true,
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "ncr-forms",
    label: "Carbonless Forms (2-part)",
    singular: "2-part Form",
    blurb: "8.5 x 11 in 2-part carbonless (NCR) forms, black ink on the front, loose sets, not numbered.",
    size: { label: "8.5\" x 11\"", widthInches: 8.5, heightInches: 11 },
    stock: "20lb 2-part carbonless",
    quantities: [100, 250, 500, 1000],
    spec4over: "4over 2-Part NCR Forms w/ Variable Numbering: 8.5\" x 11\", 20LB-2 Part, 1/0, No Coating, No Numbering, 4 business days (run size = sets)",
    shipStockFactor: 0.52,
    blankBackSamePrice: false,
    sidesFixed: "Black ink on the front",
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "notepads",
    label: "Notepads",
    singular: "Notepad",
    blurb: "4.25 x 5.5 in notepads, 50 sheets each on 60 lb premium opaque, full color on the front of each sheet.",
    size: { label: "4.25\" x 5.5\", 50 sheets", widthInches: 4.25, heightInches: 5.5 },
    stock: "60lb Premium Opaque",
    quantities: [50, 100, 250, 500, 1000],
    spec4over: "4over Premium Opaque Notepads: 4.25\" x 5.5\", 60LB Premium Opaque, 4/0, No Coating, 50 Sheets per pad, 4 business days (run size = pads)",
    shipStockFactor: 17,
    blankBackSamePrice: false,
    sidesFixed: "Printed on the front of each sheet",
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "social-cards",
    label: "Clear Social Cards",
    singular: "Social Card",
    blurb: "2.5 x 2.5 in clear plastic cards with rounded corners, full color on the front. Good for social handles and QR codes.",
    size: { label: "2.5\" x 2.5\"", widthInches: 2.5, heightInches: 2.5 },
    stock: "20pt Clear Plastic",
    quantities: [100, 250, 500, 1000, 2500, 5000],
    spec4over: "4over 2.5x2.5 Social Cards: 2.5\" x 2.5\", Rounded 4 Corners, Rounded 1/8\", 20PT-Clear Plastic, 4/0, No Coating, 4 business days",
    shipStockFactor: 1.6,
    blankBackSamePrice: false,
    sidesFixed: "Printed on the front",
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "table-tents",
    label: "Table Tents",
    singular: "Table Tent",
    blurb: "4 x 6 in table tents, 14 pt, UV coated, printed on the outside.",
    size: { label: "4\" x 6\"", widthInches: 4, heightInches: 6 },
    stock: "14pt UV Coated",
    quantities: [250, 500, 1000, 2500, 5000, 10000, 15000, 20000, 25000],
    spec4over: "4over 4x6 Table Tent: 4\" x 6\", 14PT C2S, 4/0, UV on 4-color side, 4 business days",
    shipStockFactor: 2.2,
    blankBackSamePrice: false,
    sidesFixed: "Printed on the outside",
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "trading-cards",
    label: "Trading Cards",
    singular: "Trading Card",
    blurb: "2.5 x 3.5 in trading cards, 14 pt, UV coated, full color both sides.",
    size: { label: "2.5\" x 3.5\"", widthInches: 2.5, heightInches: 3.5 },
    stock: "14pt UV Coated",
    quantities: [25, 50, 75, 100, 250, 500, 1000, 2500, 5000, 10000, 15000, 20000, 25000],
    spec4over: "4over 14pt Trading Cards: 2.5\" x 3.5\", 14PT C2S, 4/4, UV on 4-color side, 4 business days",
    shipStockFactor: 1,
    blankBackSamePrice: true,
    sideLabels: ["Printed on back", "Blank on back"],
  },
  {
    id: "calendars",
    label: "Wall Calendars",
    singular: "Wall Calendar",
    blurb: "8.5 x 11 in wall calendars, 24 pages (14 pt cover, 100 lb gloss inside), saddle stitched with a hanging hole.",
    size: { label: "8.5\" x 11\", 24 pages", widthInches: 8.5, heightInches: 11 },
    stock: "100lb Gloss Text, 14pt cover",
    quantities: [100, 250, 500, 1000, 2500, 5000, 10000, 15000, 20000, 25000],
    spec4over: "4over 8.5x11 Calendars: 8.5\" x 11\" - 24 page, 100LB Gloss Book, cover 14PT C2S, 4/4, UV Coating Front Only, Standard Drill Hole 7/16\", Saddle Stitch, Short Edge, 4 business days",
    shipStockFactor: 7,
    blankBackSamePrice: false,
    sidesFixed: "Full color on every page",
    sideLabels: ["Printed on back", "Blank on back"],
  },
];
