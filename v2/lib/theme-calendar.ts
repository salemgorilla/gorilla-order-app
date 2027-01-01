/**
 * THE THEME CALENDAR — the one file to edit to change when the order app
 * changes its look, what colours it wears, and what decor it shows.
 *
 * Gabe, 2026-11-23: "Can we set up a schedule to change the theme for
 * seasons and holiday/special days?"
 *
 * ── HOW IT PICKS ─────────────────────────────────────────────────────────
 * Every visit, on the shop's clock (America/New_York, midnight in Salem):
 *   1. the first HOLIDAY below whose dates include today wins;
 *   2. otherwise the SEASON whose dates include today;
 *   3. otherwise (or if everything is switched off) the everyday Gorilla
 *      look from app/globals.css.
 * Order matters only where two holidays overlap: the one higher in the
 * list wins.
 *
 * ── TO CHANGE A DATE ─────────────────────────────────────────────────────
 * Edit `from` / `to`. Both days are included. Four ways to write a day:
 *   "02-14"                 a fixed day, month-day
 *   "easter"                Easter Sunday (worked out for each year)
 *   "easter -6"             six days before Easter; "+1" is the day after
 *   "2nd sun of may"        1st..5th or last, sun..sat, of jan..dec
 *   "2nd sun of may -6"     six days before that
 * A range may cross New Year ("12-31" to "01-02").
 *
 * ── TO TURN ONE OFF ──────────────────────────────────────────────────────
 * Set `on: false`. It can still be previewed with ?theme=<id>.
 *
 * ── TO PREVIEW ───────────────────────────────────────────────────────────
 * Add ?theme=<id> to any page, e.g. labs.gorillasalem.com/?theme=halloween.
 * ?theme=default shows the everyday look.
 *
 * ── TO ADD ONE ───────────────────────────────────────────────────────────
 * Copy an entry, give it a new lowercase `id`, dates and colours. Decor
 * names come from lib/theme-decor.ts. `npm test` checks every colour pair
 * for readability (WCAG AA) and every date for typos, so a mistake fails
 * the build rather than the shop's website.
 *
 * ── RULES THAT DO NOT BEND ───────────────────────────────────────────────
 * A theme changes the one loud colour, the page ground and the decorations,
 * and nothing else (Gorilla brand sheet). The logo, the fonts, the black
 * buttons, rush red (late / error), green (paid / done) and the magenta cut
 * line are the same every day of the year.
 * Decor is small, sits behind or beside content, never takes a tap, and
 * holds still for visitors who ask for less motion.
 */

/**
 * The two colours a theme may change (the brand sheet, January 1, 2027): the
 * page ground and the one loud field. The logo, the fonts, the black buttons,
 * the status colours and the shapes are the shop's, all year.
 */
export type ThemeToken = "shirt-blank" | "loud";

export interface ThemeEntry {
  /** Lowercase, used in ?theme=<id>. */
  id: string;
  /** What to call it. */
  name: string;
  kind: "holiday" | "season";
  on: boolean;
  from: string;
  to: string;
  /**
   * shirt-blank is the page ground, and stays pale enough to read gray text
   * on. loud is the top of the front page and the running price, and must be
   * dark enough for white words.
   */
  colors: Record<ThemeToken, string>;
  /** The thin stripe along the top of the header. */
  stripe?: { colors: string[]; angle: number; band: string };
  decor?: {
    /** Beside the shop's name in the black header. */
    header?: string;
    /** Tucked on the corner of the phone button and the hoodie badge. */
    corner?: string;
    /** Drifting behind the page. One to six shapes, taken in turn. */
    drift?: { shapes: string[]; count: number; direction: "down" | "up" };
    /**
     * An animated character that follows the mouse (lib/theme-cursors.ts):
     * santa, turkey, cupid, witch, cat, leprechaun, bunny, bouquet,
     * spatula, rocket, bottle or mitten. Mouse only; phones and tablets keep their
     * normal touch, and buttons, links, swatches and fields keep the
     * normal pointer.
     */
    cursor?: string;
    /** Hanging from the bottom edge of the header, repeated across. */
    edge?: string;
    /**
     * A clock in the corner: "new-year" is the ball drop and the countdown
     * to midnight; "spring" is the snowman and the days to spring.
     */
    countdown?: "new-year" | "spring";
  };
}

