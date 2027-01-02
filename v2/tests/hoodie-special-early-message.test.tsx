/**
 * THE "REGULAR IS LOWER" MESSAGE SHOWS AT THE SIZES, NOT AT THE END.
 *
 * Found on the live page, 2026-12-29: 100 black hoodies went through the
 * details step with nothing said, so a customer would only have met the rule
 * after artwork and contact. It is said while the sizes are typed, with a
 * button that carries the order over to the regular price.
 */
import { strict as assert } from "node:assert";
import { describe, test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";

import { HoodieSpecialBuilder } from "../features/apparel/HoodieSpecial";
import { hoodieSpecialFieldErrors } from "../lib/hoodie-special";

const noop = () => {};

function builder(sizeTotal: number, garmentColor = "Black", printLocations = ["Front"]) {
  return renderToStaticMarkup(
    <HoodieSpecialBuilder
      garmentColor={garmentColor}
      printLocations={printLocations}
      inkColors="1 color"
      inkColorsByLocation={{}}
      sizeQuantities={{ M: sizeTotal }}
      sizeTotal={sizeTotal}
      artworkColorCount={null}
      artConfirmed={false}
      onConfirmArt={noop}
      onSelectColor={noop}
      onSelectSides={noop}
      hasBackFile={false}
      onSelectPlacement={noop}
      onSelectInk={noop}
      onStepSize={noop}
      onSetSize={noop}
      onResetSizes={noop}
      onLeave={noop}
      onTakeRegularPrice={noop}
    />
  );
}

describe("the special, at the sizes", () => {
  test("says the regular price is lower as soon as it is, with no submit", () => {
    const html = builder(100);
    assert.match(html, /At 100 hoodies our regular price is lower/);
    assert.match(html, /hoodie-special-take-regular/);
    assert.doesNotMatch(html, /surcharge|markup|\bcost\b/i);
  });

  test("and says nothing while the special is the better price", () => {
    for (const count of [0, 49, 50, 64]) {
      assert.doesNotMatch(builder(count), /hoodie-special-regular-lower/, String(count));
    }
  });

  test("the message appears at exactly the count the form refuses", () => {
    for (const color of ["Black", "White"]) {
      for (const printLocations of [["Front"], ["Front", "Back"]]) {
        for (let count = 50; count <= 130; count += 1) {
          const refused = Boolean(
            hoodieSpecialFieldErrors({
              quantity: count,
              sizeQuantityTotal: count,
              colorName: color,
              printLocations,
              inkColors: "1 color",
              today: "2026-12-29",
            }).quantity
          );
          assert.equal(
            builder(count, color, printLocations).includes("hoodie-special-regular-lower"),
            refused,
            `${count} ${color} ${printLocations.join("+")}`
          );
        }
      }
    }
  });
});
