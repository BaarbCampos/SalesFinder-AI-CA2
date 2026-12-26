# SalesFinder AI

SalesFinder AI is an Irish beauty product discovery and price comparison app. Users can browse Open Beauty Facts products whether or not a price has been recorded, then compare manually checked Irish retailer observations when available. Open Prices community observations remain a separate historical source.

## Contributors

- Barbara Campos
- Ruby Souza

## What the app does

- Opens on product search and discovery from Open Beauty Facts, with All, skincare, makeup, perfume and haircare filters. Search results are paginated and do not require price observations.
- Shows manually checked retailer comparisons on Product Details, including actual recorded retailer URLs, size, date/time, source and location when provided.
- Shows Open Prices records in a separate historical community observations section on Product Details.
- Lets users save favourites on their device and records recent searches and product views by installation ID.
- Provides an AI Beauty Assistant that uses Gemini and available product catalogue information.

Open Prices records are community-reported historical observations. They are not live retailer prices and do not confirm current stock. Boots Ireland, Superdrug, Brown Thomas, Arnotts, Roches Pharmacy and CH Tralee do not have live price feeds connected in this project. The app does not scrape retailer sites or invent retailer offers or purchase links. No manually checked retailer price observations are currently recorded in the local database, so no real retailer comparison has yet been demonstrated.

## Price matching and comparison

Open Prices and Open Beauty Facts have separate roles: Open Prices supplies observations; Open Beauty Facts supplies catalogue product details. Price observations are accepted only for an exact barcode, Ireland (`IE`), and EUR currency. Each discovered barcode must resolve to the matching Open Beauty Facts product, and its observed pack size must exactly match the product size; different sizes are never treated as equivalent.

Observations are called a comparison only when there are at least two records from distinct Open Prices locations. Comparable observations sort from lowest to highest. One observation is shown as insufficient data to compare; zero matching observations are shown as none found. A discount and savings are shown only when the source provides a valid previous price greater than the observed price and marks the record as discounted. These records remain historical community reports, not live offers or stock confirmation.

