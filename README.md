# Hindsight

A small website for practising share trading with made-up companies. It is free, has no sign-up and needs no server.

**Every company and price is invented.** They come from a random number program in this folder, not from a stock exchange or data provider. This is for learning only and is not investment advice.

## What you can do

- **Guess the chart:** decide whether to buy or stay out, then watch what happens next.
- **Companies:** look through fifty invented companies and their price charts.
- **Test a rule:** run a simple trading rule over 14 years of invented prices, with charges included.
- **Practise:** trade ₹1,00,000 of pretend money through 250 market days and compare it with buying once and holding.

Your results are saved only in your own browser. The typeface is loaded from Google Fonts.

## Open it

Visit https://shishirshastry.github.io/hindsight/ or download the folder and double-click `index.html`.

## How results are worked out

A rule decides at the day's closing price and trades at the next day's opening price, made 0.05% worse. It buys whole shares only. Charges follow a typical Indian delivery order as of December 2026. Income tax is left out.

Results on invented prices show how a rule behaves. They do not show how it would do in a real market.

## Make new companies and prices

Needs Python with numpy and pandas, and Node.js.

    python3 build/make_data.py
    node build/rules.js
