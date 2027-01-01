import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { renderToStaticMarkup } from "react-dom/server";

import PayChoice from "../features/PayChoice";
import QuoteConfirmationScreen from "../features/QuoteConfirmation";
import { defaultApparelQuote } from "../lib/apparel";
import { defaultOrder } from "../lib/order";
import { inPersonFigures, type PayInPerson } from "../lib/pay-less";

/**
 * What the customer reads about paying less, and about paying at the shop.
 * The real components, rendered. See tests/pay-in-person.test.ts for what the
 * server does with the choice.
 */

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;|&rsquo;|’/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+([.,])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

const hoodies = inPersonFigures({ cardTotal: 1050, saving: 31.5, deposit: false });
const big = inPersonFigures({ cardTotal: 6000, saving: 170, deposit: true });

function confirmation(extra: {
  payUrl?: string;
  amount?: number;
  deposit?: boolean;
  payLess?: PayInPerson | null;
  payInPerson?: PayInPerson | null;
}) {
  return renderToStaticMarkup(
    <QuoteConfirmationScreen
      quoteConfirmation={{
        quoteNumber: "GS-20261229-TEST",
        receivedAt: "2026-12-29T18:00:00Z",
        message: "",
        printavoCreated: true,
        checkout: extra.payUrl
          ? { ready: true, payUrl: extra.payUrl, amount: extra.amount, deposit: extra.deposit }
          : null,
        payLess: extra.payLess ?? null,
        payInPerson: extra.payInPerson ?? null,
      }}
      order={defaultOrder}
      isApparelSubmitted
      isApparelRequest={false}
      apparelEstimateBasis="exact"
      isSignsSubmitted={false}
      signsQuote={{ designs: [] } as never}
      signsTotal={null}
      signsFeeTotal={0}
      signsSaving={0}
      apparelQuote={{ ...defaultApparelQuote, promo: "hoodie-50", quantity: 50 }}
      selectedGarmentLabel="Hoodie"
      selectedSsColor={null}
      apparelPricing={{ total: 1050, unitPrice: 21, lines: [] } as never}
      unitPrice={0}
      copyStatus="idle"
      emailHref="mailto:shop@example.com"
      onCopy={() => {}}
      onStartNew={() => {}}
      onBackToBuilder={() => {}}
    />
  );
}

describe("the question before submit", () => {
  const html = renderToStaticMarkup(
    <PayChoice onlineTotal={1050} inPerson={hoodies} value="online" onChange={() => {}} />
  );
  const text = textOf(html);

  test("both ways, both prices, both savings", () => {
    assert.match(text, /How would you like to pay\?/);
    assert.match(text, /Pay online \$1,050\.00/);
    assert.match(text, /Pay by bank transfer and we refund \$31\.50 once it clears\./);
    assert.match(text, /Pay at the shop with cash or a check \$1,018\.50 You save \$31\.50\./);
    assert.match(text, /then pay at 47 Canal Street, Salem\. We start once it's paid\./);
  });

  test("a real radio group, online ticked to begin with", () => {
    assert.equal(html.match(/type="radio"/g)?.length, 2);
    assert.equal(html.match(/checked=""/g)?.length, 1);
    assert.match(html, /<legend/);
  });

  test("a deposit order asks for half each way, and says so", () => {
    const deposit = textOf(
      renderToStaticMarkup(
        <PayChoice onlineTotal={6000} inPerson={big} value="in-person" onChange={() => {}} />
      )
    );
    assert.match(deposit, /Pay online \$3,000\.00 Half now\. The rest of your \$6,000\.00/);
    assert.match(deposit, /\$2,915\.00 Half to start\. The rest of your \$5,830\.00/);
  });

  test("nothing saved, nothing claimed", () => {
    const deal = textOf(
      renderToStaticMarkup(
        <PayChoice
          onlineTotal={264.24}
          inPerson={inPersonFigures({ cardTotal: 264.24, saving: 0, deposit: false })}
          value="online"
          onChange={() => {}}
        />
      )
    );
    assert.doesNotMatch(deal, /save|refund|\$0\.00/i);
    assert.match(deal, /Pay at the shop with cash or a check \$264\.24/);
  });
});

describe("the last screen", () => {
  test("paying online: the button, then the two ways to pay less", () => {
    const text = textOf(
      confirmation({ payUrl: "https://pay.example/1", amount: 1050, payLess: hoodies })
    );
    assert.match(text, /Pay now — \$1050\.00/);
    assert.match(text, /Two ways to pay \$31\.50 less/);
    assert.match(text, /Bank transfer \(ACH\): choose it on the payment page\. We refund \$31\.50 once it clears\./);
    assert.match(text, /Check or cash: skip the button and bring \$1,018\.50 to 47 Canal Street, Salem\./);
    assert.doesNotMatch(text, /Pay at the shop Your order/);
  });

  test("paying at the shop: what to bring, and no button to pay", () => {
    const html = confirmation({ payInPerson: hoodies });
    const text = textOf(html);
    assert.match(text, /Pay at the shop Your order is in\. Pay when you stop by\./);
    assert.match(text, /Bring cash or a check \$1,018\.50 That's \$31\.50 less than paying by card\./);
    assert.match(text, /Gorilla Printing, 47 Canal Street, Salem\./);
    assert.match(html, /href="tel:\+19787457755"/);
    assert.doesNotMatch(text, /Pay now|Payment link|bank transfer/i);
  });

  test("a repeat whose balance could not be read shows no figure rather than $0.00", () => {
    const text = textOf(
      confirmation({ payInPerson: { total: 0, due: 0, saving: 0, deposit: false } })
    );
    assert.match(text, /Bring cash or a check/);
    assert.doesNotMatch(text, /\$0\.00/);
  });

  test("an order with neither reads exactly as it did", () => {
    const text = textOf(confirmation({}));
    assert.match(text, /Quote received Your request was sent to Gorilla Printing\./);
    assert.doesNotMatch(text, /Pay at the shop|Two ways to pay/);
  });
});
