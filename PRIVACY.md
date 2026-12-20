# LKNZMZD PriceGuard privacy notes

Version 1.2.0 · 20 December 2026

## What the extension stores

PriceGuard keeps watched product links, names, product identifiers when available, prices, currencies, delivery amounts, seller reference prices, optional targets or percentage thresholds, timestamps, recent alerts, check status and preferences in local Chrome extension storage. A small preview can be stored if the listed product image is already loaded and the browser permits reading it. Otherwise the watchlist shows a store monogram.

Clicking the toolbar icon reads structured offer data and page metadata in the current top-level page. The current page title and URL help you confirm a listing. The extension does not request browsing history or read form entries. Use only public product links. Review any parameters in a link before saving it. The URL filter blocks common private paths and parameters, but cannot recognize every store's private link format.

## What goes online

- By default a saved watch has automatic checks off. When you enable checks, the extension asks Chrome for access to that store's HTTPS host. It requests the saved listing directly, without cookies, HTTP credentials or a referrer. The shop can receive the URL, IP address and ordinary network metadata. A visit opened by clicking the store link is an ordinary browser visit and can include your login session.
- A manual catalog import sends a SHA-256 digest of the normalized product URL in the request path to the HTTPS host you enter. The operator can match the digest against known links. Send requests only to catalogs you trust. No target, alert preferences or local price history are uploaded.
- The extension has no analytics, advertising SDK, account system, default catalog provider or cloud synchronization. It uses no remote scripts. The sample demo works in memory and needs no network.

## Website shortcuts

The optional PriceGuard website runs at **priceguard.lknzmzd.com**. Its hosting provider, Cloudflare, handles ordinary web requests, including IP addresses, paths and browser headers. PriceGuard adds no tracking pixels, analytics or advertising. The website calculator runs in the current page. The hosted demo uses temporary sample data, separate from the installed extension.

When you choose **Connect website** in the extension, it opens a five-minute invitation. The extension ID and one-time code travel in the URL fragment. The page removes the fragment before asking you to connect. Confirmation stores a random access code in extension storage and the corresponding website local storage for this browser profile. No account or cloud database is required. Do not share a connection link.

Website buttons can open the watchlist, a blank product form, the alerts inbox and settings. The connection checks status and can be disconnected. It does not expose products, saved URLs, prices, notifications or backups to the site. Site buttons cannot change a watch, approve access to stores or request a background price check.

Use **Settings → Website shortcuts → Disconnect** to revoke access, even if the website is offline. The website connection menu can also disconnect while the extension is installed. Clearing website storage removes its saved key. Reconnect from the extension to replace a lost key. Removing the extension does not clear unrelated website storage.

## Permissions

| Chrome permission | Use |
| --- | --- |
| activeTab, scripting | On a toolbar click, inspect product information in the active page |
| storage | Keep the local watchlist and settings |
| alarms | Schedule checks for opted-in products |
| notifications | Show qualifying drops on this device |
| Optional HTTPS host access | Read a store or catalog after the user selects it and grants access |

## Exported data

**Export history CSV** writes the product link, name and recorded amounts, currency, timestamps and sources to the device. **Save backup** downloads a JSON copy of the watchlist and alert rules. These files are unencrypted. Store them privately and delete them separately when no longer needed. Removing PriceGuard cannot erase earlier downloads.

Importing a backup reads the selected file locally and previews the entries before confirmation. Existing product links are skipped. The imported watches have no automatic checks until you enable them. The file cannot grant permissions or restore system notifications.

## Controls and retention

Turn off **Automatic checks** on a product to stop background requests. PriceGuard asks Chrome to release the host permission after the last automatic watch on that host is switched off or deleted. Catalog access is released after import unless an automatic watch uses the same host. You can also review site access under the extension's Chrome settings.

Turn off **Desktop notifications** to keep product names and prices out of new system notifications. The alerts inbox and badge remain available. **Clear** in Alerts removes saved alerts. **Remove product** erases that product, its history and associated alerts. Removing the extension removes its local extension storage. Already delivered OS notifications or independent catalog files may persist outside this storage.

The watchlist is local to the Chrome profile and has no separate password or encryption layer. Anyone with access to that unlocked profile may be able to read it.
