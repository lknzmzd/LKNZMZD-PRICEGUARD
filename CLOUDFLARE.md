# Publish PriceGuard on Cloudflare

PriceGuard 1.2.0 includes a public website, a sample watchlist, a privacy page and a Chrome extension download. The proposed address is **priceguard.lknzmzd.com**. The website is static. Your browser extension stores real products and handles price checks. No database, merchant keys, API server, scheduled Worker or public extension ID is required.

**Choose one publishing method.** Use the GitHub connection for automatic updates to the site. Use the ZIP if you prefer to upload each release yourself. Connecting a production branch enables publication on future pushes. Review the build and access settings before you enable it.

| Goal | Use |
| --- | --- |
| Publish updates from GitHub | [Workers Static Assets](#publish-from-github) |
| Upload a prebuilt site | [Cloudflare Pages Direct Upload](#upload-the-zip) |
| Try a download locally | [Chrome extension ZIP](downloads/PriceGuard-Chrome.zip) or [standalone sample](downloads/PriceGuard-Demo.html) |
| Check a release before publishing | [Local verification](#local-verification) |

## Publish from GitHub

1. Sign in to the Cloudflare account that manages **lknzmzd.com**. Under **Workers & Pages**, create a Worker and choose the option to import a Git repository.
2. Connect GitHub. Give Cloudflare access to **lknzmzd/LKNZMZD-PRICEGUARD** and select that repository. Limit access to the project you intend to deploy.
3. Enter the settings below. Keep dependency installation enabled. Use a fresh Worker unless you have already reserved this name for PriceGuard. The name must agree with [wrangler.jsonc](wrangler.jsonc).
4. Select **Deploy**. Check the build log for **Cloudflare website ready**. Visit the generated preview URL and try the calculator, demo, downloads and privacy page. Extension connections are disabled on preview hosts.
5. On the Worker, go to **Settings → Domains & Routes → Add → Custom Domain**. Enter **priceguard.lknzmzd.com**. Confirm that the zone is active and that the name is free. If an existing record serves another application, stop and check its owner before changing anything. Cloudflare provisions the DNS record and certificate for the custom domain.
6. Once HTTPS works, complete [Connect Chrome](#connect-chrome). Check the production URL again after the next update.

| Build setting | Value |
| --- | --- |
| Worker name | `lknzmzd-priceguard` |
| Production branch | `main` |
| Root directory | Repository root, leave the default |
| Build command | `npm run build:web` |
| Deploy command | `npx --yes wrangler@4.176.0 deploy` |
| Node.js | 24, specified by [the Node version file](.node-version). If needed, set the build variable `NODE_VERSION=24` |
| Assets | `./site-dist` as configured in [wrangler.jsonc](wrangler.jsonc) |
| Application secrets and bindings | None |

Use Cloudflare's own Git integration for its deployment credentials. Keep tokens out of source, the browser bundle, build logs and screenshots. The GitHub Actions workflow runs tests and a Wrangler dry run. It cannot publish a site by itself.

## Upload the ZIP

1. Download [PriceGuard-Cloudflare.zip](https://github.com/lknzmzd/LKNZMZD-PRICEGUARD/raw/refs/heads/main/downloads/PriceGuard-Cloudflare.zip). It has **index.html** and **_headers** at the archive root. The Chrome ZIP is a different file inside the site's downloads folder.
2. Open **Workers & Pages** in Cloudflare. Create a **Pages** project and select the drag-and-drop or direct-upload option. Choose a project name such as **lknzmzd-priceguard**.
3. Upload the ZIP, deploy it and check the generated **pages.dev** URL. There is no build command for an already built archive.
4. In the Pages project, select **Custom domains → Set up a custom domain**. Enter **priceguard.lknzmzd.com** and follow Cloudflare's DNS instructions. Associate the hostname in Pages before adding any manual CNAME. Use only one Cloudflare project for this hostname.
5. Each time you update, create a new deployment with the new website ZIP. Moving a Direct Upload project to Git integration requires creating a new project.

## Connect Chrome

1. Visit the deployed homepage in desktop Chrome 120 or newer. Choose **Download for Chrome**. Extract the ZIP into a permanent folder. Open **chrome://extensions**, enable **Developer mode**, choose **Load unpacked** and select the folder containing **manifest.json**. Pin PriceGuard. This is a manual installation.
2. On the PriceGuard homepage, click the PriceGuard toolbar icon and choose **Connect website**. Alternatively, open the extension's **Watchlist → Settings → Website shortcuts → Connect website**.
3. In the tab that opens, select **Connect PriceGuard** within five minutes. Verify **Connected** in the shortcuts section. Use a fresh invitation if it expires. Do not copy or share the connection link.
4. Use the site buttons in this Chrome profile. The header button opens the watchlist. The **Connected** menu lets you disconnect.

| Homepage button | What opens in the extension |
| --- | --- |
| Watchlist | Your saved products, price history and totals |
| Add a product | An empty form where you choose the URL and confirm the numbers |
| Price alerts | The alerts inbox |
| Settings | Preferences, backups and connection controls |

The extension grants only these launch actions plus connection management. Its one-time invitation travels in the URL fragment, which the page removes. Approval creates a local code for this profile. Reconnecting replaces the old code. The page never receives watchlist contents, merchant permissions, product links, alert text or backups. Disconnect in the extension to revoke the connection even when the website is offline. See [Privacy](PRIVACY.md).

## Local verification

From the repository root with Node.js 24 and npm, run

```sh
npm ci
npx playwright install chromium
npm run check
npx --yes wrangler@4.176.0 deploy --dry-run
```

For a website build only, run `npm run build:web` after installing dependencies. For interactive local testing run `npx --yes wrangler@4.176.0 dev --local` and open the printed local URL. The optional self-contained **preview/PriceGuard-Website.html** also opens directly in a browser. Local shortcuts explain how to connect after deployment.

The build packages only the contents of **site-dist/** into **downloads/PriceGuard-Cloudflare.zip**. It also produces **downloads/PriceGuard-Chrome.zip** and the standalone demo. The GitHub workflow publishes a downloadable artifact for each build output. Never point the public directory at the whole repository, **dist/** or **preview/**.

## Production checks

- Open **/** on the custom domain. Confirm HTTPS, the expected version and the absence of unexpected redirects. Select **7D**, **30D** and **90D** on the sample chart.
- Change delivery from €12 to €4 in the calculator. The €2 increase should become a €6 saving. Under **/demo/**, select **Simulate drop**. The delivered total should become €229.09.
- Check **/privacy/** and **/downloads/SHA256SUMS**. Verify that **/downloads/PriceGuard-Chrome.zip** downloads a ZIP with **manifest.json** at its root. The checksum list covers the Chrome ZIP and the portable demo.
- Open a missing path and confirm HTTP 404. Verify that the homepage returns the Content Security Policy from [website/_headers](website/_headers). Keep injected third-party scripts and automatic script rewriting off on this host.
- Connect the extension. Test all four buttons, leaving a moment between launches. Disconnect and confirm the next button offers setup again. The saved watchlist should be unchanged.

## Troubleshooting and rollback

| Symptom | Action |
| --- | --- |
| Cloudflare cannot find the assets | Use the repository root and `npm run build:web`. Check the first build error and the Node version. |
| Page loads but buttons show preview instructions | Check for the exact HTTPS hostname and root path. Local files, other subdomains, workers.dev and pages.dev cannot connect. |
| Pairing expired or blocked | Use the same Chrome profile for both tabs. Check extension version 1.2 or newer and allow site storage. Start a fresh invitation from Settings. |
| Site works but a download is an HTML file | Check the ZIP root and remove any rewrite that sends missing files to the homepage. Preserve **_headers**, **404.html** and the downloads directory. |
| Need the old website | Redeploy a previously verified commit through your Git workflow, or upload the previous website ZIP to the same Pages project. Verify the advertised extension version and checksums. |

Website releases do not update a manually installed Chrome extension. Back up the watchlist, extract the new extension ZIP over the same permanent extension folder and click **Reload** in **chrome://extensions**. Keep the installation in the same profile to retain local data.

To change the hostname, update **SITE** in [src/site.ts](src/site.ts) and **externally_connectable.matches** in [public/manifest.json](public/manifest.json) together. Search for the old hostname in the interface, documentation and tests. Rebuild and distribute both packages, then reconnect. Keep the allowed origin specific to your own site. If you give up the hostname, remove the connection from the extension before releasing the domain.

## Platform references

[Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/get-started/) · [Git build settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [Worker custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) · [Static headers](https://developers.cloudflare.com/workers/static-assets/headers/) · [Pages uploads](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Pages domains](https://developers.cloudflare.com/pages/configuration/custom-domains/) · [Chrome website messaging](https://developer.chrome.com/docs/extensions/develop/concepts/messaging) · [Chrome manifest rules](https://developer.chrome.com/docs/extensions/reference/manifest/externally-connectable)
