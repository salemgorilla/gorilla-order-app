import { liveFor } from "./sanmar-live";

/**
 * WHICH BLANKS THE SHOP OFFERS, WHO SELLS THEM, AND WHO IS ASKED FIRST.
 *
 * SERVER ONLY: garmentCosts() reads what the shop pays. Nothing the browser
 * loads may import this file (tests/garment-suppliers.test.ts).
 *
 * Gabe, 2026-12-29: "for now let's just use sanmar for all garment
 * purchasing", then "Let's have sanmar be the first choice and next s&s". So:
 *
 *   1. SanMar's price, whenever SanMar has one for that style, color and size.
 *   2. S&S's, when it does not.
 *   3. Neither: no price. The page says "We'll confirm your price"
 *      (lib/garment-cost.ts).
 *
 * garmentCost() below is the only place that order is written down. The
 * catalogue prices from it, and the production note tells the shop who to buy
 * from with it, so the two cannot disagree.
 *
 * -- THE COSTS ARE NOT IN THIS FILE, ON PURPOSE ----------------------------
 * Cost is staff-only, and code gets read by more people than staff. The
 * figures are in one private setting, GARMENT_COSTS (see .env.local.example):
 *
 *   {"readOn":"YYYY-MM-DD","styles":{"39":{
 *      "sanmar":{"light":[S to XL, 2XL, 3XL and up],"color":[...]},
 *      "ss":{...}}}}
 *
 * The first figure covers every size up to XL, then one a size; the last one
 * covers every bigger size. Never put a real one in the code, a test, a
 * comment or a pull request.
 *
 * They are what the shop's own accounts show, at REGULAR prices. SanMar moves
 * those once or twice a year; its sale prices change every Monday and
 * Wednesday, and a list only as fresh as its date would go on quoting a sale
 * after it had ended.
 *
 * SanMar's live service (lib/sanmar-live.ts) takes over the cost, and adds
 * the stock to the staff note, once it is switched on. The setting stays: it prices whenever
 * the service is down, and a live price far from it is not believed.
 *
 * SanMar stops a color: set its two SanMar fields below to null and S&S's
 * price takes over.
 */
export type SupplierId = "sanmar" | "ss";

/** Colors that cost the same share a group. */
export type CostGroup = "light" | "color" | "neon";
export type SupplierCosts = Partial<Record<CostGroup, number[]>>;
export type StyleCosts = Partial<Record<SupplierId, SupplierCosts>>;
export type GarmentCosts = { readOn: string; styles: Record<string, StyleCosts> };

export type ListedColor = {
  /** The name the app shows, which is what every order so far was placed under. */
  name: string;
  /** SanMar's name for it and its code, for ordering. Null: SanMar has not got it. */
  sanmar: { name: string; code: string } | null;
  hex: string;
  group: CostGroup;
  sizes: string[];
  /** Photo and swatch numbers on S&S's image host. The print zones in
   *  lib/garment-zones.ts are measured on these photos, so they stay. */
  photo: number | null;
  swatch: number | null;
};

export type ListedStyle = {
  /** The app's own key. Orders, print zones and the color ranking use it. */
  catalogStyle: string;
  brandName: string;
  /** The maker's style number, which both suppliers sell it under. */
  styleName: string;
  /** SanMar's own number, where it adds a prefix. */
  sanmarStyle: string;
  colors: ListedColor[];
};

const SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];

/** name, SanMar's name, SanMar's code, hex, cost group, sizes, photo, swatch */
type Row = [
  string,
  string | null,
  string | null,
  string,
  CostGroup,
  string,
  (number | null)?,
  (number | null)?,
];

const colors = (rows: Row[]): ListedColor[] =>
  rows.map(([name, sanmarName, code, hex, group, run, photo = null, swatch = null]) => {
    const [first, last] = run.split("-");
    return {
      name,
      sanmar: sanmarName && code ? { name: sanmarName, code } : null,
      hex,
      group,
      sizes: SIZES.slice(SIZES.indexOf(first), SIZES.indexOf(last) + 1),
      photo,
      swatch,
    };
  });

