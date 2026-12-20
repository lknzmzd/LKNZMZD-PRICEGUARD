# PriceGuard 1.1.0 verification

The delivered build was type-checked and exercised with controlled listings. No purchase, deployment or store publication was performed.

| Check | Result |
| --- | --- |
| Vitest pricing, extraction, alerts, URL handling and imports | 49 passed |
| Playwright dashboard and demo, including a 360 px viewport | 8 passed |
| Packaged popup, dashboard and worker with simulated Chrome APIs and shop responses | 4 passed |
| Node history collector with fixture responses | 1 passed |
| Native unpacked extension in full Chromium | Requires full Chromium. See the Check PriceGuard workflow for the run associated with your commit. The local headless shell skips this test. |

The tests use synthetic prices. Native permission dialogs, real OS notification display, persistence across a Chrome restart and merchant compatibility are manual checks. Run **npm run check** with a full Playwright Chromium install to include the installation smoke test. The workflow under **.github/workflows** also runs this test.

## Desktop acceptance checks

1. Load the unpacked build in a test profile. Confirm a fresh watchlist is empty. Open a public single-offer listing and check the popup against the visible variant, price, currency and shipping.
2. Track the item with a €100 price and €5 delivery using a manual override if needed. Leave the target blank. In **Record price**, enter €98 plus €8 delivery. No alert should appear because the total rose from €105 to €106.
3. Enter €95 plus €8 delivery. Confirm the new €103 total, a single inbox entry, badge and system notification if allowed. Repeat the same reading and ensure the alert does not repeat. Open the notification to see the product.
4. Save a target of €100. A total of €101 should stay quiet. A subsequent €100 total should create one alert. A further drop to €99 should stay quiet until a price rises above the target again.
5. On a separate item, leave shipping blank and verify that the total reads **Unknown**. Enter 0 and verify free shipping. Switching the cost basis alone should cause no alert.
6. On a supported store, deny the optional access request and check that the watch is still usable manually. Grant access and verify an immediate update. Remove the permission from Chrome and verify checks stop. Restart Chrome and check the watchlist is still present.
7. Test a listing with multiple offers, changed currency, missing price or unavailable stock. An online check should leave the last valid data in place when the mismatch is detected.
8. Remove an item and confirm its history and alerts disappear. Check store access after removing the last automatic watch for the host.


9. In **Delivered** mode, compare the plot and stats with known totals. Confirm any unknown shipping cost breaks the line. In **Item** mode, confirm prices remain visible for those dates.
10. Clear a target and enter a 10% minimum. Check that €100 to €95 does not alert. A subsequent €95 to €85.50 should alert.
11. Download a CSV and compare the totals with all recorded prices. Save a JSON backup, restore it in a clean test profile, and verify that it requests no site permission. Reimport to verify duplicate handling.
