# 06 · LKNZMZD PriceGuard

PriceGuard 1.2.0 is a Manifest V3 extension for desktop Chrome 120 and later. It tracks individual product links, compares discounts with recorded prices, calculates delivery-inclusive totals and sends price-drop alerts. Your watchlist stays in this Chrome profile. The optional online features work independently of each other.

[Chrome ZIP](downloads/PriceGuard-Chrome.zip) · [Interactive demo](downloads/PriceGuard-Demo.html) · [SHA-256 checksums](downloads/SHA256SUMS) · [Privacy](PRIVACY.md)

[Cloudflare setup guide](CLOUDFLARE.md) · [Website ZIP](downloads/PriceGuard-Cloudflare.zip)

## New in 1.2.0

- Publish a responsive PriceGuard website on Cloudflare. It includes a working demo, delivery calculator, interactive example chart, installation help, extension download and privacy page.
- After deployment at **priceguard.lknzmzd.com**, open the PriceGuard toolbar menu on the homepage. Click **Connect website** and confirm in the new tab within five minutes. You can also start from **Watchlist → Settings → Website shortcuts**.
- Use the four website buttons to open the watchlist, add-product form, alerts and settings in desktop Chrome. Saved items and history stay in the extension. Revoke access from either side. The preview URLs support the demo, calculator and downloads.
- Website publication and updating an unpacked Chrome installation are separate operations. See [Cloudflare setup and verification](CLOUDFLARE.md) and [upgrade instructions](#back-up-or-upgrade-an-installation).

## Features introduced in 1.1.0

- Switch **Price history** between **Item** and **Delivered**. A dashed line marks your target total. Unknown delivery costs create gaps and stay out of the delivered statistics.
- When a product gets cheaper but shipping cancels the saving, PriceGuard shows the change in each cost and flags the product under **Needs review**.
- Set a minimum percentage drop for each product. Open **Price alert**, clear the target total, then enter a whole percentage from 1 to 99. Leave both blank for any drop.
- Choose **Product actions → Export history CSV** to save one product’s full history. The file includes currency, UTC timestamps, item prices, delivery, totals, reference prices and sources. Missing figures remain blank.
- Use **Settings → Watchlist backup** to save or import a JSON file. Review the list before confirming. Duplicates are skipped. Existing watches stay intact. New watches start with online checks disabled.
- Listings with several products or offers can be recognized when exactly one structured URL matches the selected page. Member-only and ambiguous offers require review.

## Install and try it

1. Extract the Chrome ZIP into a permanent folder. Open **chrome://extensions**, enable **Developer mode**, choose **Load unpacked** and select the folder containing **manifest.json**. Pin PriceGuard for quick access.
2. On a public product page, select your size or variant and click PriceGuard. Verify the name, item price, currency and delivery charge. Enter **0** for free delivery. Leave it empty if unknown. Choose a fixed delivery fee if the shop's public price excludes your destination.
3. Enter a target total or leave that field blank for any drop. Click **Track product**, then **Open watchlist**. You can also use **Add product** in the watchlist to record a URL and amounts manually.
4. To refresh prices automatically, turn on **Automatic checks** for that product. Approve access to its store when Chrome asks. PriceGuard tries an immediate check. In **Settings** choose a check interval of 1, 3, 6, 12 or 24 hours. The default is six hours.
5. For sites that hide prices from public requests, use **Record price** or reopen the product and click the extension. The product menu also opens all readings, imports history or removes the product.
6. Review alerts under **Alerts**. Click an alert to see that product. Disable desktop notifications in **Settings** if you prefer the inbox and toolbar badge.

The standalone demo opens directly in a modern browser. It contains six fictional price histories. With the headphones selected, choose **Simulate drop**. The item falls from €249.00 to €224.10. Delivery stays at €4.99, so the resulting €229.09 crosses the €240 target. Check **Alerts** for the new entry. Changes stay in the demo tab and disappear on reload. The extension starts with an empty watchlist.

## How to read the numbers

| Feature | Behavior |
| --- | --- |
| Item price | The price for one item, before delivery. The optional crossed-out price is the seller's reference price. |
| Delivered total | Item price plus known delivery. Taxes or fees outside the listing, membership conditions and coupons can change checkout totals. |
| Watchlist | Displays the delivered total when available, otherwise the item price. The percentage shows the last observed change on a comparable basis. |
| History | Item or delivered-price observations over the 7, 30 or 90 days ending at the latest reading. Hover, touch, or use the arrow keys on a focused chart. The mean is calculated over observations. A line between two observations does not establish a price at intermediate times. |
| Any drop | A lower delivered total triggers an alert. If both observations lack delivery costs, the item prices are compared and the notification says so. A change between known and unknown shipping does not trigger an alert. |
| Minimum drop | Compares consecutive readings on the same cost basis. A threshold of 10% fires when €100 falls to €90. Two separate 5% drops will not trigger it. |
| Target | The delivered total must move from above the target to at or below it. A known shipping cost is required for both observations. It can trigger again after the total rises above the target. |
| Discount check | Looks at the lowest recorded item price on earlier calendar days within the preceding 30 days. With at least three earlier days it flags a discount that exceeds the reduction from the observed low by at least five percentage points. A crossed-out price at or below the current price is flagged separately. |

For example, a store price of €249 against a reference of €349 suggests 28.7% off. Against an observed low of €259 the reduction is 3.9%. Open **Discount check** to see how the comparison was made. This is a signal to review an offer. It cannot verify the merchant's entire price history or intent.

## Coverage and limits

- Structured data support includes JSON-LD Product with a single Offer, selected price specifications, product price metadata and simple price microdata. Ambiguous offers, unavailable items, changed currencies and mismatched product identifiers can require manual review. Always verify the variant. Some pages reuse one identifier or URL for multiple variants.
- Automatic checks make a cookie-free HTTPS request for the approved listing. Background checks read static HTML without running store JavaScript. Login-only offers, location-specific shipping, redirects, bot checks, pages over 4 MB and apps that render prices only after loading may require manual checks. Page capture and public requests can show different offers.
- The extension schedules checks while Chrome runs. Sleep, connectivity, a long queue or browser scheduling can delay a check. A 15-minute alarm processes up to 20 due products at a time, grouping by shop. Failed checks keep the last valid reading. Use **Check now** to retry. No push service runs when Chrome is closed.
- The extension keeps up to 80 products, 800 readings per product and 150 recent alerts in local extension storage. A full history can cover less than 90 days with frequent checks. One normalized link identifies a watch. Normalization removes common campaign keys while preserving other parameters. No exchange-rate conversion is attempted.
- See [PRIVACY.md](PRIVACY.md) for what leaves the device and how to remove data. See [CATALOG.md](CATALOG.md) for optional self-hosted history.

## Back up or upgrade an installation

To update an unpacked installation, first back up the watchlist if your installed version offers that option. Extract the new Chrome archive into the same permanent extension folder. Reload PriceGuard under **chrome://extensions** in the same profile. Keep the existing extension installed to retain local data.

Backups include the normalized product URLs, names, variant identifiers when present, currency, price readings, target or percentage rule, notification preference and fixed-shipping choice. They omit thumbnails, prior notifications, global preferences and host permissions. Restore accepts PriceGuard JSON files up to 8 MB within the 80-product cap. A malformed entry cancels the entire import. Store backups privately.

## Develop and verify

Use Node.js 24 LTS and npm. The toolchain includes TypeScript, React, Vite, esbuild, Vitest and Playwright.

```sh
npm ci
npx playwright install chromium
npm run check
```

| Command | Result |
| --- | --- |
| `npm run dev` | Opens the interactive sample in Vite |
| `npm test` | Runs the pricing, extraction, URL and import tests |
| `npm run build` | Checks types, renders icons, writes the extension to `dist/`, the portable demo to `preview/` and the optional collector to `tools/` |
| `npm run build:web` | Builds the extension and static site, creates the offline website preview and packages the Cloudflare ZIP |
| `npm run test:browser` | After building the website, tests the demo, popup, worker, dashboard, catalog collector, website and extension installation |
| `npm run check` | Runs all three verification steps in order |
| `npm run package` | Rebuilds the Chrome ZIP, portable demo and checksums inside **downloads/** |

Set **CHROMIUM_PATH** to test a specific Chromium executable. If the machine provides only a headless shell without the extension system, **PRICEGUARD_SHELL=1** explicitly skips the native installation check. The included GitHub Actions workflow uses full Chromium by default. See [VERIFY.md](VERIFY.md) for coverage and manual checks.

To create the Chrome ZIP, archive the contents of **dist/** so that **manifest.json** is at the ZIP root. The optional server utility and the demo are separate from the Chrome build. No API key, project account or signing key is needed to run it.

### Code map

- **src/model.ts** implements currency handling, watchlist state, observations and alerts.
- **src/extract.ts** and **src/online.ts** extract structured offers and validate online checks.
- **src/worker.ts** coordinates alarms, store access, serialized storage changes and Chrome notifications.
- **src/popup.tsx**, **src/dashboard.tsx**, **src/forms.tsx** and **src/Chart.tsx** implement the browser UI.
- **src/feed.ts** and **scripts/catalog.ts** handle the optional history catalog.
- **src/demo.tsx** and **src/art.tsx** provide sample data and illustrations for the demo and website.
- **src/site.ts**, **src/websiteWorker.ts** and **src/SiteSettings.tsx** manage the optional website connection.
- **website/** contains the public page, styles, browser code and headers. **scripts/site.mjs** builds the Cloudflare assets.
- **NOTICES.txt** contains bundled dependency licenses.

Chrome developer references cover [temporary page access](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab), [permissions](https://developer.chrome.com/docs/extensions/reference/api/permissions), [extension network requests](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests), [alarms](https://developer.chrome.com/docs/extensions/reference/api/alarms) and [notifications](https://developer.chrome.com/docs/extensions/reference/api/notifications).