/** Colors and sizes as both sites listed them on 2026-12-29. */
export const GARMENT_STYLES: ListedStyle[] = [
  {
    catalogStyle: "39",
    brandName: "Gildan",
    styleName: "2000",
    sanmarStyle: "2000",
    colors: colors([
      ["Antique Cherry Red", "Antique Cherry Red", "AntqChryRd", "#971B2F", "color", "S-3XL", 33287, 34000],
      ["Antique Irish Green", "Antique Irish Green", "AntqIrshGn", "#00843D", "color", "S-3XL", 33284, 34001],
      ["Antique Royal", "Antique Royal", "AntqRoyal", "#003087", "color", "S-3XL", 33286, 34002],
      ["Ash", "Ash", "Ash", "#C8C9C7", "color", "S-5XL", 17072, 34003],
      ["Azalea", "Azalea", "Azalea", "#DD74A1", "color", "S-3XL", 17074, 34004],
      ["Black", "Black", "Black", "#25282A", "color", "S-5XL", 17075, 34005],
      ["Blue Dusk", "Blue Dusk", "BlueDusk", "#253746", "color", "S-3XL", 17076, 34006],
      ["Cardinal Red", "Cardinal Red", "CardinalRd", "#8A1538", "color", "S-5XL", 17077, 34007],
      ["Carolina Blue", "Carolina Blue", "CarolinaBl", "#7BA4DB", "color", "S-5XL", 17078, 34008],
      ["Charcoal", "Charcoal", "Charcoal", "#66676C", "color", "S-5XL", 29996, 34009],
      ["Cherry Red", "Cherry Red", "CherryRed", "#AC2B37", "color", "S-5XL", 17081, 34010],
      ["Cornsilk", "Cornsilk", "Cornsilk", "#F0EC74", "color", "S-3XL", 42436, 34011],
      ["Daisy", "Daisy", "Daisy", "#FED141", "color", "S-5XL", 17083, 34012],
      ["Dark Chocolate", "Dark Chocolate", "DkChoc", "#382F2D", "color", "S-3XL", 17084, 34013],
      ["Dark Heather", "Dark Heather", "DarkHthr", "#425563", "color", "S-5XL", 17085, 34014],
      ["Forest", "Forest Green", "ForestGrn", "#273B33", "color", "S-5XL", 29997, 34015],
      ["Galapagos Blue", "Galapagos Blue", "GalapagBl", "#005D6F", "color", "S-3XL", 33285, 34016],
      ["Gold", "Gold", "Gold", "#FFA300", "color", "S-5XL", 29998, 34018],
      ["Heather Navy", "Heather Navy", "HthrNavy", "#333F48", "color", "S-5XL", 17091, 34021],
      ["Heather Sapphire", "Heather Sapphire", "HtSapphire", "#0076A8", "color", "S-3XL", 33280, 34022],
      ["Heather Cardinal", "Heathered Cardinal", "HtdCard", "#9B2743", "color", "S-3XL", 27282, 34019],
      ["Heather Indigo", "Heathered Indigo", "HtdIndigo", "#4D6995", "color", "S-5XL", 17090, 34020],
      ["Heliconia", "Heliconia", "Heliconia", "#DB3E79", "color", "S-5XL", 17092, 34023],
      ["Ice Grey", "Ice Grey", "IceGrey", "#D7D2CB", "color", "S-3XL", 29999, 34024],
      ["Indigo Blue", "Indigo Blue", "IndigoBlue", "#486D87", "color", "S-5XL", 17095, 34025],
      ["Iris", "Iris", "Iris", "#3975B7", "color", "S-3XL", 17096, 34026],
      ["Irish Green", "Irish Green", "IrishGreen", "#00A74A", "color", "S-5XL", 17097, 34027],
      ["Jade Dome", "Jade Dome", "JadeDome", "#008E85", "color", "S-5XL", 30000, 34028],
      ["Kelly", "Kelly Green", "KellyGreen", "#00805E", "color", "S-5XL", 27283, 34029],
      ["Light Blue", "Light Blue", "LightBlue", "#A4C8E1", "color", "S-5XL", 30001, 34031],
      ["Light Pink", "Light Pink", "lightpink", "#E4C6D4", "color", "S-3XL", 30002, 34032],
      ["Lime", "Lime", "Lime", "#92BF55", "color", "S-5XL", 17102, 34033],
      ["Maroon", "Maroon", "Maroon", "#5B2B42", "color", "S-5XL", 27285, 34034],
      ["Metro Blue", "Metro Blue", "MetroBlue", "#464E7E", "color", "S-3XL", 30003, 34035],
      ["Military Green", "Military Green", "MilGreen", "#5E7461", "color", "S-5XL", 17104, 34036],
      ["Mint Green", "Mint Green", "MintGreen", "#A0CFA8", "color", "S-3XL", 40511, 34037],
      ["Natural", "Natural", "Natural", "#E7CEB5", "light", "S-3XL", 17105, 34038],
      ["Navy", "Navy", "Navy", "#263147", "color", "S-5XL", 17106, 34039],
      ["Olive", "Olive", "Olive", "#4A412A", "color", "S-3XL", 17107, 34040],
      ["Orange", "Orange", "Orange", "#F4633A", "color", "S-5XL", 17108, 34041],
      ["Orchid", "Orchid", "Orchid", "#C5B4E3", "color", "S-3XL", 17109, 34042],
      ["PFD White", "PFD", "PFD", "#EEEDEC", "light", "S-3XL", 17111, 34043],
      ["Pistachio", "Pistachio", "Pistachio", "#A9C47F", "color", "S-3XL", 27287, 34044],
      ["Prairie Dust", "Prairie Dust", "PrairieDst", "#7A7256", "color", "S-3XL", 17113, 34045],
      ["Purple", "Purple", "Purple", "#464E7E", "color", "S-5XL", 30004, 34046],
      ["Red", "Red", "Red", "#BA0C2F", "color", "S-5XL", 27288, 34047],
      ["Royal", "Royal", "Royal", "#224D8F", "color", "S-5XL", 17115, 34048],
      ["Safety Orange", "S. Orange", "SOrange", "#E5801C", "color", "S-5XL", 27289, 34050],
      ["Safety Green", "Safety Green", "SftyGrn", "#C6D219", "color", "S-5XL", 17116, 34049],
      ["Safety Pink", "Safety Pink", "SafetyPink", "#E16F8F", "color", "S-5XL", 33281, 34051],
      ["Sand", "Sand", "Sand", "#CABFAD", "color", "S-3XL", 17118, 34052],
      ["Sapphire", "Sapphire", "Sapphire", "#0077B5", "color", "S-5XL", 30005, 34053],
      ["Sky", "Sky", "Sky", "#71C5E8", "color", "S-3XL", 17121, 34054],
      ["Sport Grey", "Sport Grey", "SportGrey", "#97999B", "color", "S-5XL", 17122, 34055],
      ["Stone Blue", "Stone Blue", "StoneBlue", "#7E93A7", "color", "S-3XL", 17123, 34056],
      ["Tan", "Tan", "Tan", "#BD9A7A", "color", "S-3XL", 30006, 34057],
      ["Tangerine", "Tangerine", "Tangerine", "#FF8A3D", "color", "S-3XL", 17125, 34058],
      ["Texas Orange", "Texas Orange", "TxOrange", "#B65A30", "color", "S-3XL", 17126, 34059],
      ["Vegas Gold", "Vegas Gold", "VegasGold", "#F4D1A1", "color", "S-3XL", 17128, 34060],
      ["White", "White", "White", "#FFFFFF", "light", "S-5XL", 17130, 34061],
    ]),
  },
  {
    catalogStyle: "7584",
    brandName: "BELLA + CANVAS",
    styleName: "3001CVC",
    sanmarStyle: "BC3001CVC",
    colors: colors([
      ["Athletic Heather", "Athletic Heather", "AthlHthr", "#C1C6C8", "color", "XS-4XL", 79567, 6883],
      ["Black Heather", "Black Heather", "BlkHthr", "#3D3935", "color", "XS-4XL", 79568, 14312],
      ["Dark Grey Heather", "Dark Grey Heather", "DkGyHthr", "#25282A", "color", "XS-4XL", 79569, 9789],
      ["Deep Heather", "Deep Heather", "DpHeather", "#716E6A", "color", "XS-4XL", 79570, 6413],
      ["Heather Aqua", "Heather Aqua", "HthrAqua", "#44A8C6", "color", "XS-4XL", 79571, 14314],
      ["Heather Autumn", "Heather Autumn", "HthrAutumn", "#98563D", "color", "XS-4XL", 77569, 17576],
      ["Heather Baby Blue", "Heather Baby Blue", "HtBabyBlue", "#89B2C4", "color", "XS-4XL", 106614, 26047],
      ["Heather Blue", "Heather Blue", "HthrBlue", "#8E9FBC", "color", "XS-4XL", 79572, 8614],
      ["Heather Blue Lagoon", "Heather Blue Lagoon", "HtrBluLagn", "#86A1A9", "color", "XS-4XL", 91250, 20810],
      ["Heather Blue Storm", "Heather Blue Storm", "HtBluStorm", "#708187", "color", "XS-4XL", 111900, 30667],
      ["Heather Brown", "Heather Brown", "HthrBrown", "#5E4B3C", "color", "XS-4XL", 79573, 8971],
      ["Heather Bubble Gum", "Heather Bubble Gum", "HtrBublGum", "#FFBBE0", "color", "XS-4XL", 85162, 19534],
      ["Heather Canvas Red", "Heather Canvas Red", "HCanvasRd", "#750F1A", "color", "XS-4XL", 82954, 19535],
      ["Heather Cardinal", "Heather Cardinal", "HtCardinal", "#651D32", "color", "XS-4XL", 79574, 13325],
      ["Heather Carolina Blue", "Heather Carolina Blue", "HCarolinaB", "#7BA6DE", "color", "XS-4XL", 106615, 26048],
      ["Heather Cement", "Heather Cement", "HthrCement", "#C2BEB8", "color", "XS-4XL", 82953, 19346],
      ["Heather Charity Pink", "Heather Charity Pink", "HtrChrtyPk", "#F6648D", "color", "XS-4XL", 85161, 19533],
      ["Heather Clay", "Heather Clay", "HthrClay", "#A6675A", "color", "XS-4XL", 79575, 14315],
      ["Heather Columbia Blue", "Heather Columbia Blue", "HtClmbBl", "#638ACC", "color", "XS-4XL", 79576, 14321],
      ["Heather Cool Grey", "Heather Cool Grey", "HtrCoolGry", "#CDC0B9", "color", "XS-4XL", 82952, 33139],
      ["Heather Dark Lavender", "Heather Dark Lavender", "HtrDkLvndr", "#A194C2", "color", "XS-4XL", 111901, 30666],
      ["Heather Deep Teal", "Heather Deep Teal", "HtDpTeal", "#34657F", "color", "XS-4XL", 79577, 13323],
      ["Heather Dust", "Heather Dust", "HthrDust", "#C5B9AC", "color", "XS-4XL", 77570, 17578],
      ["Heather Dusty Blue", "Heather Dusty Blue", "HtDustyBl", "#92ACA0", "color", "XS-4XL", 79579, 16391],
      ["Heather Emerald", "Heather Emerald", "HthrEmrld", "#1C2821", "color", "XS-4XL", 85164, 19537],
      ["Heather Forest", "Heather Forest", "HthrForest", "#48655B", "color", "XS-4XL", 79580, 13324],
      ["Heather French Vanilla", "Heather French Vanilla", "HFrenchVan", "#F1E19B", "color", "XS-4XL", 100130, 23344],
      ["Heather Grass Green", "Heather Grass Green", "HtGrassGrn", "#006341", "color", "XS-4XL", 79581, 16131],
      ["Heather Green", "Heather Green", "HthrGreen", "#79863C", "color", "XS-4XL", 79582, 9198],
      ["Heather Ice Blue", "Heather Ice Blue", "HtIceBlue", "#B1E4E3", "color", "XS-4XL", 79583, 14316],
      ["Heather Kelly", "Heather Kelly", "HthrKelly", "#00965E", "color", "XS-4XL", 79584, 12732],
      ["Heather Lapis", "Heather Lapis", "HthrLapis", "#685BC7", "color", "XS-4XL", 77573, 18248],
      ["Heather Magenta", "Heather Magenta", "HthrMagnta", "#945E93", "color", "XS-4XL", 91251, 20811],
      ["Heather Maroon", "Heather Maroon", "HthrMaroon", "#582D40", "color", "XS-4XL", 79587, 14317],
      ["Heather Mauve", "Heather Mauve", "HthrMauve", "#B17C7B", "color", "XS-4XL", 79588, 16317],
      ["Heather Midnight Navy", "Heather Midnight Navy", "HtMdniteNv", "#3B4559", "color", "XS-4XL", 79590, 13326],
      ["Heather Military Green", "Heather Military Green", "HtMltGrn", "#535435", "color", "XS-4XL", 79591, 16287],
      ["Heather Mint", "Heather Mint", "HthrMint", "#A8D5BA", "color", "XS-4XL", 79592, 13327],
      ["Heather Mustard", "Heather Mustard", "HtMustard", "#DAAA00", "color", "XS-4XL", 77571, 17581],
      ["Heather Natural", "Heather Natural", "HtrNatural", "#DFD1A7", "color", "XS-4XL", 100129, 23343],
      ["Heather Navy", "Heather Navy", "HthrNavy", "#3B4559", "color", "XS-4XL", 79594, 6473],
      ["Heather Oatmeal", "Heather Oatmeal", "HtrOatmeal", "#D1CCBD", "color", "XS-4XL", 106617, 26050],
      ["Heather Olive", "Heather Olive", "HthrOlive", "#7A7256", "color", "XS-4XL", 79596, 14319],
      ["Heather Orange", "Heather Orange", "HthrOrange", "#CF6921", "color", "XS-4XL", 79597, 12733],
      ["Heather Orchid", "Heather Orchid", "HthrOrchid", "#C299A1", "color", "XS-4XL", 77572, 18249],
      ["Heather Peach", "Heather Peach", "HthrPeach", "#FFC286", "color", "XS-4XL", 79599, 14318],
      ["Heather Pink", "Heather Pink", "HthrPink", "#D38F84", "color", "XS-4XL", 106618, 9467],
      ["Heather Pink Gravel", "Heather Pink Gravel", "HPnkGravel", "#C5AA9C", "color", "XS-4XL", 100132, 10191],
      ["Heather Prism Blue", "Heather Prism Blue", "HPrismBlue", "#94A9CB", "color", "XS-4XL", 79557, 17582],
      ["Heather Prism Dusty Blue", "Heather Prism Dusty Blue", "HPsmDstyBl", "#92ACA0", "color", "XS-4XL", 79558, 16382],
      ["Heather Prism Ice Blue", "Heather Prism Ice Blue", "HPsmIceBl", "#BFCEC2", "color", "XS-4XL", 79559, 16383],
      ["Heather Prism Lilac", "Heather Prism Lilac", "HPsmLilac", "#D7B9E4", "color", "XS-4XL", 79560, 16381],
      ["Heather Prism Mint", "Heather Prism Mint", "HPsmMint", "#A0DAB3", "color", "XS-4XL", 79561, 16384],
      ["Heather Prism Natural", "Heather Prism Natural", "HPrismNat", "#D6D2C4", "color", "XS-4XL", 79562, 17583],
      ["Heather Prism Peach", "Heather Prism Peach", "HPsmPeach", "#EABEB0", "color", "XS-4XL", 79563, 16385],
      ["Heather Prism Sunset", "Heather Prism Sunset", "HPsmSunset", "#E8927C", "color", "XS-4XL", 79564, 16386],
      ["Heather Purple", "Heather Purple", "HthrPurple", "#784E90", "color", "XS-4XL", 82955, 19536],
      ["Heather Raspberry", "Heather Raspberry", "HtRspbry", "#A50034", "color", "XS-4XL", 79600, 12734],
      ["Heather Red", "Heather Red", "HthrRed", "#BF0D3E", "color", "XS-4XL", 79601, 11873],
      ["Heather Sage", "Heather Sage", "HthrSage", "#95A69F", "color", "XS-4XL", 91252, 20812],
      ["Heather Sand Dune", "Heather Sand Dune", "HtrSndDune", "#E1BA8F", "color", "XS-4XL", 82951, 19347],
      ["Heather Sea Green", "Heather Sea Green", "HtSeaGrn", "#00B9B4", "color", "XS-4XL", 79602, 14320],
      ["Heather Silver", "Heather Silver", "HthrSilver", "#C7C9C7", "color", "XS-4XL", 100131, 23345],
      ["Heather Slate", "Heather Slate", "HthrSlate", "#254A5D", "color", "XS-4XL", 79603, 7257],
      ["Heather Soft Cream", "Heather Soft Cream", "HSoftCream", "#DECA9E", "color", "XS-4XL", 106619, 26051],
      ["Heather Stone", "Heather Stone", "HthrStone", "#908976", "color", "XS-4XL", 79604, 14309],
      ["Heather Storm", "Heather Storm", "HthrStorm", "#75787B", "color", "XS-4XL", 79606, 16132],
      ["Heather Sunset", "Heather Sunset", "HthrSunset", "#E6A089", "color", "XS-4XL", 79607, 16129],
      ["Heather Tan", "Heather Tan", "HthrTan", "#C6AA76", "color", "XS-4XL", 79608, 6704],
      ["Heather Team Purple", "Heather Team Purple", "HthrTmPrpl", "#7D55C7", "color", "XS-4XL", 79610, 12735],
      ["Heather True Royal", "Heather True Royal", "HthrTRRoy", "#0033A0", "color", "XS-4XL", 79613, 11875],
      ["Heather Yellow", "Heather Yellow", "HthrYellow", "#F6EB61", "color", "XS-4XL", 77574, 18247],
      ["Heather Yellow Gold", "Heather Yellow Gold", "HthYlwGold", "#FDD26E", "color", "XS-4XL", 79614, 13329],
      ["Neon Blue", "Neon Blue", "NeonBlue", "#0085CA", "neon", "XS-4XL", 106620, 10728],
      ["Neon Orange", "Neon Orange", "NeonOrange", "#FF6720", "neon", "XS-4XL", 106621, 12724],
      ["Neon Pink", "Neon Pink", "NeonPink", "#FF85BD", "neon", "XS-4XL", 106622, 10730],
      ["Neon Yellow", "Neon Yellow", "NeonYellow", "#ECF166", "neon", "XS-4XL", 106623, 10731],
      ["Solid Asphalt Blend", "Solid Asphalt Blend", "SAsphBlend", "#54585A", "color", "XS-4XL", 106624, 33140],
      ["Solid Black Blend", "Solid Black Blend", "SolidBlkTB", "#2D2926", "color", "XS-4XL", 79565, 33141],
      ["Solid Navy Blend", "Solid Navy Blend", "SdNvyBlend", "#3B4559", "color", "XS-4XL", 106625, 33142],
      ["Solid Red Blend", "Solid Red Blend", "SdRedBlend", "#BF0D3E", "color", "XS-4XL", 106628, 33143],
      ["Solid True Royal Blend", "Solid True Royal Blend", "STrRyBlend", "#385E9D", "color", "XS-4XL", 106629, 33144],
      ["Solid White Blend", "Solid White Blend", "SolidWhtTb", "#FFFFFF", "color", "XS-4XL", 79566, 33145],
      ["Heather Marmalade", null, null, "#FFAA00", "color", "3XL-4XL", 89296, 20442],
    ]),
  },
  {
    // The Black Friday tee deals' blank (lib/tee-deal.ts). No photos: S&S's
    // are only served to its data feed. The hex is the PMS number S&S lists,
    // or the same color's on the Gildan 2000.
    catalogStyle: "16",
    brandName: "Gildan",
    styleName: "5000",
    sanmarStyle: "5000",
    colors: colors([
      ["Antique Cherry Red", "Antique Cherry Red", "AntqChryRd", "#971B2F", "color", "S-4XL"],
      ["Antique Irish Green", "Antique Irish Green", "AntqIrshGn", "#00843D", "color", "S-3XL"],
      ["Antique Jade Dome", "Antique Jade Dome", "AntqJadeDm", "#006269", "color", "S-4XL"],
      ["Antique Orange", "Antique Orange", "AntqOrange", "#B33D26", "color", "S-3XL"],
      ["Antique Sapphire", "Antique Sapphire", "AntqSapphr", "#006A8E", "color", "S-3XL"],
      ["Aquatic", "Aquatic", "Aquatic", "#1F7A9C", "color", "S-3XL"],
      ["Ash", "Ash", "Ash", "#C8C9C7", "color", "S-5XL"],
      ["Azalea", "Azalea", "AZALEA", "#DD74A1", "color", "S-5XL"],
      ["Berry", "Berry", "Berry", "#7C2855", "color", "S-3XL"],
      ["Black", "Black", "Black", "#25282A", "color", "S-5XL"],
      ["Blackberry", "Blackberry", "Blackberry", "#221C35", "color", "S-3XL"],
      ["Blue Dusk", "Blue Dusk", "BlueDusk", "#253746", "color", "S-3XL"],
      ["Brown Savana", "Brown Savana", "BrnSavana", "#7A6855", "color", "S-3XL"],
      ["Cardinal", "Cardinal Red", "CardinalRd", "#8A1538", "color", "S-5XL"],
      ["Carolina Blue", "Carolina Blue", "CarolinaBl", "#7BA4DB", "color", "S-5XL"],
      ["Charcoal", "Charcoal", "Charcoal", "#66676C", "color", "S-5XL"],
      ["Cobalt", "Cobalt", "Cobalt", "#171C8F", "color", "S-3XL"],
      ["Coral Silk", "Coral Silk", "CoralSilk", "#FB637E", "color", "S-5XL"],
      ["Cornsilk", "Cornsilk", "Cornsilk", "#F0EC74", "color", "S-3XL"],
      ["Daisy", "Daisy", "Daisy", "#FED141", "color", "S-5XL"],
      ["Dark Chocolate", "Dark Chocolate", "DkChoc", "#382F2D", "color", "S-5XL"],
      ["Dark Heather", "Dark Heather", "DarkHthr", "#425563", "color", "S-5XL"],
      ["Dusty Rose", "Dusty Rose", "DustyRose", "#E1BBB4", "color", "S-3XL"],
      ["Electric Green", "Electric Green", "ElecGreen", "#43B02A", "color", "S-5XL"],
      ["Fan Dark Green", "Fan Dark Green", "FanDkGreen", "#205C40", "color", "S-3XL"],
      ["Fan Dark Purple", "Fan Dark Purple", "FanDkPrpl", "#3F2A56", "color", "S-3XL"],
      ["Fan Deep Royal", "Fan Deep Royal", "FanDeepRoy", "#21366E", "color", "S-3XL"],
      ["Fan Marine Green", "Fan Marine Green", "FanMrnGrn", "#00505A", "color", "S-3XL"],
      ["Forest Green", "Forest", "ForestGrn", "#213430", "color", "S-5XL"],
      ["Garnet", "Garnet", "Garnet", "#7D2935", "color", "S-5XL"],
      ["Gold", "Gold", "Gold", "#FFA300", "color", "S-5XL"],
      ["Graphite Heather", "Graphite Heather", "GphHeather", "#707372", "color", "S-5XL"],
      ["Gravel", "Gravel", "Gravel", "#888B8D", "color", "S-5XL"],
      ["Heather Military Green", "Heather Military Green", "HtMltGrn", "#535435", "color", "S-4XL"],
      ["Heather Navy", "Heather Navy", "HthrNavy", "#333F48", "color", "S-5XL"],
      ["Heather Neon Coral", "Heather Neon Coral", "HNeonCoral", "#FF6D6A", "color", "S-3XL"],
      ["Heather Radiant Orchid", "Heather Radiant Orchid", "HtrRadOrcd", "#A15A95", "color", "S-5XL"],
      ["Heather Red", "Heather Red", "HthrRed", "#BF0D3E", "color", "S-5XL"],
      ["Heather Sapphire", "Heather Sapphire", "HtSapphire", "#0076A8", "color", "S-5XL"],
      ["Heliconia", "Heliconia", "Heliconia", "#DB3E79", "color", "S-5XL"],
      ["Ice Grey", "Ice Grey", "IceGrey", "#D7D2CB", "color", "S-4XL"],
      ["Indigo Blue", "Indigo Blue", "IndigoBlue", "#486D87", "color", "S-5XL"],
      ["Iris", "Iris", "Iris", "#3975B7", "color", "S-3XL"],
      ["Irish Green", "Irish Green", "IrishGreen", "#00A74A", "color", "S-5XL"],
      ["Jade Dome", "Jade Dome", "JadeDome", "#008E85", "color", "S-3XL"],
      ["Kiwi", "Kiwi", "KIWI", "#7A9A3A", "color", "S-4XL"],
      ["Light Blue", "Light Blue", "LightBlue", "#A4C8E1", "color", "S-5XL"],
      ["Light Pink", "Light Pink", "LightPink", "#E4C6D4", "color", "S-5XL"],
      ["Lilac", "Lilac", "Lilac", "#563D82", "color", "S-3XL"],
      ["Lime", "Lime", "Lime", "#92BF55", "color", "S-5XL"],
      ["Maroon", "Maroon", "Maroon", "#5B2B42", "color", "S-5XL"],
      ["Midnight", "Midnight", "Midnight", "#005670", "color", "S-3XL"],
      ["Military Green", "Military Green", "MilGreen", "#5E7461", "color", "S-5XL"],
      ["Mint Green", "Mint Green", "MintGreen", "#A0CFA8", "color", "S-5XL"],
      ["Natural", "Natural", "Natural", "#E7CEB5", "light", "S-5XL"],
      ["Navy", "Navy", "Navy", "#263147", "color", "S-5XL"],
      ["Neon Blue", "Neon Blue", "NeonBlue", "#0C51A3", "color", "S-3XL"],
      ["Neon Green", "Neon Green", "NeonGreen", "#8EDD3F", "color", "S-3XL"],
      ["Off White", "Off White", "OffWhite", "#F1EBDD", "color", "S-4XL"],
      ["Old Gold", "Old Gold", "OldGold", "#C39367", "color", "S-3XL"],
      ["Orange", "Orange", "Orange", "#F4633A", "color", "S-5XL"],
      ["Prairie Dust", "Prairie Dust", "PrairieDst", "#7A7256", "color", "S-3XL"],
      ["Purple", "Purple", "Purple", "#464E7E", "color", "S-5XL"],
      ["Red", "Red", "Red", "#BA0C2F", "color", "S-5XL"],
      ["Royal", "Royal", "Royal", "#224D8F", "color", "S-5XL"],
      ["Safety Orange", "S. Orange", "SOrange", "#E5801C", "color", "S-5XL"],
      ["Safety Green", "Safety Green", "SftyGrn", "#C6D219", "color", "S-5XL"],
      ["Safety Pink", "Safety Pink", "SafetyPink", "#E16F8F", "color", "S-3XL"],
      ["Sand", "Sand", "Sand", "#CABFAD", "color", "S-5XL"],
      ["Sapphire", "Sapphire", "Sapphire", "#0077B5", "color", "S-5XL"],
      ["Sky", "Sky", "Sky", "#71C5E8", "color", "S-5XL"],
      ["Sport Grey", "Sport Grey", "SportGrey", "#97999B", "color", "S-5XL"],
      ["Sunset", "Sunset", "Sunset", "#DC6B2F", "color", "S-3XL"],
      ["Tangerine", "Tangerine", "Tangerine", "#FF8A3D", "color", "S-3XL"],
      ["Tennessee Orange", "Tennessee Orange", "TennOrange", "#FF8200", "color", "S-4XL"],
      ["Texas Orange", "Texas Orange", "TxOrange", "#B65A30", "color", "S-4XL"],
      ["Tropical Blue", "Tropical Blue", "TrplBlue", "#00859B", "color", "S-5XL"],
      ["Turf Green", "Turf Green", "TurfGreen", "#007A3E", "color", "S-3XL"],
      ["Tweed", "Tweed", "Tweed", "#4B4F54", "color", "S-4XL"],
      ["Violet", "Violet", "Violet", "#8094DD", "color", "S-5XL"],
      ["White", "White", "White", "#FFFFFF", "light", "S-5XL"],
      ["Yellow Haze", "Yellow Haze", "YellowHaze", "#F5E1A4", "color", "S-5XL"],
      ["Russet", null, null, "#512F2E", "color", "S-S"],
    ]),
  },
];

