# Optional self-hosted history

PriceGuard can build history on a computer that stays online, even while the user's browser is closed. This optional collector runs as a scheduled Node command against an operator-maintained list of public products. An HTTPS static host serves the resulting JSON files. No service is deployed or contacted by default.

## Operator setup

1. Run `npm ci` and `npm run build` in the source folder using Node.js 22.12 or later.
2. Create a private **products.json** file containing a JSON array of public HTTPS listing URLs. Replace this illustrative URL with a listing you are permitted to check.

```json
["https://shop.example/products/headphones?variant=black"]
```

3. Run this command from the project directory.

```sh
node tools/catalog.mjs products.json ./catalog
```

4. Schedule that command with a task scheduler, for example once daily. Keep the output folder persistent and use only one writer at a time. Review failures in the job log. A change of identifier or currency stops the collector appending to that product's file.
5. Serve only the catalog output folder on an HTTPS static host using the standard port. Handle the contents as public. Each file contains a full product URL, name, identifier, currency, observed prices, delivery if available, reference price if present and timestamps. Keep private links and personalized offers out of the catalog. No signing keys are included.
6. In the extension, select a product, open the three-dot menu and choose **Import shop history**. Enter the HTTPS directory URL, for example `https://prices.example/catalog/`, then approve that host.

Use a curated public list. Do not feed user-submitted URLs directly into the job. Restrict its network access to the intended public stores. Observe each shop's published access limits.

## Data contract

The filename is the lowercase hexadecimal SHA-256 digest of the UTF-8 normalized product URL, followed by **.json**. The hash is a lookup key and does not guarantee secrecy. Use the same variant URL at both ends. The document contains **url** and an **entries** array. Amounts are integer minor units and timestamps are Unix milliseconds.

```json
{
  "url": "https://shop.example/products/headphones?variant=black",
  "entries": [
    {
      "at": 1797163200000,
      "name": "Headphones",
      "identity": "sku:black",
      "currency": "EUR",
      "price": 24900,
      "delivery": 499,
      "list": 34900
    }
  ]
}
```

Each file retains up to 800 observations. Imports accept up to 500 KB. The extension checks the URL, currency and saved identifier or name. It selects the first eligible observation for each previously unrecorded local date within 90 days before the latest local reading. Imports never trigger retroactive alerts or replace the latest price. Reimport manually to fill additional missing dates. The browser continues to handle live checks and notifications independently.