export const THEME_CALENDAR: readonly ThemeEntry[] = [
  /* ================= HOLIDAYS (win over seasons) ================= */
  {
    // Gabe, 2026-12-28: a New Year's Eve celebration. Starts the day after
    // Christmas and, being higher in the list, takes over from it.
    id: "new-year",
    name: "New Year's Eve",
    kind: "holiday",
    on: true,
    from: "12-26",
    to: "01-01",
    colors: {
      "shirt-blank": "#f5f4f8",
      loud: "#22305a", // midnight navy
    },
    stripe: { colors: ["#22305a", "#e2b94b", "#f5f4f8", "#e2b94b"], angle: 90, band: "1rem" },
    decor: {
      cursor: "bottle",
      header: "sparkle",
      corner: "sparkle",
      drift: {
        shapes: ["confetti-gold", "confetti-sky", "streamer", "confetti-rose", "confetti-silver", "sparkle-small"],
        count: 36,
        direction: "down",
      },
      countdown: "new-year",
    },
  },
  {
    // Gabe, 2026-12-28: "plan the next theme", then "Build it". Winter's
    // own inks with the snow turned up, from 2 January (Gabe, 2026-12-28)
    // to the day before Valentine's. The plain Winter below fills the rest.
    id: "snow-day",
    name: "Snow Day in Salem",
    kind: "holiday",
    on: true,
    from: "01-02",
    to: "02-06",
    colors: {
      "shirt-blank": "#f0f4f6", // frost
      loud: "#21606a", // winter spruce
    },
    stripe: { colors: ["#21606a", "#f0f4f6", "#8fcbd6", "#f0f4f6"], angle: 90, band: "1.5rem" },
    decor: {
      cursor: "mitten",
      edge: "icicles",
      drift: { shapes: ["snowflake"], count: 26, direction: "down" },
      countdown: "spring",
    },
  },
  {
    id: "valentines",
    name: "Valentine's Day",
    kind: "holiday",
    on: true,
    from: "02-07",
    to: "02-14",
    colors: {
      "shirt-blank": "#fbf1f3", // blush
      loud: "#a81f4b", // raspberry
    },
    stripe: { colors: ["#a81f4b", "#fbf1f3", "#f29bb8", "#fbf1f3"], angle: -45, band: "0.75rem" },
    decor: {
      cursor: "cupid",
      header: "heart",
      corner: "hearts",
      drift: { shapes: ["heart", "heart-pink"], count: 10, direction: "up" },
    },
  },
  {
    id: "st-patricks",
    name: "St. Patrick's Day",
    kind: "holiday",
    on: true,
    from: "03-10",
    to: "03-17",
    colors: {
      "shirt-blank": "#eff6ec",
      loud: "#16703a", // shamrock
    },
    stripe: { colors: ["#16703a", "#eff6ec", "#d9a82b", "#eff6ec"], angle: 90, band: "1.5rem" },
    decor: {
      cursor: "leprechaun",
      header: "shamrock",
      corner: "shamrocks",
      drift: { shapes: ["shamrock", "shamrock-light"], count: 10, direction: "down" },
    },
  },
  {
    id: "easter",
    name: "Easter",
    kind: "holiday",
    on: true,
    from: "easter -6",
    to: "easter",
    colors: {
      "shirt-blank": "#f6f3fb", // lavender white
      loud: "#5e3f94", // violet
    },
    stripe: { colors: ["#c9b3ee", "#f6e7a1", "#a9dcc8", "#f5c2d3"], angle: 90, band: "1.5rem" },
    decor: {
      cursor: "bunny",
      header: "egg",
      corner: "eggs",
      drift: { shapes: ["blossom", "blossom-yellow"], count: 8, direction: "down" },
    },
  },
  {
    id: "mothers-day",
    name: "Mother's Day",
    kind: "holiday",
    on: true,
    from: "2nd sun of may -6",
    to: "2nd sun of may",
    colors: {
      "shirt-blank": "#fbf3f2",
      loud: "#963a55", // rose
    },
    stripe: { colors: ["#963a55", "#fbf3f2", "#f1a8bb", "#fbf3f2"], angle: 90, band: "1rem" },
    decor: {
      cursor: "bouquet",
      header: "tulip",
      corner: "tulip",
      drift: { shapes: ["blossom", "blossom-rose"], count: 8, direction: "down" },
    },
  },
  {
    id: "fathers-day",
    name: "Father's Day",
    kind: "holiday",
    on: true,
    from: "3rd sun of jun -6",
    to: "3rd sun of jun",
    colors: {
      "shirt-blank": "#f1f3f6",
      loud: "#284a72", // denim navy
    },
    stripe: { colors: ["#284a72", "#f1f3f6", "#7a4a22", "#f1f3f6"], angle: -45, band: "0.75rem" },
    decor: { header: "necktie", cursor: "spatula" },
  },
  {
    id: "july-4",
    name: "4th of July",
    kind: "holiday",
    on: true,
    from: "07-01",
    to: "07-05",
    colors: {
      "shirt-blank": "#f6f6f8",
      loud: "#1f3a6e", // old glory blue
    },
    stripe: { colors: ["#b22234", "#f6f6f8", "#1f3a6e", "#f6f6f8"], angle: 90, band: "1rem" },
    decor: {
      cursor: "rocket",
      header: "star-header",
      corner: "firework",
      drift: { shapes: ["star", "star-blue", "star-gold"], count: 10, direction: "down" },
    },
  },
  {
    // Salem's biggest month. All of October gets a spooky-season look; the
    // last week turns it up for Halloween itself.
    id: "october",
    name: "October in Salem",
    kind: "holiday",
    on: true,
    from: "10-01",
    to: "10-24",
    colors: {
      "shirt-blank": "#f6f1f2",
      loud: "#5a2c85", // witch purple
    },
    stripe: { colors: ["#5a2c85", "#f08b2c", "#1a1320", "#f08b2c"], angle: 90, band: "1.5rem" },
    decor: {
      cursor: "cat",
      header: "moon",
      corner: "pumpkin",
      drift: { shapes: ["leaf", "leaf-gold", "leaf-red"], count: 8, direction: "down" },
    },
  },
  {
    id: "halloween",
    name: "Halloween",
    kind: "holiday",
    on: true,
    from: "10-25",
    to: "10-31",
    colors: {
      "shirt-blank": "#f7efe4", // old parchment
      loud: "#a33b00", // jack-o'-lantern orange
    },
    stripe: { colors: ["#140e17", "#ff9a3c"], angle: -45, band: "0.75rem" },
    decor: {
      cursor: "witch",
      header: "bat-header",
      corner: "jack-o-lantern",
      drift: { shapes: ["bat", "bat-purple"], count: 10, direction: "up" },
    },
  },
  {
    // PR 227's pumpkin and cream.
    id: "thanksgiving",
    name: "Thanksgiving",
    kind: "holiday",
    on: true,
    from: "11-01",
    to: "11-30",
    colors: {
      "shirt-blank": "#f8eedd", // cream
      loud: "#9a4b00", // pumpkin
    },
    stripe: { colors: ["#9a4b00", "#e2a72e", "#8a1f2d", "#5c4632"], angle: 90, band: "2rem" },
    decor: {
      cursor: "turkey",
      // Gabe, 2026-11-23: yes to "a small pumpkin or acorn by the logo".
      header: "pumpkin",
      corner: "leaf-corner",
      drift: { shapes: ["leaf", "leaf-gold", "leaf-red"], count: 8, direction: "down" },
    },
  },
  {
    // PR 227's Christmas: evergreen on warm white, a cranberry and evergreen
    // stripe, with bells, holly and light snow.
    id: "christmas",
    name: "Christmas",
    kind: "holiday",
    on: true,
    from: "12-01",
    to: "12-31",
    colors: {
      "shirt-blank": "#fbf7ef", // warm white
      loud: "#1d5c34", // evergreen
    },
    stripe: { colors: ["#a11a2e", "#fbf7ef", "#1d5c34", "#fbf7ef"], angle: -45, band: "0.75rem" },
    decor: {
      cursor: "santa",
      header: "bells",
      corner: "holly",
      drift: { shapes: ["snowflake"], count: 12, direction: "down" },
    },
  },

  /* ============ SEASONS (between holidays; gentle on purpose) ============ */
  {
    id: "winter",
    name: "Winter",
    kind: "season",
    on: true,
    from: "12-21",
    to: "03-19",
    colors: {
      "shirt-blank": "#f0f4f6", // frost
      loud: "#21606a", // winter spruce
    },
    stripe: { colors: ["#21606a", "#f0f4f6", "#8fcbd6", "#f0f4f6"], angle: 90, band: "1.5rem" },
    decor: { drift: { shapes: ["snowflake"], count: 6, direction: "down" } },
  },
  {
    id: "spring",
    name: "Spring",
    kind: "season",
    on: true,
    from: "03-20",
    to: "06-20",
    colors: {
      "shirt-blank": "#f4f6ec", // new leaf
      loud: "#a0306a", // azalea
    },
    stripe: { colors: ["#a0306a", "#f4f6ec", "#e9a3c0", "#f4f6ec"], angle: 90, band: "1.5rem" },
  },
  {
    id: "summer",
    name: "Summer",
    kind: "season",
    on: true,
    from: "06-21",
    to: "09-21",
    colors: {
      "shirt-blank": "#f8f2e3", // beach sand
      loud: "#0b6670", // harbour teal
    },
    stripe: { colors: ["#0b6670", "#f8f2e3", "#f2b441", "#f8f2e3"], angle: 90, band: "1.5rem" },
  },
  {
    id: "fall",
    name: "Fall",
    kind: "season",
    on: true,
    from: "09-22",
    to: "12-20",
    colors: {
      "shirt-blank": "#f7f0e4",
      loud: "#8c3f12", // maple
    },
    stripe: { colors: ["#8c3f12", "#e3a23a", "#4d5d22", "#f7f0e4"], angle: 90, band: "1.5rem" },
    decor: { drift: { shapes: ["leaf", "leaf-gold", "leaf-red"], count: 6, direction: "down" } },
  },
];