export const listedStyle = (catalogStyle: string): ListedStyle | undefined =>
  GARMENT_STYLES.find((style) => style.catalogStyle === catalogStyle);

const isCosts = (value: unknown): value is GarmentCosts => {
  const costs = value as GarmentCosts | null;
  return (
    typeof costs?.readOn === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(costs.readOn) &&
    typeof costs.styles === "object" &&
    costs.styles !== null &&
    Object.values(costs.styles).every((style) =>
      Object.values(style).every((supplier) =>
        Object.values(supplier).every(
          (row) => Array.isArray(row) && row.length > 0 && row.every((cost) => typeof cost === "number" && cost > 0)
        )
      )
    )
  );
};

/** What GARMENT_COSTS says, or null when it is empty or cannot be read. */
export function garmentCosts(raw: string | undefined = process.env.GARMENT_COSTS): GarmentCosts | null {
  if (!raw?.trim()) return null;
  try {
    const costs: unknown = JSON.parse(raw);
    if (isCosts(costs)) return costs;
  } catch {
    // Said below. The parser's own message can quote the figures.
  }
  console.error("GARMENT_COSTS cannot be read, so no garment has a price from it.");
  return null;
}

/** A row's figure for a size: up to XL the first, then one a size, then the last. */
function figure(row: number[] | undefined, size: string): number | undefined {
  if (!row) return undefined;
  const after = Math.max(0, SIZES.indexOf(size) - SIZES.indexOf("XL"));
  return row[Math.min(after, row.length - 1)];
}

