# SalesFinder AI

SalesFinder AI is an Irish beauty product discovery app with community-reported historical price observations. Its goal is to help people find beauty products, identify them by barcode and pack size, and review real Irish prices when the Open Prices community has submitted matching records.

## Contributors

- Barbara Campos
- Ruby Souza

## What the app does

- Searches and browses the Open Beauty Facts catalogue, including skincare, makeup, perfume and haircare categories. Catalogue products remain discoverable even when they have no price observations.
- Shows products with Irish Open Prices observations in the Home screen's **Price observations** mode. Product details come from Open Beauty Facts; historical prices come from Open Prices.
- Offers a separate **Search products** mode for general and category-specific product discovery.
- Lets users save favourites on their device and records recent searches and product views by installation ID.
- Provides an AI Beauty Assistant that uses Gemini and available product catalogue information.

Open Prices records are community-reported historical observations. They are not live retailer prices and do not confirm current stock. Boots Ireland, Superdrug, Brown Thomas and Arnotts do not have live price feeds connected in this project. The app does not scrape retailer sites or invent retailer offers or purchase links.

## Price matching and comparison

Open Prices and Open Beauty Facts have separate roles: Open Prices supplies observations; Open Beauty Facts supplies catalogue product details. Price observations are accepted only for an exact barcode, Ireland (`IE`), and EUR currency. Each discovered barcode must resolve to the matching Open Beauty Facts product, and its observed pack size must exactly match the product size; different sizes are never treated as equivalent.

Observations are called a comparison only when there are at least two records from distinct Open Prices locations. Comparable observations sort from lowest to highest. One observation is shown as insufficient data to compare; zero matching observations are shown as none found. A discount and savings are shown only when the source provides a valid previous price greater than the observed price and marks the record as discounted. These records remain historical community reports, not live offers or stock confirmation.

Open Prices data attribution is provided in the app. Open Prices data is licensed under ODbL 1.0; see the [Open Prices API](https://prices.openfoodfacts.org/api/v1) for the public data source.

## Technology and architecture

- **Frontend:** React Native, Expo, Expo Router and TypeScript.
- **Backend:** Node.js and Express, with public integrations for Open Beauty Facts and Open Prices.
- **AI:** Google Gemini through the backend; configure a Gemini API key to use AI responses.
- **Database:** MySQL tables for beauty products, retailer mappings and retailer price observations. Open Prices observations are fetched from the public API and are not stored in these MySQL tables.
- **Device data:** favourites use AsyncStorage; recent activity is stored by installation ID in a backend JSON file under `backend/data/`.

The MySQL retailer tables and comparison service are retained for future authorized data sources. Retailer rows configured in the schema are pending approval; they do not mean a retailer feed is connected or that offers are available.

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

The Open Beauty Facts and Open Prices integrations do not use credentials. For the frontend, set `EXPO_PUBLIC_API_URL` only when the backend is not reachable at the automatically selected development host on port 3000. Use a URL reachable from the device or browser running the app.

## Database migration

MySQL is not required for public product search or Open Prices discovery. If you need the MySQL tables, configure the database variables in `backend/.env`, ensure the database exists, then run this from the `backend` directory:

```powershell
npm run db:migrate
```

The migration applies the SQL in `backend/src/data/schema.sql`, creating the existing product and retailer comparison tables when absent and recording the migration version. It does not connect any retailer to a live price feed. Do not run the legacy `backend/src/data/seed.js` for real product discovery.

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
- No authorized live retailer feeds are connected for Boots Ireland, Superdrug, Brown Thomas or Arnotts.
- The AI Assistant requires a configured Gemini API key.

## License

See [LICENSE](LICENSE). Open Prices observations are attributed in the app and used under ODbL 1.0.
