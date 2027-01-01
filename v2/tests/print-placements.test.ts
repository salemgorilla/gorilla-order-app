import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { apparelCatalog } from "../lib/apparel";
import { hasOversizeScreens } from "../lib/apparel-pricing";
import { defaultDtfSize } from "../lib/dtf";
import {
  garmentFamily,
  getPrintPlacement,
  keepOfferedPlacements,
  placementsFor,
  printPlacements,
  togglePlacement,
} from "../lib/print-placements";

/**
 * Gabe's placement chart (2026-11-21): the choices a customer gets, which
 * garments take which, and that overlapping ones replace each other.
 */

describe("the chart", () => {
  test("the order form offers exactly the chart's placements", () => {
    assert.deepEqual(
      [...apparelCatalog.printLocations].sort(),
      printPlacements.map((placement) => placement.id).sort()
    );
  });

  test("Front and Back keep their names — saved quotes and prices say them", () => {
    assert.equal(getPrintPlacement("Front")?.side, "front");
    assert.equal(getPrintPlacement("Back")?.side, "back");
  });

  test("a tee takes all ten", () => {
    assert.equal(placementsFor("tee").length, 10);
  });

  test("a hoodie loses the oversize front (pocket) and the collar back (hood)", () => {
    const ids = placementsFor("hoodie").map((placement) => placement.id);
    assert.ok(!ids.includes("Oversize Front"));
    assert.ok(!ids.includes("Collar Back"));
    assert.ok(ids.includes("Oversize Back"));
    assert.ok(ids.includes("Front") && ids.includes("Back") && ids.includes("Left Chest"));
  });

  // Gabe, 2027-01-01: an oversize back starts "Over 12 inches", like the front.
  test("where there is an oversize back, a full back stops at 12 inches", () => {
    // Then "Yes, add it" for hoodies, zips and polos.
    for (const family of ["tee", "longSleeve", "crewneck", "hoodie", "zipHoodie", "polo"] as const) {
      assert.match(getPrintPlacement("Back")?.sizes[family] ?? "", /^Full back, 10–12" wide/, family);
      assert.match(getPrintPlacement("Oversize Back")?.sizes[family] ?? "", /^Over 12" wide/, family);
    }
  });

  test("an upper back is short wherever it is offered", () => {
    const sizes = Object.values(getPrintPlacement("Upper Back")!.sizes);
    assert.equal(sizes.length, 6);
    for (const size of sizes) assert.match(size, /1–6" tall/);
  });

  test("a plain back never lands on the oversize screens", () => {
    assert.ok(!hasOversizeScreens(["Front", "Back", "Upper Back"]));
    assert.ok(defaultDtfSize("Back").width <= 12);
    assert.ok(defaultDtfSize("Oversize Back").width > 12);
  });

  test("the family comes from the S&S style, else the garment's name", () => {
    assert.equal(garmentFamily({ catalogStyle: "395" }), "hoodie");
    assert.equal(garmentFamily({ catalogStyle: "39" }), "tee");
    assert.equal(garmentFamily({ garmentType: "Classic Hoodie" }), "hoodie");
    assert.equal(garmentFamily({ garmentType: "Crewnecks" }), "crewneck");
    assert.equal(garmentFamily({ garmentType: "Long Sleeves" }), "longSleeve");
    assert.equal(garmentFamily({ garmentType: "T-Shirts" }), "tee");
  });
});

describe("picking placements", () => {
  test("one per side: a left chest replaces a full front", () => {
    assert.deepEqual(togglePlacement(["Front"], "Left Chest"), ["Left Chest"]);
  });

  test("an upper back replaces a full back, and the front is kept", () => {
    assert.deepEqual(togglePlacement(["Front", "Back"], "Upper Back"), ["Front", "Upper Back"]);
  });

  test("an oversize back replaces a full back, and the front is kept", () => {
    assert.deepEqual(togglePlacement(["Front", "Back"], "Oversize Back"), ["Front", "Oversize Back"]);
  });

  test("left chest, full back, both sleeves and collar back all combine", () => {
    let picked: string[] = [];
    for (const id of ["Left Chest", "Back", "Left Sleeve", "Right Sleeve", "Collar Back"]) {
      picked = togglePlacement(picked, id);
    }
    assert.deepEqual(picked, ["Left Chest", "Back", "Left Sleeve", "Right Sleeve", "Collar Back"]);
  });

  // Gabe, 2027-01-01: "Add both sleeves".
  test("every garment that took a sleeve takes the left, the right or both", () => {
    for (const family of ["tee", "longSleeve", "crewneck", "hoodie", "zipHoodie", "polo"] as const) {
      const both = ["Left Sleeve", "Right Sleeve"];
      assert.deepEqual(keepOfferedPlacements(both, family), both, family);
      for (const id of both) assert.deepEqual(keepOfferedPlacements([id], family), [id], family);
    }
    assert.ok(!placementsFor("youthTee").some(({ id }) => id.includes("Sleeve")));
    assert.deepEqual(togglePlacement(["Left Sleeve", "Right Sleeve"], "Left Sleeve"), ["Right Sleeve"]);
  });

  test("tapping a picked placement takes it off", () => {
    assert.deepEqual(togglePlacement(["Front", "Back"], "Back"), ["Front"]);
  });
});

describe("switching garments", () => {
  test("an oversize front becomes a full front on a hoodie", () => {
    assert.deepEqual(keepOfferedPlacements(["Oversize Front", "Back"], "hoodie"), ["Front", "Back"]);
  });

  test("an oversize back stays on a hoodie, zip or polo and becomes a full back on a youth shirt", () => {
    assert.deepEqual(keepOfferedPlacements(["Oversize Back"], "hoodie"), ["Oversize Back"]);
    assert.deepEqual(keepOfferedPlacements(["Left Chest", "Oversize Back"], "zipHoodie"), ["Left Chest", "Oversize Back"]);
    assert.deepEqual(keepOfferedPlacements(["Oversize Front", "Oversize Back"], "polo"), ["Left Chest", "Oversize Back"]);
    assert.deepEqual(keepOfferedPlacements(["Front", "Oversize Back"], "youthTee"), ["Front", "Back"]);
  });

  test("a collar back is dropped on a hoodie, the rest kept", () => {
    assert.deepEqual(keepOfferedPlacements(["Left Chest", "Collar Back"], "hoodie"), ["Left Chest"]);
  });

  test("text this file does not know is kept for the shop to read", () => {
    assert.deepEqual(keepOfferedPlacements(["Inside tag"], "hoodie"), ["Inside tag"]);
  });

  test("a tee keeps everything", () => {
    assert.deepEqual(
      keepOfferedPlacements(["Oversize Front", "Collar Back"], "tee"),
      ["Oversize Front", "Collar Back"]
    );
  });
});