/** One supplier's cost, whichever is asked first. */
export function supplierCost(
  costs: GarmentCosts | null,
  supplier: SupplierId,
  style: ListedStyle,
  color: ListedColor,
  size: string
): number | undefined {
  if (!color.sizes.includes(size)) return undefined;
  if (supplier === "sanmar" && !color.sanmar) return undefined;
  return figure(costs?.styles[style.catalogStyle]?.[supplier]?.[color.group], size);
}

/** SanMar first, S&S next, or nothing. */
export function garmentCost(
  costs: GarmentCosts | null,
  style: ListedStyle,
  color: ListedColor,
  size: string
): { supplier: SupplierId; cost: number } | null {
  for (const supplier of ["sanmar", "ss"] as const) {
    const cost = supplierCost(costs, supplier, style, color, size);
    if (cost) return { supplier, cost };
  }
  return null;
}

/** "M-12, L-6" read into [["M", "M-12"], ["L", "L-6"]]. */
const orderedSizes = (breakdown: string): Array<[string, string]> =>
  breakdown
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => [entry.split("-")[0].trim().toUpperCase(), entry]);

/** What SanMar had of each size when the order came in, against what it needs. */
function stockLine(
  entries: string[],
  color: ListedColor,
  stock: Map<string, number> | null | undefined
): string {
  const known = entries.flatMap((entry) => {
    const [size, wanted] = entry.split("-");
    const pieces = liveFor(stock, color, size.trim().toUpperCase());
    return pieces === undefined ? [] : [{ size: size.trim(), wanted: Number(wanted) || 0, pieces }];
  });
  if (known.length === 0) return "If SanMar is out, S&S is next.";

  const short = known.filter(({ wanted, pieces }) => pieces < Math.max(1, wanted));
  const list = known.map(({ size, pieces }) => `${size} ${pieces}`).join(", ");
  return `SanMar's stock when this came in: ${list}.${
    short.length > 0
      ? ` SHORT ON ${short.map(({ size }) => size).join(", ")}: S&S is next.`
      : " If that has changed, S&S is next."
  }`;
}

