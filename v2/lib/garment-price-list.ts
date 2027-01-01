import { ONE_SIZE } from "./one-size";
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

// One size, toddler and youth sizes come first: a style never mixes them with adult
// sizes, and a price row's first figure covers everything up to XL.
const SIZES = [ONE_SIZE, "2T", "3T", "4T", "5T", "6T", "YXS", "YS", "YM", "YL", "YXL", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];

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
    const [first, last = first] = run.split("-");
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
    // Also the Black Friday tee deals' blank (lib/tee-deal.ts). The most
    // ordered colors have their photo; the rest show the swatch alone. The
    // hex is the PMS number S&S lists, or the same color's on the Gildan 2000.
    catalogStyle: "16",
    brandName: "Gildan",
    styleName: "5000",
    sanmarStyle: "5000",
    colors: colors([
      ["Antique Cherry Red", "Antique Cherry Red", "AntqChryRd", "#971B2F", "color", "S-4XL", null, 33673],
      ["Antique Irish Green", "Antique Irish Green", "AntqIrshGn", "#00843D", "color", "S-3XL", null, 33674],
      ["Antique Jade Dome", "Antique Jade Dome", "AntqJadeDm", "#006269", "color", "S-4XL", null, 33675],
      ["Antique Orange", "Antique Orange", "AntqOrange", "#B33D26", "color", "S-3XL", null, 33676],
      ["Antique Sapphire", "Antique Sapphire", "AntqSapphr", "#006A8E", "color", "S-3XL", null, 33677],
      ["Aquatic", "Aquatic", "Aquatic", "#1F7A9C", "color", "S-3XL", null, 35529],
      ["Ash", "Ash", "Ash", "#C8C9C7", "color", "S-5XL", null, 33678],
      ["Azalea", "Azalea", "AZALEA", "#DD74A1", "color", "S-5XL", null, 33679],
      ["Berry", "Berry", "Berry", "#7C2855", "color", "S-3XL", null, 33680],
      ["Black", "Black", "Black", "#25282A", "color", "S-5XL", 16787, 33681],
      ["Blackberry", "Blackberry", "Blackberry", "#221C35", "color", "S-3XL", null, 33682],
      ["Blue Dusk", "Blue Dusk", "BlueDusk", "#253746", "color", "S-3XL", null, 35527],
      ["Brown Savana", "Brown Savana", "BrnSavana", "#7A6855", "color", "S-3XL", null, 33683],
      ["Cardinal", "Cardinal Red", "CardinalRd", "#8A1538", "color", "S-5XL", null, 33684],
      ["Carolina Blue", "Carolina Blue", "CarolinaBl", "#7BA4DB", "color", "S-5XL", null, 33685],
      ["Charcoal", "Charcoal", "Charcoal", "#66676C", "color", "S-5XL", 16790, 33686],
      ["Cobalt", "Cobalt", "Cobalt", "#171C8F", "color", "S-3XL", null, 33687],
      ["Coral Silk", "Coral Silk", "CoralSilk", "#FB637E", "color", "S-5XL", null, 33688],
      ["Cornsilk", "Cornsilk", "Cornsilk", "#F0EC74", "color", "S-3XL", null, 33689],
      ["Daisy", "Daisy", "Daisy", "#FED141", "color", "S-5XL", null, 33690],
      ["Dark Chocolate", "Dark Chocolate", "DkChoc", "#382F2D", "color", "S-5XL", null, 33691],
      ["Dark Heather", "Dark Heather", "DarkHthr", "#425563", "color", "S-5XL", 40520, 33692],
      ["Dusty Rose", "Dusty Rose", "DustyRose", "#E1BBB4", "color", "S-3XL", null, 35528],
      ["Electric Green", "Electric Green", "ElecGreen", "#43B02A", "color", "S-5XL", null, 33693],
      ["Fan Dark Green", "Fan Dark Green", "FanDkGreen", "#205C40", "color", "S-3XL", null, 49795],
      ["Fan Dark Purple", "Fan Dark Purple", "FanDkPrpl", "#3F2A56", "color", "S-3XL", null, 49794],
      ["Fan Deep Royal", "Fan Deep Royal", "FanDeepRoy", "#21366E", "color", "S-3XL", null, 49793],
      ["Fan Marine Green", "Fan Marine Green", "FanMrnGrn", "#00505A", "color", "S-3XL", null, 49792],
      ["Forest Green", "Forest", "ForestGrn", "#213430", "color", "S-5XL", 16793, 33694],
      ["Garnet", "Garnet", "Garnet", "#7D2935", "color", "S-5XL", null, 33695],
      ["Gold", "Gold", "Gold", "#FFA300", "color", "S-5XL", null, 33696],
      ["Graphite Heather", "Graphite Heather", "GphHeather", "#707372", "color", "S-5XL", null, 33697],
      ["Gravel", "Gravel", "Gravel", "#888B8D", "color", "S-5XL", null, 33698],
      ["Heather Military Green", "Heather Military Green", "HtMltGrn", "#535435", "color", "S-4XL", null, 33699],
      ["Heather Navy", "Heather Navy", "HthrNavy", "#333F48", "color", "S-5XL", null, 33700],
      ["Heather Neon Coral", "Heather Neon Coral", "HNeonCoral", "#FF6D6A", "color", "S-3XL", null, 51215],
      ["Heather Radiant Orchid", "Heather Radiant Orchid", "HtrRadOrcd", "#A15A95", "color", "S-5XL", null, 33701],
      ["Heather Red", "Heather Red", "HthrRed", "#BF0D3E", "color", "S-5XL", null, 33702],
      ["Heather Sapphire", "Heather Sapphire", "HtSapphire", "#0076A8", "color", "S-5XL", null, 33703],
      ["Heliconia", "Heliconia", "Heliconia", "#DB3E79", "color", "S-5XL", null, 33704],
      ["Ice Grey", "Ice Grey", "IceGrey", "#D7D2CB", "color", "S-4XL", null, 33705],
      ["Indigo Blue", "Indigo Blue", "IndigoBlue", "#486D87", "color", "S-5XL", null, 33706],
      ["Iris", "Iris", "Iris", "#3975B7", "color", "S-3XL", null, 7545],
      ["Irish Green", "Irish Green", "IrishGreen", "#00A74A", "color", "S-5XL", null, 33707],
      ["Jade Dome", "Jade Dome", "JadeDome", "#008E85", "color", "S-3XL", null, 6433],
      ["Kiwi", "Kiwi", "KIWI", "#7A9A3A", "color", "S-4XL", null, 33708],
      ["Light Blue", "Light Blue", "LightBlue", "#A4C8E1", "color", "S-5XL", null, 33709],
      ["Light Pink", "Light Pink", "LightPink", "#E4C6D4", "color", "S-5XL", null, 33710],
      ["Lilac", "Lilac", "Lilac", "#563D82", "color", "S-3XL", null, 33711],
      ["Lime", "Lime", "Lime", "#92BF55", "color", "S-5XL", null, 33712],
      ["Maroon", "Maroon", "Maroon", "#5B2B42", "color", "S-5XL", 27238, 33713],
      ["Midnight", "Midnight", "Midnight", "#005670", "color", "S-3XL", null, 33714],
      ["Military Green", "Military Green", "MilGreen", "#5E7461", "color", "S-5XL", null, 33715],
      ["Mint Green", "Mint Green", "MintGreen", "#A0CFA8", "color", "S-5XL", null, 33716],
      ["Natural", "Natural", "Natural", "#E7CEB5", "light", "S-5XL", null, 33717],
      ["Navy", "Navy", "Navy", "#263147", "color", "S-5XL", 16803, 33718],
      ["Neon Blue", "Neon Blue", "NeonBlue", "#0C51A3", "color", "S-3XL", null, 33719],
      ["Neon Green", "Neon Green", "NeonGreen", "#8EDD3F", "color", "S-3XL", null, 33720],
      ["Off White", "Off White", "OffWhite", "#F1EBDD", "color", "S-4XL", null, 35526],
      ["Old Gold", "Old Gold", "OldGold", "#C39367", "color", "S-3XL", null, 33721],
      ["Orange", "Orange", "Orange", "#F4633A", "color", "S-5XL", null, 33722],
      ["Prairie Dust", "Prairie Dust", "PrairieDst", "#7A7256", "color", "S-3XL", null, 51216],
      ["Purple", "Purple", "Purple", "#464E7E", "color", "S-5XL", null, 33723],
      ["Red", "Red", "Red", "#BA0C2F", "color", "S-5XL", 27239, 33724],
      ["Royal", "Royal", "Royal", "#224D8F", "color", "S-5XL", 16806, 33725],
      ["Safety Orange", "S. Orange", "SOrange", "#E5801C", "color", "S-5XL", null, 33728],
      ["Safety Green", "Safety Green", "SftyGrn", "#C6D219", "color", "S-5XL", null, 33727],
      ["Safety Pink", "Safety Pink", "SafetyPink", "#E16F8F", "color", "S-3XL", null, 33729],
      ["Sand", "Sand", "Sand", "#CABFAD", "color", "S-5XL", null, 33730],
      ["Sapphire", "Sapphire", "Sapphire", "#0077B5", "color", "S-5XL", null, 33731],
      ["Sky", "Sky", "Sky", "#71C5E8", "color", "S-5XL", null, 33732],
      ["Sport Grey", "Sport Grey", "SportGrey", "#97999B", "color", "S-5XL", 16810, 33733],
      ["Sunset", "Sunset", "Sunset", "#DC6B2F", "color", "S-3XL", null, 33734],
      ["Tangerine", "Tangerine", "Tangerine", "#FF8A3D", "color", "S-3XL", null, 33735],
      ["Tennessee Orange", "Tennessee Orange", "TennOrange", "#FF8200", "color", "S-4XL", null, 33736],
      ["Texas Orange", "Texas Orange", "TxOrange", "#B65A30", "color", "S-4XL", null, 33737],
      ["Tropical Blue", "Tropical Blue", "TrplBlue", "#00859B", "color", "S-5XL", null, 33738],
      ["Turf Green", "Turf Green", "TurfGreen", "#007A3E", "color", "S-3XL", null, 33739],
      ["Tweed", "Tweed", "Tweed", "#4B4F54", "color", "S-4XL", null, 33740],
      ["Violet", "Violet", "Violet", "#8094DD", "color", "S-5XL", null, 33741],
      ["White", "White", "White", "#FFFFFF", "light", "S-5XL", 16813, 33742],
      ["Yellow Haze", "Yellow Haze", "YellowHaze", "#F5E1A4", "color", "S-5XL", null, 33743],
      ["Russet", null, null, "#512F2E", "color", "S-S", null, 33726],
    ]),
  },
  // The rest of the short lists (lib/apparel-catalog.ts), read off both sites
  // on 2026-12-30 and limited to the colors a shop is asked for. No SanMar name
  // means SanMar does not sell it and S&S does.
  // Gabe, 2027-01-01: "Let's use next level 3600 instead of Bella canvas 3001",
  // then "Swap the 3001CVC too". Read off both suppliers that day. Every color
  // costs the same at S&S. It comes to 6XL in seven colors; the app stops at
  // 5XL. SanMar's Coyote Brown has no photo or sizes on file, so it is left out.
  {
    catalogStyle: "NL3600",
    brandName: "Next Level",
    styleName: "3600",
    sanmarStyle: "NL3600",
    colors: colors([
      ["White", "White", "White", "#FFFFFF", "color", "XS-5XL", 41010, 34129],
      ["Black", "Black", "Black", "#19191D", "color", "XS-5XL", 40991, 34090],
      ["Antique Gold", "Antique Gold", "AntqGold", "#E29121", "color", "XS-3XL", 72026, 34088],
      ["Banana Cream", "Banana Cream", "BananaCrm", "#FED68C", "color", "XS-3XL", 40990, 34089],
      ["Blue Jean", "Blue Jean", "BlueJean", "#647586", "color", "XS-3XL", 108717, 34091],
      ["Bone", "Bone", "Bone", "#EEEAE4", "color", "XS-3XL", 116031, 35366],
      ["Cardinal", "Cardinal", "Cardinal", "#6B0F22", "color", "XS-4XL", 40992, 34092],
      ["Classic Orange", "Classic Orange", "ClscOrange", "#FA5B1F", "color", "XS-3XL", 55243, 34093],
      ["Clay", "Clay", "Clay", "#A25122", "color", "XS-3XL", 116033, 35367],
      ["Cool Blue", "Cool Blue", "CooBlue", "#043C67", "color", "XS-4XL", 43904, 34094],
      ["Cream", "Cream", "Cream", "#D0BEAB", "color", "XS-3XL", 40999, 34095],
      ["Dark Chocolate", "Dark Chocolate", "DKChocolte", "#332321", "color", "XS-3XL", 40993, 34096],
      ["Desert Pink", "Desert Pink", "DesertPink", "#DAA09A", "color", "XS-4XL", 79785, 34097],
      ["Forest Green", "Forest Green", "ForestGrn", "#263F35", "color", "XS-3XL", 43906, 34098],
      ["Gold", "Gold", "Gold", "#FAA313", "color", "XS-3XL", 43907, 34099],
      ["Graphite Black", "Graphite Black", "GrphBlack", "#302B31", "color", "XS-3XL", 89879, 34100],
      ["Heather Grey", "Heather Gray", "HthrGray", "#BCB9C1", "color", "XS-5XL", 40994, 34101],
      ["Heavy Metal", "Heavy Metal", "HeavyMetal", "#474747", "color", "XS-5XL", 40995, 34102],
      ["Hot Pink", "Hot Pink", "HotPink", "#F76A95", "color", "XS-3XL", 141204, 34134],
      ["Indigo", "Indigo", "Indigo", "#4A545D", "color", "XS-4XL", 40996, 34103],
      ["Kelly Green", "Kelly Green", "KellyGreen", "#15844D", "color", "XS-4XL", 40997, 34104],
      ["Light Blue", "Light Blue", "LightBlue", "#C4D6E3", "color", "XS-3XL", 40998, 34105],
      ["Light Grey", "Light Gray", "LightGray", "#B7ADA9", "color", "XS-4XL", 41000, 34106],
      ["Light Olive", "Light Olive", "LightOlive", "#91876C", "color", "XS-3XL", 41001, 34107],
      ["Light Pink", "Light Pink", "LightPink", "#F0B6BC", "color", "XS-3XL", 43905, 34108],
      ["Maroon", "Maroon", "Maroon", "#592732", "color", "XS-3XL", 43908, 34109],
      ["Mauve", "Mauve", "Mauve", "#B76970", "color", "XS-3XL", 96033, 34110],
      ["Midnight Navy", "Midnight Navy", "MdntNavy", "#21232F", "color", "XS-5XL", 41004, 34111],
      ["Military Green", "Military Green", "MilGreen", "#675D49", "color", "XS-3XL", 41002, 34112],
      ["Natural", "Natural", "Natural", "#ECDFCF", "color", "XS-4XL", 41003, 34113],
      ["Oatmeal", "Oatmeal", "Oatmeal", "#E6E3DE", "color", "XS-3XL", 89881, 34114],
      ["Oxblood", "Oxblood", "Oxblood", "#41282C", "color", "XS-4XL", 104521, 34115],
      ["Peri Blue", "Peri Blue", "PeriBlue", "#7F96C7", "color", "XS-3XL", 108718, 34116],
      ["Purple Rush", "Purple Rush", "PurpleRush", "#553A78", "color", "XS-3XL", 41007, 34117],
      ["Red", "Red", "Red", "#CC0634", "color", "XS-5XL", 41006, 34118],
      ["Royal", "Royal", "Royal", "#073A77", "color", "XS-5XL", 41005, 34119],
      ["Royal Pine", "Royal Pine", "RoyalPine", "#596E62", "color", "XS-3XL", 96035, 34120],
      ["Sand", "Sand", "Sand", "#D8C8BB", "color", "XS-3XL", 43909, 34121],
      ["Shiitake", "Shiitake", "Shiitake", "#8A7875", "color", "XS-3XL", 116034, 35368],
      ["Stonewash Denim", "Stonewash Denim", "StnwshDnm", "#99AEBC", "color", "XS-3XL", 96037, 34122],
      ["Tahiti Blue", "Tahiti Blue", "TahitiBlue", "#03A7BB", "color", "XS-3XL", 41009, 34123],
      ["Tan", "Tan", "Tan", "#B9A58D", "color", "XS-3XL", 108719, 34124],
      ["Teal", "Teal", "Teal", "#05889E", "color", "XS-3XL", 96032, 34125],
      ["Turquoise", "Turquoise", "Turquoise", "#028BBE", "color", "XS-4XL", 41008, 34126],
      ["Warm Grey", "Warm Gray", "WarmGray", "#877E73", "color", "XS-3XL", 41380, 34127],
      ["Watermelon", "Watermelon", "Watermelon", "#FD5250", "color", "XS-3XL", 108720, 34128],
    ]),
  },
  // The heathers the 3600 does not have (Gabe, 2027-01-01: "Price a heather
  // tee", then "Add it"). Colors, sizes and photos read off both suppliers that
  // day; every color costs the same at S&S. It comes to 6XL in eight colors;
  // the app stops at 5XL. SanMar has all but Heather Coyote Brown.
  {
    catalogStyle: "NL6210",
    brandName: "Next Level",
    styleName: "6210",
    sanmarStyle: "NL6210",
    colors: colors([
      ["White", "White", "White", "#FFFFFF", "color", "XS-5XL", 41105, 34480],
      ["Black", "Black", "Black", "#201F23", "color", "XS-5XL", 41094, 34409],
      ["Apple Green", "Apple Green", "AppleGreen", "#98CC90", "color", "XS-3XL", 43895, 34407],
      ["Banana Cream", "Banana Cream", "BananaCrm", "#EEC97D", "color", "XS-3XL", 45991, 34408],
      ["Bondi Blue", "Bondi Blue", "BondiBlue", "#11A1B7", "color", "XS-3XL", 45990, 34410],
      ["Cardinal", "Cardinal", "Cardinal", "#962E36", "color", "XS-4XL", 41096, 34411],
      ["Charcoal", "Charcoal", "Charcoal", "#3A3E3D", "color", "XS-5XL", 41095, 34412],
      ["Cream", "Cream", "Cream", "#E1D2C2", "color", "XS-3XL", 45996, 34413],
      ["Dark Heather Grey", "Dark Heather Gray", "DkHtGray", "#919191", "color", "XS-5XL", 41097, 34414],
      ["Espresso", "Espresso", "Espresso", "#53413D", "color", "XS-3XL", 41098, 34415],
      ["Heather Columbia Blue", "Heather Columbia Blue", "HtClmbBl", "#BAD2EE", "color", "XS-3XL", 96376, 34416],
      ["Heather Cool Blue", "Heather Cool Blue", "HtrCoolBlu", "#366396", "color", "XS-3XL", 96379, 34417],
      ["Heather Coyote Brown", null, null, "#7F6D57", "color", "XS-3XL", 140632, 50740],
      ["Heather Forest Green", "Heather Forest Green", "HtrFrstGrn", "#3A5751", "color", "XS-3XL", 96377, 34419],
      ["Heather Heavy Metal", "Heather Heavy Metal", "HthrHvyMtl", "#6E6A6B", "color", "XS-3XL", 96374, 34420],
      ["Heather Light Pink", "Heather Light Pink", "HtrLtPnk", "#FFCED1", "color", "XS-3XL", 108702, 34422],
      ["Heather Maroon", "Heather Maroon", "HthrMaroon", "#7D3F50", "color", "XS-3XL", 96378, 34424],
      ["Heather Mauve", "Heather Mauve", "HthrMauve", "#C16772", "color", "XS-3XL", 96375, 34425],
      ["Heather Redwood", "Heather Redwood", "HtRedwood", "#B05B49", "color", "XS-3XL", 108705, 34427],
      ["Heather Seafoam", "Heather Seafoam", "HtrSeafoam", "#A1B6A8", "color", "XS-3XL", 140630, 47242],
      ["Heather Shiitake", "Heather Shiitake", "HtShiitake", "#79625C", "color", "XS-5XL", 140400, 50572],
      ["Heather Slate Blue", "Heather Slate Blue", "HthrSltBlu", "#576A75", "color", "XS-3XL", 108706, 34430],
      ["Heather Tan", "Heather Tan", "HthrTan", "#D2BF9F", "color", "XS-3XL", 108707, 34432],
      ["Ice Blue", "Ice Blue", "IceBlue", "#B0C7CD", "color", "XS-3XL", 45992, 34439],
      ["Indigo", "Indigo", "Indigo", "#576468", "color", "XS-4XL", 42895, 34440],
      ["Kelly Green", "Kelly Green", "KellyGreen", "#1A894C", "color", "XS-4XL", 41383, 34442],
      ["Light Olive", "Light Olive", "LightOlive", "#817B65", "color", "XS-3XL", 41099, 34445],
      ["Midnight Navy", "Midnight Navy", "MdntNavy", "#3D4856", "color", "XS-5XL", 41100, 34453],
      ["Military Green", "Military Green", "MilGreen", "#63634A", "color", "XS-4XL", 43896, 34456],
      ["Mint", "Mint", "Mint", "#BED9C6", "color", "XS-3XL", 45993, 34462],
      ["Neon Heather Green", "Neon Green", "NeonGreen", "#8DE883", "color", "XS-3XL", 41381, 34463],
      ["Neon Yellow", "Neon Yellow", "NeonYellow", "#D2FC88", "color", "XS-3XL", 41382, 34464],
      ["Orange", "Orange", "Orange", "#F68402", "color", "XS-4XL", 43898, 34465],
      ["Purple Rush", "Purple Rush", "PurpleRush", "#644475", "color", "XS-4XL", 41101, 34468],
      ["Red", "Red", "Red", "#D73F55", "color", "XS-5XL", 41102, 34470],
      ["Royal", "Royal", "Royal", "#244D8F", "color", "XS-5XL", 41103, 34471],
      ["Sand", "Sand", "Sand", "#D2CBC3", "color", "XS-3XL", 45994, 34472],
      ["Silk", "Silk", "Silk", "#C6BCBA", "color", "XS-3XL", 45995, 34473],
      ["Stone Grey", "Stone Gray", "StoneGray", "#8F8E84", "color", "XS-3XL", 41384, 34474],
      ["Storm", "Storm", "Storm", "#3E395A", "color", "XS-3XL", 41385, 34475],
      ["Tahiti Blue", "Tahiti Blue", "TahitiBlue", "#47D5CF", "color", "XS-3XL", 49731, 34476],
      ["Teal", "Teal", "Teal", "#0B95A6", "color", "XS-3XL", 89923, 34477],
      ["Turquoise", "Turquoise", "Turquoise", "#0096BF", "color", "XS-3XL", 41104, 34478],
      ["Warm Grey", "Warm Gray", "WarmGray", "#887F74", "color", "XS-3XL", 43897, 34479],
    ]),
  },
  // OFF THE SHORT LIST since 2027-01-01, like the 3001CVC ("7584") above: the
  // Next Level 3600 replaced both. They stay here so a page left open from
  // before the swap, and the shop's note on such an order, still name them.
  {
    catalogStyle: "BC3001",
    brandName: "BELLA + CANVAS",
    styleName: "3001",
    sanmarStyle: "BC3001",
    colors: colors([
      ["Black", "Black", "Black", "#25282A", "color", "XS-5XL", 30657, 6512],
      ["Vintage Black", "Vintage Black", "VtgBlack", "#3A3A3C", "color", "XS-4XL", 43536, 12719],
      ["Navy", "Navy", "Navy", "#263147", "color", "XS-5XL", 30666, 5591],
      ["White", "White", "White", "#FFFFFF", "color", "XS-5XL", 30671, 7256],
      ["Asphalt", "Asphalt", "Asphalt", "#4B4B4D", "color", "XS-4XL", 32566, 6448],
      ["Red", "Red", "Red", "#BA0C2F", "color", "XS-4XL", 32568, 6634],
      ["True Royal", "True Royal", "TrueRoyal", "#1D4F9C", "color", "XS-4XL", 30670, 5844],
      ["Maroon", "Maroon", "Maroon", "#5B2B42", "color", "XS-4XL", 30673, 9259],
      ["Forest", "Forest", "ForestGrn", "#273B33", "color", "XS-4XL", 45716, 13322],
      ["Military Green", "Military Green", "MilGreen", "#5E7461", "color", "XS-4XL", 66032, 16127],
      ["Light Blue", "Light Blue", "LightBlue", "#A4C8E1", "color", "XS-4XL", 30664, 7489],
      ["Carolina Blue", "Carolina Blue", "CarolinaBl", "#7BA4DB", "color", "XS-4XL", 51955, 26040],
      ["Ash", "Ash", "Ash", "#C8C9C7", "color", "XS-4XL", 37018, 10927],
      ["Pink", "Pink", "Pink", "#F4B8CB", "color", "XS-4XL", 39897, 11871],
      ["Natural", "Natural", "Natural", "#E7CEB5", "color", "XS-4XL", 43540, 12727],
      ["Gold", "Gold", "Gold", "#FFA300", "color", "XS-4XL", 37019, 10928],
      ["Orange", "Orange", "Orange", "#F4633A", "color", "XS-4XL", 34125, 10194],
      ["Kelly", "Kelly", "Kelly", "#00805E", "color", "XS-4XL", 30663, 8014],
    ]),
  },
  {
    catalogStyle: "CC1717",
    brandName: "Comfort Colors",
    styleName: "1717",
    sanmarStyle: "1717",
    colors: colors([
      ["Black", "Black", "Black", "#25282A", "color", "S-4XL", 34669, 32915],
      ["Pepper", "Pepper", "Pepper", "#55565A", "color", "S-4XL", 31074, 32963],
      ["Navy", "Navy", "Navy", "#263147", "color", "S-4XL", 47212, 32954],
      ["True Navy", "True Navy", "TrueNavy", "#2C4160", "color", "S-4XL", 47235, 32972],
      ["Grey", "Grey", "Grey", "#8B8D8E", "color", "S-4XL", 31068, 32939],
      ["White", "White", "White", "#FFFFFF", "color", "S-4XL", 34670, 32975],
      ["Ivory", "Ivory", "Ivory", "#F1E9D6", "color", "S-4XL", 47202, 32945],
      ["Granite", "Granite", "Granite", "#A6A9AA", "color", "S-4XL", 47199, 32936],
      ["Red", "Red", "Red", "#BA0C2F", "color", "S-4XL", 47225, 32978],
      ["Crimson", "Crimson", "Crimson", "#9B2F45", "color", "S-4XL", 31065, 32930],
      ["Blue Spruce", "Blue Spruce", "BlueSpruce", "#3F5A55", "color", "S-4XL", 32887, 32918],
      ["Moss", "Moss", "Moss", "#5F6A52", "color", "S-4XL", 47210, 32951],
      ["Blue Jean", "Blue Jean", "BlueJean", "#6E86A6", "color", "S-4XL", 31060, 32917],
      ["Blossom", "Blossom", "Blossom", "#F2C6D0", "color", "S-4XL", 47186, 32916],
      ["Khaki", "Khaki", "Khaki", "#B8A78A", "color", "S-4XL", 31070, 32946],
    ]),
  },
  {
    catalogStyle: "395",
    brandName: "Gildan",
    styleName: "18500",
    sanmarStyle: "18500",
    colors: colors([
      ["Black", "Black", "Black", "#25282A", "color", "XS-5XL", 19728, 33511],
      ["Navy", "Navy", "Navy", "#263147", "color", "XS-5XL", 19741, 33535],
      ["Sport Grey", "Sport Grey", "SportGrey", "#97999B", "color", "XS-5XL", 19747, 33547],
      ["White", "White", "White", "#FFFFFF", "color", "XS-5XL", 19750, 33549],
      ["Charcoal", "Charcoal", "Charcoal", "#66676C", "color", "S-5XL", 33308, 33514],
      ["Dark Heather", "Dark Heather", "DarkHthr", "#425563", "color", "XS-5XL", 30711, 33517],
      ["Graphite Heather", "Graphite Heather", "GphHeather", "#8A8B8D", "color", "S-5XL", 52333, 33521],
      ["Red", "Red", "Red", "#BA0C2F", "color", "XS-5XL", 27674, 33540],
      ["Royal", "Royal", "Royal", "#224D8F", "color", "XS-5XL", 30069, 33541],
      ["Maroon", "Maroon", "Maroon", "#5B2B42", "color", "S-5XL", 30067, 33532],
      ["Forest", "Forest Green", "ForestGrn", "#273B33", "color", "S-5XL", 30060, 33518],
      ["Military Green", "Military Green", "MilGreen", "#5E7461", "color", "S-5XL", 33304, 33533],
      ["Light Blue", "Light Blue", "LightBlue", "#A4C8E1", "color", "S-5XL", 30065, 33530],
      ["Carolina Blue", "Carolina Blue", "CarolinaBl", "#7BA4DB", "color", "S-5XL", 30057, 33513],
      ["Ash", "Ash", "Ash", "#C8C9C7", "color", "XS-5XL", 19727, 33509],
      ["Light Pink", "Light Pink", "LightPink", "#E4C6D4", "color", "XS-5XL", 30066, 33531],
      ["Sand", "Sand", "Sand", "#CABFAD", "color", "XS-5XL", 19746, 33545],
      ["Purple", "Purple", "Purple", "#464E7E", "color", "S-5XL", 19744, 33539],
      ["Gold", "Gold", "Gold", "#FFA300", "color", "S-5XL", 30061, 33520],
      ["Orange", "Orange", "Orange", "#F4633A", "color", "S-5XL", 30068, 33537],
      ["Irish Green", "Irish Green", "IrishGreen", "#00A74A", "color", "S-5XL", 30064, 33529],
      ["Safety Green", "Safety Green", "SftyGrn", "#C6D219", "color", "S-5XL", 38856, 33542],
      ["Safety Orange", "S. Orange", "SOrange", "#E5801C", "color", "S-5XL", 38857, 33543],
    ]),
  },
  {
    catalogStyle: "PRM4500",
    brandName: "Independent Trading Co.",
    styleName: "PRM4500",
    sanmarStyle: "PRM4500",
    colors: colors([
      ["Pigment Black", null, null, "#3B3A3A", "color", "XS-3XL", 65068, 15946],
      ["Pigment Alpine Green", null, null, "#3E5A4B", "color", "XS-3XL", 65067, 15945],
      ["Pigment Amber", null, null, "#C07A3E", "color", "XS-3XL", 99429, 23190],
      ["Pigment Army", null, null, "#6B6A50", "color", "XS-3XL", 135145, 47088],
      ["Pigment Cement", null, null, "#C9C5BC", "color", "XS-3XL", 99431, 23192],
      ["Pigment Clay", null, null, "#A9806B", "color", "XS-3XL", 99430, 23191],
      ["Pigment Dusty Pink", null, null, "#D9A9A2", "color", "XS-3XL", 99432, 23193],
      ["Pigment Ivory", null, null, "#EFE6D2", "color", "XS-3XL", 99434, 23195],
      ["Pigment Light Blue", null, null, "#8FB0CC", "color", "XS-3XL", 65070, 15948],
      ["Pigment Maroon", null, null, "#7A3B47", "color", "XS-3XL", 65069, 15947],
      ["Pigment Mint", null, null, "#8FC4B2", "color", "XS-3XL", 65071, 15949],
      ["Pigment Pink", null, null, "#EE9DB0", "color", "XS-3XL", 65072, 15950],
      ["Pigment Plum", null, null, "#6D5566", "color", "XS-3XL", 99428, 23189],
      ["Pigment Sage", null, null, "#A3B19B", "color", "XS-3XL", 99433, 23194],
      ["Pigment Sandstone", null, null, "#B9A382", "color", "XS-3XL", 65073, 15952],
      ["Pigment Slate Blue", null, null, "#5C7391", "color", "XS-3XL", 65074, 15951],
      ["Pigment Yellow", null, null, "#EBCF7A", "color", "XS-3XL", 65075, 15953],
    ]),
  },
  {
    catalogStyle: "SS4500",
    brandName: "Independent Trading Co.",
    styleName: "SS4500",
    sanmarStyle: "SS4500",
    colors: colors([
      ["Black", null, null, "#25282A", "color", "XS-5XL", 31212, 29158],
      ["Classic Navy", null, null, "#1F2A3C", "color", "XS-3XL", 31215, 29164],
      ["Grey Heather", null, null, "#A3A6A8", "color", "XS-5XL", 31214, 29170],
      ["White", null, null, "#FFFFFF", "color", "XS-5XL", 52948, 29190],
      ["Ivory", null, null, "#F1E9D6", "color", "XS-3XL", 142477, 29694],
      ["Bone", null, null, "#E5DFD0", "color", "XS-5XL", 94169, 29197],
      ["Charcoal", null, null, "#66676C", "color", "XS-3XL", 38424, 29162],
      ["Charcoal Heather", null, null, "#4F5356", "color", "XS-5XL", 31213, 29198],
      ["Red", null, null, "#BA0C2F", "color", "XS-5XL", 44312, 29209],
      ["Royal", null, null, "#224D8F", "color", "XS-5XL", 38421, 29181],
      ["Maroon", null, null, "#5B2B42", "color", "XS-5XL", 50431, 29178],
      ["Forest Green", null, null, "#273B33", "color", "XS-3XL", 50432, 29200],
      ["Army", null, null, "#5A5A43", "color", "XS-5XL", 76811, 29156],
      ["Light Pink", null, null, "#E4C6D4", "color", "XS-5XL", 64742, 29177],
      ["Purple", null, null, "#464E7E", "color", "XS-3XL", 50430, 29208],
      ["Gold", null, null, "#FFA300", "color", "XS-5XL", 79642, 29201],
      ["Orange", null, null, "#F4633A", "color", "XS-5XL", 94534, 29206],
      ["Safety Orange", null, null, "#E5801C", "color", "XS-5XL", 79643, 29183],
    ]),
  },
  {
    catalogStyle: "S101",
    brandName: "Champion",
    styleName: "S101",
    sanmarStyle: "S101",
    colors: colors([
      ["Black", "Black", "Black", "#25282A", "color", "S-3XL", 30392, 34948],
      ["Navy", "Navy", "Navy", "#263147", "color", "S-3XL", 30394, 34957],
      ["Oxford Grey", "Oxford Grey", "OxfordGrey", "#8F9194", "color", "S-3XL", 30400, 34958],
      ["White", "White", "White", "#FFFFFF", "color", "S-3XL", 75290, 34964],
      ["Silver Grey", "Silver Grey", "SilverGrey", "#C6C8C9", "color", "S-3XL", 30401, 34962],
      ["Scarlet", "Scarlet", "Scarlet", "#B5122B", "color", "S-3XL", 30395, 34961],
      ["Cardinal", "Cardinal", "Cardinal", "#7C1B32", "color", "S-3XL", 44500, 34952],
      ["Athletic Royal", "Athletic Royal", "AthlRoyal", "#1F4E9E", "color", "S-3XL", 53474, 34947],
      ["Dark Green", "Dark Green", "DarkGreen", "#1F4032", "color", "S-3XL", 30393, 34954],
      ["Light Blue", "Light Blue", "LightBlue", "#A4C8E1", "color", "S-3XL", 133652, 9352],
      ["Sand", "Sand", "Sand", "#CABFAD", "color", "S-3XL", 97270, 34960],
      ["Purple", "Purple", "Purple", "#464E7E", "color", "S-3XL", 81684, 34959],
    ]),
  },
  {
    catalogStyle: "G18600",
    brandName: "Gildan",
    styleName: "18600",
    sanmarStyle: "18600",
    colors: colors([
      ["Black", "Black", "Black", "#25282A", "color", "S-5XL", 19893, 33511],
      ["Navy", "Navy", "Navy", "#263147", "color", "S-5XL", 19900, 33535],
      ["Sport Grey", "Sport Grey", "SportGrey", "#97999B", "color", "S-5XL", 19904, 33547],
      ["White", "White", "White", "#FFFFFF", "light", "S-3XL", 19905, 33549],
      ["Dark Heather", "Dark Heather Grey", "DkHtGry", "#425563", "color", "S-3XL", 41716, 33517],
      ["Graphite Heather", "Graphite Heather", "GphHeather", "#8A8B8D", "color", "S-3XL", 52334, 33521],
      ["Red", "Red", "Red", "#BA0C2F", "color", "S-5XL", 27708, 33540],
      ["Royal", "Royal", "Royal", "#224D8F", "color", "S-5XL", 19902, 33541],
      ["Maroon", "Maroon", "Maroon", "#5B2B42", "color", "S-3XL", 27707, 33532],
      ["Forest", "Forest Green", "ForestGrn", "#273B33", "color", "S-3XL", 19896, 33518],
      ["Carolina Blue", "Carolina Blue", "CarolinaBl", "#7BA4DB", "color", "S-3XL", 19894, 33513],
      ["Ash", "Ash", "Ash", "#C8C9C7", "color", "S-3XL", 19892, 33509],
      ["Purple", "Purple", "Purple", "#464E7E", "color", "S-3XL", 29910, 33539],
      ["Safety Green", "Safety Green", "SftyGrn", "#C6D219", "color", "S-3XL", 38858, 33542],
      ["Safety Orange", "S. Orange", "SOrange", "#E5801C", "color", "S-3XL", 38859, 33543],
    ]),
  },
  {
    catalogStyle: "SS4500Z",
    brandName: "Independent Trading Co.",
    styleName: "SS4500Z",
    sanmarStyle: "SS4500Z",
    colors: colors([
      ["Black", null, null, "#25282A", "color", "XS-3XL", 31216, 29158],
      ["Classic Navy", null, null, "#1F2A3C", "color", "XS-3XL", 131330, 29164],
      ["Grey Heather", null, null, "#A3A6A8", "color", "XS-3XL", 31218, 29170],
      ["White", null, null, "#FFFFFF", "color", "XS-3XL", 31223, 29190],
      ["Charcoal", null, null, "#66676C", "color", "XS-3XL", 31224, 29162],
      ["Charcoal Heather", null, null, "#4F5356", "color", "XS-3XL", 31217, 29198],
      ["Royal", null, null, "#224D8F", "color", "XS-3XL", 31222, 29181],
      ["Maroon", null, null, "#5B2B42", "color", "XS-3XL", 67269, 29178],
      ["Army", null, null, "#5A5A43", "color", "XS-3XL", 83660, 29156],
    ]),
  },
  {
    catalogStyle: "372",
    brandName: "Gildan",
    styleName: "18000",
    sanmarStyle: "18000",
    colors: colors([
      ["Black", "Black", "Black", "#25282A", "color", "XS-5XL", 19515, 33511],
      ["Navy", "Navy", "Navy", "#263147", "color", "XS-5XL", 19529, 33535],
      ["Sport Grey", "Sport Grey", "SportGrey", "#97999B", "color", "XS-5XL", 19536, 33547],
      ["White", "White", "White", "#FFFFFF", "light", "XS-5XL", 19539, 33549],
      ["Charcoal", "Charcoal", "Charcoal", "#66676C", "color", "S-5XL", 33298, 33514],
      ["Dark Heather", "Dark Heather", "DarkHthr", "#425563", "color", "XS-5XL", 30036, 33517],
      ["Graphite Heather", "Graphite Heather", "GphHeather", "#8A8B8D", "color", "S-5XL", 52332, 33521],
      ["Red", "Red", "Red", "#BA0C2F", "color", "XS-5XL", 27637, 33540],
      ["Cardinal Red", "Cardinal Red", "CardinalRd", "#8A1538", "color", "S-3XL", 37332, 33512],
      ["Royal", "Royal", "Royal", "#224D8F", "color", "XS-5XL", 30044, 33541],
      ["Maroon", "Maroon", "Maroon", "#5B2B42", "color", "S-3XL", 30042, 33532],
      ["Forest", "Forest Green", "ForestGrn", "#273B33", "color", "S-5XL", 30037, 33518],
      ["Military Green", "Military Green", "MilGreen", "#5E7461", "color", "S-3XL", 33296, 33533],
      ["Light Blue", "Light Blue", "LightBlue", "#A4C8E1", "color", "S-3XL", 30041, 33530],
      ["Carolina Blue", "Carolina Blue", "CarolinaBl", "#7BA4DB", "color", "S-3XL", 30034, 33513],
      ["Ash", "Ash", "Ash", "#C8C9C7", "color", "XS-5XL", 19514, 33509],
      ["Light Pink", "Light Pink", "LightPink", "#E4C6D4", "color", "XS-3XL", 19527, 33531],
      ["Sand", "Sand", "Sand", "#CABFAD", "color", "XS-3XL", 19534, 33545],
      ["Purple", "Purple", "Purple", "#464E7E", "color", "S-3XL", 19532, 33539],
      ["Gold", "Gold", "Gold", "#FFA300", "color", "S-3XL", 30038, 33520],
      ["Orange", "Orange", "Orange", "#F4633A", "color", "S-5XL", 30043, 33537],
      ["Irish Green", "Irish Green", "IrishGreen", "#00A74A", "color", "S-5XL", 30040, 33529],
      ["Safety Green", "Safety Green", "SftyGrn", "#C6D219", "color", "S-5XL", 38850, 33542],
    ]),
  },
  {
    catalogStyle: "NL9007",
    brandName: "Next Level",
    styleName: "9007",
    sanmarStyle: "NL9007",
    colors: colors([
      ["Black", "Black", "Black", "#25282A", "color", "XS-3XL", 114402, 35494],
      ["Bone", "Bone", "Bone", "#E5DFD0", "color", "XS-3XL", 114403, 35495],
      ["Clay", "Clay", "Clay", "#B58A72", "color", "XS-3XL", 114404, 35496],
      ["Graphite Black", "Graphite Black", "GrphBlack", "#4A4B4E", "color", "XS-3XL", 114405, 35497],
      ["Heather Grey", "Heather Gray", "HthrGray", "#B7B9BB", "color", "XS-3XL", 114406, 35498],
      ["Light Olive", "Light Olive", "LightOlive", "#8E8D74", "color", "XS-3XL", 114407, 35499],
      ["Midnight Navy", "Midnight Navy", "MdntNavy", "#1E2A44", "color", "XS-3XL", 114408, 35500],
      ["Shiitake", "Shiitake", "Shiitake", "#8D8075", "color", "XS-3XL", 114409, 35501],
      ["Stonewash Denim", "Stonewash Denim", "StnwshDnm", "#8296A8", "color", "XS-3XL", 114410, 35502],
      ["Tan", "Tan", "Tan", "#C9B08F", "color", "XS-3XL", 114411, 35503],
    ]),
  },
  {
    catalogStyle: "135",
    brandName: "Gildan",
    styleName: "2400",
    sanmarStyle: "G2400",
    colors: colors([
      ["Black", "Black", "Black", "#25282A", "color", "S-5XL", 17756, 34005],
      ["Navy", "Navy", "Navy", "#263147", "color", "S-5XL", 17772, 34039],
      ["Sport Grey", "Sport Grey", "SportGray", "#97999B", "color", "S-5XL", 17779, 34055],
      ["White", "White", "White", "#FFFFFF", "light", "S-5XL", 17782, 34061],
      ["Charcoal", "Charcoal", "Charcoal", "#66676C", "color", "S-5XL", 17759, 34009],
      ["Dark Heather", "Dark Heather", "DarkHthr", "#425563", "color", "S-5XL", 17761, 34014],
      ["Red", "Red", "Red", "#BA0C2F", "color", "S-5XL", 27390, 34047],
      ["Cardinal Red", "Cardinal Red", "CardinalRd", "#8A1538", "color", "S-4XL", 17757, 34007],
      ["Royal", "Royal", "Royal", "#224D8F", "color", "S-5XL", 17776, 34048],
      ["Maroon", "Maroon", "Maroon", "#5B2B42", "color", "S-4XL", 27389, 34034],
      ["Forest Green", "Forest Green", "ForestGrn", "#273B33", "color", "S-4XL", 17762, 34062],
      ["Military Green", "Military Green", "MilGreen", "#5E7461", "color", "S-4XL", 17770, 34036],
      ["Light Blue", "Light Blue", "LightBlue", "#A4C8E1", "color", "S-4XL", 17768, 34031],
      ["Carolina Blue", "Carolina Blue", "CarolinaBl", "#7BA4DB", "color", "S-4XL", 17758, 34008],
      ["Ash", "Ash", "Ash", "#C8C9C7", "color", "S-4XL", 17755, 34003],
      ["Light Pink", "Light Pink", "LightPink", "#E4C6D4", "color", "S-4XL", 17769, 34032],
      ["Sand", "Sand", "Sand", "#CABFAD", "color", "S-4XL", 17778, 34052],
      ["Natural", "Natural", "Natural", "#E7CEB5", "light", "S-4XL", 17771, 34038],
      ["Purple", "Purple", "Purple", "#464E7E", "color", "S-5XL", 17775, 34046],
      ["Gold", "Gold", "Gold", "#FFA300", "color", "S-4XL", 17763, 34018],
      ["Orange", "Orange", "Orange", "#F4633A", "color", "S-5XL", 17773, 34041],
      ["Irish Green", "Irish Green", "IrishGreen", "#00A74A", "color", "S-4XL", 17766, 34027],
      ["Safety Green", "Safety Green", "SftyGrn", "#C6D219", "color", "S-5XL", 17777, 34049],
      ["Safety Orange", "S. Orange", "SOrange", "#E5801C", "color", "S-5XL", 27391, 34050],
    ]),
  },
  {
    catalogStyle: "G8800",
    brandName: "Gildan",
    styleName: "8800",
    sanmarStyle: "8800",
    colors: colors([
      ["Black", "Black", "Black", "#25282A", "color", "S-5XL", 18499, 33594],
      ["Navy", "Navy", "Navy", "#263147", "color", "S-5XL", 18507, 33614],
      ["Sport Grey", "Sport Grey", "SportGrey", "#97999B", "color", "S-5XL", 18513, 33627],
      ["White", "White", "White", "#FFFFFF", "color", "S-5XL", 18514, 33633],
      ["Dark Heather", "Dark Heather", "DarkHthr", "#425563", "color", "S-5XL", 32212, 33597],
      ["Graphite Heather", "Graphite Heather", "GphHeather", "#8A8B8D", "color", "S-5XL", 68125, 33601],
      ["Red", "Red", "Red", "#BA0C2F", "color", "S-5XL", 27483, 33618],
      ["Royal", "Royal", "Royal", "#224D8F", "color", "S-5XL", 18510, 33619],
      ["Maroon", "Maroon", "Maroon", "#5B2B42", "color", "S-5XL", 27482, 33613],
      ["Forest Green", "Forest Green", "ForestGrn", "#273B33", "color", "S-5XL", 18502, 33599],
      ["Light Blue", "Light Blue", "LightBlue", "#A4C8E1", "color", "S-5XL", 18505, 33610],
      ["Carolina Blue", "Carolina Blue", "CarolinaBl", "#7BA4DB", "color", "S-5XL", 18501, 33595],
      ["Ash", "Ash", "Ash", "#C8C9C7", "color", "S-5XL", 18498, 33592],
      ["Sand", "Sand", "Sand", "#CABFAD", "color", "S-5XL", 18512, 33622],
      ["Purple", "Purple", "Purple", "#464E7E", "color", "S-5XL", 18509, 33617],
      ["Gold", "Gold", "Gold", "#FFA300", "color", "S-5XL", 18503, 33600],
    ]),
  },
  {
    catalogStyle: "G5000B",
    brandName: "Gildan",
    styleName: "5000B",
    sanmarStyle: "5000B",
    colors: colors([
      ["Black", "Black", "Black", "#25282A", "color", "YXS-YXL", 21005, 33681],
      ["Navy", "Navy", "Navy", "#263147", "color", "YXS-YXL", 21020, 33718],
      ["Sport Grey", "Sport Grey", "SportGrey", "#97999B", "color", "YXS-YXL", 21026, 33733],
      ["White", "White", "White", "#FFFFFF", "light", "YXS-YXL", 21029, 33742],
      ["Charcoal", "Charcoal", "Charcoal", "#66676C", "color", "YXS-YXL", 21008, 33686],
      ["Dark Heather", "Dark Heather", "DarkHthr", "#425563", "color", "YXS-YXL", 40573, 33692],
      ["Red", "Red", "Red", "#BA0C2F", "color", "YXS-YXL", 27883, 33724],
      ["Royal", "Royal", "Royal", "#224D8F", "color", "YXS-YXL", 21023, 33725],
      ["Maroon", "Maroon", "Maroon", "#5B2B42", "color", "YXS-YXL", 27882, 33713],
      ["Forest Green", "Forest", "ForestGrn", "#273B33", "color", "YXS-YXL", 21011, 33694],
      ["Military Green", "Military Green", "MilGreen", "#5E7461", "color", "YXS-YXL", 33351, 33715],
      ["Light Blue", "Light Blue", "LightBlue", "#A4C8E1", "color", "YXS-YXL", 21016, 33709],
      ["Carolina Blue", "Carolina Blue", "CarolinaBl", "#7BA4DB", "color", "YXS-YXL", 21007, 33685],
      ["Ash", "Ash", "Ash", "#C8C9C7", "color", "YXS-YXL", 21003, 33678],
      ["Light Pink", "Light Pink", "LightPink", "#E4C6D4", "color", "YXS-YXL", 21017, 33710],
      ["Sand", "Sand", "Sand", "#CABFAD", "color", "YXS-YXL", 21024, 33730],
      ["Natural", "Natural", "Natural", "#E7CEB5", "light", "YXS-YXL", 21019, 33717],
      ["Purple", "Purple", "Purple", "#464E7E", "color", "YXS-YXL", 21022, 33723],
      ["Gold", "Gold", "Gold", "#FFA300", "color", "YXS-YXL", 21012, 33696],
      ["Orange", "Orange", "Orange", "#F4633A", "color", "YXS-YXL", 21021, 33722],
      ["Irish Green", "Irish Green", "IrishGreen", "#00A74A", "color", "YXS-YXL", 21014, 33707],
      ["Safety Green", "Safety Green", "SftyGrn", "#C6D219", "color", "YXS-YXL", 40574, 33727],
      ["Safety Orange", "S. Orange", "SOrange", "#E5801C", "color", "YXS-YXL", 40575, 33728],
    ]),
  },
  {
    catalogStyle: "G2000B",
    brandName: "Gildan",
    styleName: "2000B",
    sanmarStyle: "2000B",
    colors: colors([
      ["Black", "Black", "Black", "#25282A", "color", "YXS-YXL", 21136, 34005],
      ["Navy", "Navy", "Navy", "#263147", "color", "YXS-YXL", 21153, 34039],
      ["Sport Grey", "Sport Grey", "SportGrey", "#97999B", "color", "YXS-YXL", 21162, 34055],
      ["White", "White", "White", "#FFFFFF", "light", "YXS-YXL", 21167, 34061],
      ["Charcoal", "Charcoal", "Charcoal", "#66676C", "color", "YXS-YXL", 33323, 34009],
      ["Red", "Red", "Red", "#BA0C2F", "color", "YXS-YXL", 27899, 34047],
      ["Royal", "Royal", "Royal", "#224D8F", "color", "YXS-YXL", 21158, 34048],
      ["Maroon", "Maroon", "Maroon", "#5B2B42", "color", "YXS-YXL", 27898, 34034],
      ["Forest Green", "Forest", "ForestGrn", "#273B33", "color", "YXS-YXL", 21141, 34062],
      ["Light Blue", "Light Blue", "LightBlue", "#A4C8E1", "color", "YXS-YXL", 21149, 34031],
      ["Carolina Blue", "Carolina Blue", "CarolinaBl", "#7BA4DB", "color", "YXS-YXL", 30785, 34008],
      ["Ash", "Ash", "Ash", "#C8C9C7", "color", "YXS-YXL", 21133, 34003],
      ["Light Pink", "Light Pink", "LightPink", "#E4C6D4", "color", "YXS-YXL", 21150, 34032],
      ["Purple", "Purple", "Purple", "#464E7E", "color", "YXS-YXL", 21157, 34046],
      ["Gold", "Gold", "Gold", "#FFA300", "color", "YXS-YXL", 21142, 34018],
      ["Orange", "Orange", "Orange", "#F4633A", "color", "YXS-YXL", 21154, 34041],
      ["Irish Green", "Irish Green", "IrishGreen", "#00A74A", "color", "YXS-YXL", 21146, 34027],
      ["Safety Green", "Safety Green", "SftyGrn", "#C6D219", "color", "YXS-YXL", 21159, 34049],
      ["Safety Orange", "S. Orange", "SOrange", "#E5801C", "color", "YXS-YXL", 27900, 34050],
    ]),
  },
  {
    catalogStyle: "G5100P",
    brandName: "Gildan",
    styleName: "5100P",
    sanmarStyle: "5100P",
    colors: colors([
      ["Black", "Black", "Black", "#25282A", "color", "2T-6T", 42461, 33681],
      ["Navy", "Navy", "Navy", "#263147", "color", "2T-6T", 40594, 33718],
      ["Sport Grey", "Sport Grey", "SportGrey", "#97999B", "color", "2T-6T", 40592, 33733],
      ["White", "White", "White", "#FFFFFF", "light", "2T-6T", 40590, 33742],
      ["Red", "Red", "Red", "#BA0C2F", "color", "2T-6T", 40591, 33724],
      ["Royal", "Royal", "Royal", "#224D8F", "color", "2T-6T", 40593, 33725],
      ["Light Blue", "Light Blue", "LightBlue", "#A4C8E1", "color", "2T-6T", 40587, 33709],
      ["Light Pink", "Light Pink", "LightPink", "#E4C6D4", "color", "2T-6T", 40588, 33710],
    ]),
  },
  // The hats and beanies: embroidered (lib/embroidery.ts), one size, and S&S's
  // alone, so SanMar's fields are null. Solid colors on S&S on 2026-12-30; the
  // camos cost more and are left out.
  {
    catalogStyle: "VC300A",
    brandName: "Valucap",
    styleName: "VC300A",
    sanmarStyle: "VC300A",
    colors: colors([
      ["White", null, null, "#FFFFFF", "color", ONE_SIZE, 27798],
      ["Black", null, null, "#1E1E20", "color", ONE_SIZE, 20492],
      ["Baby Blue", null, null, "#A9C7E3", "color", ONE_SIZE, 20491],
      ["Brown", null, null, "#5B4032", "color", ONE_SIZE, 20494],
      ["Butter", null, null, "#F3E3A4", "color", ONE_SIZE, 20496],
      ["Cardinal", null, null, "#8A1F33", "color", ONE_SIZE, 20497],
      ["Charcoal", null, null, "#55575B", "color", ONE_SIZE, 20498],
      ["Forest Green", null, null, "#1F3D2E", "color", ONE_SIZE, 20499],
      ["Gold", null, null, "#F2B32B", "color", ONE_SIZE, 20500],
      ["Grey", null, null, "#9A9B9D", "color", ONE_SIZE, 20502],
      ["Kelly", null, null, "#0F8A4D", "color", ONE_SIZE, 27796],
      ["Khaki", null, null, "#C8B48F", "color", ONE_SIZE, 20503],
      ["Lavender", null, null, "#B9A6D3", "color", ONE_SIZE, 20504],
      ["Light Pink", null, null, "#F1C6D1", "color", ONE_SIZE, 20505],
      ["Maroon", null, null, "#5B2233", "color", ONE_SIZE, 20506],
      ["Navy", null, null, "#1F2A44", "color", ONE_SIZE, 20507],
      ["Olive", null, null, "#6B6A48", "color", ONE_SIZE, 20508],
      ["Orange", null, null, "#E9682A", "color", ONE_SIZE, 20509],
      ["Pink", null, null, "#E9A0B7", "color", ONE_SIZE, 20510],
      ["Purple", null, null, "#4E3A82", "color", ONE_SIZE, 20511],
      ["Red", null, null, "#BE1E2D", "color", ONE_SIZE, 20512],
      ["Royal", null, null, "#24509A", "color", ONE_SIZE, 20513],
      ["Sky Blue", null, null, "#7FB2DD", "color", ONE_SIZE, 20514],
      ["Stone", null, null, "#D8CDB8", "color", ONE_SIZE, 20515],
      ["Texas Orange", null, null, "#BF5B2A", "color", ONE_SIZE, 27797],
      ["Yellow", null, null, "#F6D84B", "color", ONE_SIZE, 20523],
      ["Neon Blue", null, null, "#1FA7E0", "color", ONE_SIZE, 35139],
      ["Neon Green", null, null, "#7EE04B", "color", ONE_SIZE, 35142],
      ["Neon Orange", null, null, "#FF7A2E", "color", ONE_SIZE, 35141],
      ["Neon Pink", null, null, "#FF5FA8", "color", ONE_SIZE, 39075],
      ["Neon Yellow", null, null, "#E6F23C", "color", ONE_SIZE, 35140],
      ["Black/Stone Stitch", null, null, "#1E1E20", "color", ONE_SIZE, 32674],
      ["Navy/Stone Stitch", null, null, "#1F2A44", "color", ONE_SIZE, 32673],
      ["Olive/Stone Stitch", null, null, "#6B6A48", "color", ONE_SIZE, 32672],
    ]),
  },
  {
    catalogStyle: "LP101",
    brandName: "Adams",
    styleName: "LP101",
    sanmarStyle: "LP101",
    colors: colors([
      ["White", null, null, "#FFFFFF", "color", ONE_SIZE, 104968],
      ["Black", null, null, "#1E1E20", "color", ONE_SIZE, 104970],
      ["Navy", null, null, "#1F2A44", "color", ONE_SIZE, 104948],
      ["Charcoal", null, null, "#55575B", "color", ONE_SIZE, 104935],
      ["Khaki", null, null, "#C8B48F", "color", ONE_SIZE, 104941],
      ["Stone", null, null, "#D8CDB8", "color", ONE_SIZE, 104963],
      ["Ivory", null, null, "#F2ECDD", "color", ONE_SIZE, 104940],
      ["Forest Green", null, null, "#1F3D2E", "color", ONE_SIZE, 104938],
      ["Midnight Blue", null, null, "#2A3350", "color", ONE_SIZE, 104943],
      ["Baby Blue", null, null, "#A9C7E3", "color", ONE_SIZE, 104930],
      ["Burgundy", null, null, "#6A2436", "color", ONE_SIZE, 104931],
      ["Cactus", null, null, "#7E9A72", "color", ONE_SIZE, 104932],
      ["Caribbean Blue", null, null, "#2FA6BE", "color", ONE_SIZE, 104934],
      ["Coral", null, null, "#F0836F", "color", ONE_SIZE, 104936],
      ["Dusk", null, null, "#7C7F98", "color", ONE_SIZE, 104937],
      ["Espresso", null, null, "#4A372E", "color", ONE_SIZE, 130907],
      ["Grape", null, null, "#6A4C7D", "color", ONE_SIZE, 130908],
      ["Hot Pink", null, null, "#E24C8B", "color", ONE_SIZE, 104939],
      ["Lemon", null, null, "#F5E27A", "color", ONE_SIZE, 131335],
      ["Mustard", null, null, "#D2A03A", "color", ONE_SIZE, 104946],
      ["Nautical Red", null, null, "#C2453F", "color", ONE_SIZE, 104947],
      ["Neon Pink", null, null, "#FF5FA8", "color", ONE_SIZE, 104951],
      ["Olive", null, null, "#6B6A48", "color", ONE_SIZE, 133251],
      ["Pale Pink", null, null, "#F2D3D6", "color", ONE_SIZE, 104952],
      ["Periwinkle", null, null, "#8E9BD0", "color", ONE_SIZE, 104954],
      ["Poppy", null, null, "#E8563F", "color", ONE_SIZE, 104956],
      ["Purple", null, null, "#4E3A82", "color", ONE_SIZE, 104958],
      ["Red", null, null, "#BE1E2D", "color", ONE_SIZE, 104960],
      ["Royal", null, null, "#24509A", "color", ONE_SIZE, 104961],
      ["Seafoam", null, null, "#9CD3C0", "color", ONE_SIZE, 104962],
      ["Spruce Green", null, null, "#2F5A4C", "color", ONE_SIZE, 130921],
      ["Tangerine", null, null, "#F2914A", "color", ONE_SIZE, 104964],
      ["Teal", null, null, "#1F7F85", "color", ONE_SIZE, 104965],
      ["Terracotta", null, null, "#B8694A", "color", ONE_SIZE, 104967],
      ["Wild Plum", null, null, "#7A3E5E", "color", ONE_SIZE, 104969],
      ["Khaki/Black", null, null, "#C8B48F", "color", ONE_SIZE, 130910],
      ["Khaki/Forest", null, null, "#C8B48F", "color", ONE_SIZE, 130915],
      ["Khaki/Navy", null, null, "#C8B48F", "color", ONE_SIZE, 130917],
      ["Khaki/Spruce Green", null, null, "#C8B48F", "color", ONE_SIZE, 130920],
      ["Stone/Black", null, null, "#D8CDB8", "color", ONE_SIZE, 130923],
    ]),
  },
  {
    catalogStyle: "6089M",
    brandName: "YP Classics",
    styleName: "6089M",
    sanmarStyle: "6089M",
    colors: colors([
      ["Black", null, null, "#1E1E20", "color", ONE_SIZE, 34673],
      ["Navy", null, null, "#1F2A44", "color", ONE_SIZE, 34679],
      ["Dark Navy", null, null, "#18203A", "color", ONE_SIZE, 34678],
      ["Dark Grey", null, null, "#4B4D52", "color", ONE_SIZE, 34677],
      ["Dark Heather", null, null, "#55585F", "color", ONE_SIZE, 62232],
      ["Heather Grey", null, null, "#A9ABAE", "color", ONE_SIZE, 43707],
      ["White", null, null, "#FFFFFF", "color", ONE_SIZE, 62753],
      ["Red", null, null, "#BE1E2D", "color", ONE_SIZE, 34680],
      ["Royal Blue", null, null, "#24509A", "color", ONE_SIZE, 34681],
      ["Maroon", null, null, "#5B2233", "color", ONE_SIZE, 35534],
      ["Spruce", null, null, "#1F4A3E", "color", ONE_SIZE, 35539],
      ["Natural", null, null, "#EDE4D0", "color", ONE_SIZE, 35535],
      ["Silver", null, null, "#B9BCC0", "color", ONE_SIZE, 35538],
      ["Orange", null, null, "#E9682A", "color", ONE_SIZE, 35536],
      ["Purple", null, null, "#4E3A82", "color", ONE_SIZE, 35537],
      ["Black/Silver", null, null, "#1E1E20", "color", ONE_SIZE, 34676],
      ["Black/Red", null, null, "#1E1E20", "color", ONE_SIZE, 34675],
      ["Navy/Red", null, null, "#1F2A44", "color", ONE_SIZE, 44716],
      ["Heather/Black", null, null, "#A9ABAE", "color", ONE_SIZE, 44717],
      ["Natural/Black", null, null, "#EDE4D0", "color", ONE_SIZE, 34682],
    ]),
  },
  {
    catalogStyle: "SP12",
    brandName: "Sportsman",
    styleName: "SP12",
    sanmarStyle: "SP12",
    colors: colors([
      ["White", null, null, "#FFFFFF", "color", ONE_SIZE, 28632],
      ["Black", null, null, "#1E1E20", "color", ONE_SIZE, 25968],
      ["Navy", null, null, "#1F2A44", "color", ONE_SIZE, 25977],
      ["Heather Grey", null, null, "#A9ABAE", "color", ONE_SIZE, 25975],
      ["Heather Charcoal", null, null, "#55585D", "color", ONE_SIZE, 25972],
      ["Dark Heather Grey", null, null, "#63666B", "color", ONE_SIZE, 91529],
      ["Blaze Orange", null, null, "#FF6A1F", "color", ONE_SIZE, 25969],
      ["Brown", null, null, "#5B4032", "color", ONE_SIZE, 25970],
      ["Camel", null, null, "#B98B5A", "color", ONE_SIZE, 31197],
      ["Cardinal", null, null, "#8A1F33", "color", ONE_SIZE, 25971],
      ["Forest Green", null, null, "#1F3D2E", "color", ONE_SIZE, 25973],
      ["Gold", null, null, "#F2B32B", "color", ONE_SIZE, 25974],
      ["Heather Brown", null, null, "#7A6152", "color", ONE_SIZE, 82362],
      ["Heather Cardinal", null, null, "#96394A", "color", ONE_SIZE, 82355],
      ["Heather Dark Royal", null, null, "#3A5588", "color", ONE_SIZE, 82366],
      ["Heather Kelly", null, null, "#3B9A66", "color", ONE_SIZE, 82356],
      ["Heather Navy", null, null, "#3B4660", "color", ONE_SIZE, 70918],
      ["Heather Orange", null, null, "#E8834F", "color", ONE_SIZE, 82360],
      ["Heather Purple", null, null, "#6B5A95", "color", ONE_SIZE, 70923],
      ["Heather Red", null, null, "#C64A55", "color", ONE_SIZE, 70914],
      ["Kelly", null, null, "#0F8A4D", "color", ONE_SIZE, 46322],
      ["Maroon", null, null, "#5B2233", "color", ONE_SIZE, 25976],
      ["Neon Fuchsia", null, null, "#FF4FB0", "color", ONE_SIZE, 44688],
      ["Neon Green", null, null, "#7EE04B", "color", ONE_SIZE, 44689],
      ["Neon Pink", null, null, "#FF5FA8", "color", ONE_SIZE, 44690],
      ["Neon Yellow", null, null, "#E6F23C", "color", ONE_SIZE, 44691],
      ["Orange", null, null, "#E9682A", "color", ONE_SIZE, 25978],
      ["Pink", null, null, "#E9A0B7", "color", ONE_SIZE, 25979],
      ["Purple", null, null, "#4E3A82", "color", ONE_SIZE, 29256],
      ["Red", null, null, "#BE1E2D", "color", ONE_SIZE, 25980],
      ["Royal", null, null, "#24509A", "color", ONE_SIZE, 25981],
      ["Safety Yellow", null, null, "#D9EF3B", "color", ONE_SIZE, 29257],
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

  // A hat has no sizes to list: its one size is the whole line.
  const entered: Array<[string, string]> =
    color.sizes.length === 1
      ? [[color.sizes[0], sizeBreakdown || color.sizes[0]]]
      : orderedSizes(sizeBreakdown);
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