Open Prices data attribution is provided in the app. Open Prices data is licensed under ODbL 1.0; see the [Open Prices API](https://prices.openfoodfacts.org/api/v1) for the public data source.

### Manual retailer price comparison

SalesFinder AI also supports owner-collected retailer observations through a local CSV importer. It does not scrape retailer sites or connect live feeds. Only enter prices you personally checked on a publicly accessible product page. Imported observations are labelled **MANUALLY CHECKED**, show their check date and location, and can become outdated. They are separate from Open Prices community observations and any authorized retailer-feed observations.

The committed, header-only template is `backend/data/manual-retailer-prices.template.csv`. Copy it to `backend/data/manual-retailer-prices.csv`; the filled-in local file is ignored by Git. Keep barcode values as text to preserve leading zeroes. Each row must include the exact barcode, canonical product name and brand, exact size and unit, configured retailer, positive price, EUR or GBP, check date and time, and an evidence reference. `checked_at` accepts `YYYY-MM-DD HH:mm[:ss]` or ISO-8601 with a timezone; timezone-bearing values are stored in UTC. A product URL is optional but must be an HTTPS URL on that retailer's domain. Currency must match the configured retailer currency. Prices in different currencies are never converted or ranked together.

From the `backend` directory, import the CSV with:

```powershell
npm run prices:import
```

Before the first import on an existing database, configure the local MySQL connection and run `npm run db:migrate` from `backend` once so the additive store-location migration is applied.

The importer reports inserted rows, duplicate observations and rejected rows. It first checks `beauty_products` by exact barcode. If no row exists, it looks up that barcode in Open Beauty Facts, requires an exact returned barcode and usable canonical name, brand and unambiguous supported pack size, then requires the CSV fields to match before inserting the canonical product with `product_data_source='open_beauty_facts'`. Existing products are reused only when name, brand and normalized size match. It creates the product, retailer mapping and price observation in one transaction. If Open Beauty Facts cannot verify the barcode or size, the row is rejected without creating records. It does not change retailer affiliate approval. Duplicate identity uses the matched retailer product, amount, currency and checked timestamp. Existing history is retained.

To add the first real Boots price, copy the template to the local CSV. Manually check the public Boots product page and use its genuine barcode, then look up that barcode in Open Beauty Facts to copy the canonical product name, brand and exact pack size into the row. Enter `Boots Ireland`, the actually observed EUR price, optional store location and product URL, the actual check date/time, and a source/evidence reference. Run the command above. The importer will verify the Open Beauty Facts record and create the canonical product, Boots mapping and manual observation together. Confirm it reports one imported row. To add a second retailer observation for that same exact product, append another row with the same barcode and canonical size, the second retailer's real observed currency and price, its actual check time and evidence reference, then run the importer again. Product Details compares prices automatically only when at least two distinct retailers have observations in the same currency; multiple observations at one retailer do not qualify. If only one retailer is present, the app says more retailer prices are needed.

Supported CSV retailer names are `Boots Ireland` (EUR), `Superdrug` (GBP), `Brown Thomas` (EUR), `Arnotts` (EUR), `Roches Pharmacy` (EUR), and `CH Tralee` (EUR). Roches Pharmacy URLs must use HTTPS on `rochespharmacy.ie`; CH Tralee URLs must use HTTPS on `chtralee.com`. Those two retailers are initialized as `not_configured` with no affiliate network; manual observations do not require affiliate approval. These names and domains reflect configured records, not retailer partnerships or stock checks. The store location is recorded separately from the evidence reference.

## Technology and architecture

- **Frontend:** React Native, Expo, Expo Router and TypeScript.
- **Backend:** Node.js and Express, with public integrations for Open Beauty Facts and Open Prices.
- **AI:** Google Gemini through the backend; configure a Gemini API key to use AI responses.
- **Database:** MySQL tables for beauty products, retailer mappings and retailer price observations. Open Prices observations are fetched from the public API and are not stored in these MySQL tables.
- **Device data:** favourites use AsyncStorage; recent activity is stored by installation ID in a backend JSON file under `backend/data/`.

The MySQL tables store manual retailer mappings and observations. Configured retailer rows do not mean a retailer feed is connected or that a price or stock status is available.

## Requirements

- Node.js and npm.
- MySQL only if using the MySQL migration or MySQL-backed catalogue/retailer functionality.
- A Gemini API key only if using the AI Assistant.

Open Beauty Facts and Open Prices public read requests do not require accounts, API keys or paid services.

## Install and configure

From the project root, install the frontend and backend dependencies:

```powershell
npm install
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` for the features you plan to use. `backend/.env.example` contains placeholders only:

| Variable | Purpose |
| --- | --- |
| `PORT` | Backend port; the example uses `3000`. |
| `GEMINI_API_KEY` | Gemini credential for AI responses. Replace the placeholder with your own key. |
| `DB_HOST` | MySQL host. |
| `DB_USER` | MySQL user. |
| `DB_PASSWORD` | MySQL password. |
| `DB_NAME` | MySQL database name. |
| `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` | Optional local-development setting. Set to `true` only with `DB_HOST=localhost` or `127.0.0.1`; remote databases need TLS or a trusted server public key instead. |

The Open Beauty Facts and Open Prices integrations do not use credentials. For the frontend, set `EXPO_PUBLIC_API_URL` only when the backend is not reachable at the automatically selected development host on port 3000. Use a URL reachable from the device or browser running the app.

## Database migration

MySQL is not required for public product search or Open Prices discovery. If you need the MySQL tables, configure the database variables in `backend/.env`, ensure the database exists, then run this from the `backend` directory:

```powershell
npm run db:migrate
```

The migration applies `backend/src/data/schema.sql` and the additive migrations in `backend/src/data/migrations/`, creating the existing product and retailer comparison tables when absent, adding the nullable `price_observations.store_location` field for manual observations, and safely initializing additional manual retailers without changing existing retailer rows. It preserves existing price history and does not connect any retailer to a live price feed. Do not run the legacy `backend/src/data/seed.js` for real product discovery.

## Run the app

Start the backend from the `backend` directory:

```powershell
npm start
```

In a second terminal, from the project root, start Expo:

```powershell
npm start
```

To start the web target directly, run `npm run web` from the project root. For a physical device, make sure the backend host is reachable over the network; use `EXPO_PUBLIC_API_URL` if the automatically selected host is not suitable.

## Checks and tests

Run the backend test suite from `backend`:

```powershell
npm test
```

Run TypeScript checking and lint from the project root:

```powershell
npx tsc --noEmit
npm run lint
```

## Known limitations

- Irish Open Prices coverage is community submitted and may be sparse. Many catalogue products have no matching observations.
- Open Beauty Facts records can be incomplete, including missing images, brands or sizes.
- Historical prices do not establish current price, availability or stock.
- No authorized live retailer feeds are connected for Boots Ireland, Superdrug, Brown Thomas, Arnotts, Roches Pharmacy or CH Tralee.
- The AI Assistant requires a configured Gemini API key.

## License

See [LICENSE](LICENSE). Open Prices observations are attributed in the app and used under ODbL 1.0.