/**
 * Who the shop buys one garment from, for the production note only: the
 * supplier each size was PRICED from, under that supplier's own style and
 * color. More than one line means the total was priced from both. Null for a
 * style this list does not have.
 *
 * `stock` is SanMar's live count (sanmarStock), when there is one. It is for
 * staff: being short there never changes the customer's price.
 */
export function garmentOrderLines(
  catalogStyle: string,
  colorName: string,
  sizeBreakdown: string,
  costs: GarmentCosts | null = garmentCosts(),
  stock?: Map<string, number> | null
): string[] | null {
  const style = listedStyle(catalogStyle);
  if (!style) return null;

  const blank = `${style.brandName} ${style.styleName}`;
  const color = style.colors.find((item) => item.name === colorName);
  if (!color) {
    return [`Blank: ${blank}, ${colorName || "no color chosen"}: not on the list. SanMar first, S&S next.`];
  }

  const entered = orderedSizes(sizeBreakdown);
  const wanted: Array<[string, string]> =
    entered.length > 0 ? entered : color.sizes.map((size) => [size, ""]);

  const bySupplier = new Map<SupplierId | null, string[]>();
  for (const [size, entry] of wanted) {
    const from = garmentCost(costs, style, color, size)?.supplier ?? null;
    bySupplier.set(from, [...(bySupplier.get(from) ?? []), entry]);
  }

  const atSanmar = color.sanmar
    ? `style ${style.sanmarStyle}, color ${color.sanmar.name} (${color.sanmar.code})`
    : null;
  const atSs = `style ${style.styleName}, color ${color.name}`;

  return [...bySupplier].map(([supplier, entries]) => {
    const sizes = entries.filter(Boolean).join(", ") || "sizes not entered";
    if (supplier === "sanmar") {
      return `Blank: ${blank}, order from SanMar, ${atSanmar}: ${sizes}. ${stockLine(entries, color, stock)}`;
    }
    if (supplier === "ss") {
      return `Blank: ${blank}, order from S&S Activewear, ${atSs}: ${sizes}. SanMar has no price for it.`;
    }
    return `Blank: ${blank}, NO PRICE ON FILE, confirm the cost. ${
      atSanmar ? `SanMar first, ${atSanmar}` : `S&S, ${atSs}`
    }: ${sizes}.`;
  });
}
