# SalesFinder AI

**Beauty product discovery and price comparison for the Irish market.**

SalesFinder AI helps users discover skincare, makeup, perfume and haircare products, view product information, and compare manually checked prices from Irish retailers when matching observations are available.

The application combines public beauty product data, historical community price observations and a manual retailer-price workflow. It does not claim to show live retailer prices or stock availability.

## Screenshots

### Home — featured price comparison

The Home screen highlights the La Roche-Posay comparison so users can immediately see how the price comparison feature works.

<p align="center">
  <img src="docs/screenshots/05-Home-Featured-Price-Comparison.webp" alt="SalesFinder AI Home screen with the featured La Roche-Posay price comparison" width="100%" />
</p>

### Product search and categories

<p align="center">
  <img src="docs/screenshots/02-Product-Search-MISSHA.webp" alt="Product search results for MISSHA" width="49%" />
  <img src="docs/screenshots/01-Haircare-Category-Results.webp" alt="Haircare category results" width="49%" />
</p>

### Favourites and AI Beauty Assistant

<p align="center">
  <img src="docs/screenshots/03-Favourites-Screen.webp" alt="Favourites screen" width="49%" />
  <img src="docs/screenshots/04-AI-Beauty-Assistant-Results.webp" alt="AI Beauty Assistant response" width="49%" />
</p>

## Contributors

- **Barbara Campos**
- **Ruby Souza**

## Main features

### Product discovery

- Search the Open Beauty Facts catalogue by product name or brand.
- Browse **Skincare**, **Makeup**, **Perfume** and **Haircare** categories.
- View available product images, brand names, barcodes, descriptions and pack sizes.
- Browse products even when no price observations are available.

### Retailer price comparison

- Compare manually checked retailer prices when matching records are available.
- Match products by exact barcode and exact pack size.
- Compare prices only within the same currency; EUR and GBP are kept separate.
- Sort qualifying prices from lowest to highest.
- Show the retailer, recorded price, currency, check date and product-page link when supplied.
- Highlight the lowest recorded price only when at least two distinct retailers have comparable observations.

The CSV importer is configured for these retailers:

- Boots Ireland
- Superdrug
- Brown Thomas
- Arnotts
- Roches Pharmacy
- CH Tralee

These retailer records do **not** mean that live retailer feeds or partnerships are connected. In this project, retailer prices are added through the manual CSV workflow.

### Price comparison example

The project includes a manually checked comparison for:

**La Roche-Posay Anthelios UVMUNE 400 Face & Body Hydrating Milk**  
Brand: LA ROCHE-POSAY · Barcode: `3337875917872` · Size: 150 ml

| Retailer | Recorded price |
|---|---:|
| Roches Pharmacy | **€24.99** |
| CH Tralee | €25.00 |

**Lowest recorded price:** €24.99 at Roches Pharmacy.  
**Difference:** €0.01.  
**Checked:** 26 December 2026.

These are dated manual observations, not live prices. Retailers may change prices or availability after the check date.

### Open Prices historical observations

Open Prices provides community-reported price observations. Where matching data is available, the app can show the price, currency, observation date, shop or location, and source information.

Open Prices records are displayed separately from manually checked retailer prices. Historical community observations are not live retailer offers and do not confirm current stock.

### AI Beauty Assistant

The AI Beauty Assistant uses the Google Gemini API to answer beauty-related questions and provide product suggestions across skincare, makeup, perfume and haircare. A Gemini API key is required for AI responses.

### Other features

- Favourites saved locally with AsyncStorage.
- Recent search and product-view activity.
- Product detail views.
- Category browsing and paginated product results.

## Data sources and APIs

| Service | How SalesFinder AI uses it |
|---|---|
| [Open Beauty Facts](https://world.openbeautyfacts.org/) | Product catalogue information, including names, brands, barcodes, images, categories and sizes when available. |
| [Open Prices](https://prices.openfoodfacts.org/) | Historical, community-reported price observations. |
| [Google Gemini](https://ai.google.dev/gemini-api/docs) | AI Beauty Assistant responses. |

Open Beauty Facts and Open Prices public read endpoints do not require a paid subscription or API key. Gemini requires an API key configured on the backend.

## Price matching rules

To avoid comparing different products by mistake:

1. The barcode must match exactly.
2. The pack size and normalized unit must match exactly.
3. Prices are compared only in the same currency. EUR and GBP are never mixed or automatically converted.
4. A comparison requires records from at least two different retailers.
5. Prices are sorted from lowest to highest within the same currency.
6. If only one retailer has a valid record, the app explains that there is not enough data for a comparison.

Manual retailer observations are labelled **MANUALLY CHECKED** and include their check date. They are not automatically refreshed and may become outdated.

## Manual retailer price import

Retailer prices are added using a local CSV file. The committed template is:

`backend/data/manual-retailer-prices.template.csv`

Copy it to:

`backend/data/manual-retailer-prices.csv`

The populated local CSV is excluded from Git by `.gitignore`. Do not commit the filled CSV or your `.env` file.

The CSV supports the product barcode, name, brand, exact size and unit, retailer, store location, observed price, currency, product URL, check date/time and evidence reference.

The importer validates product details against Open Beauty Facts, checks the barcode and size, and records the product, retailer mapping and price observation in a database transaction. It also avoids duplicate observations.

From the `backend` directory, run:

```powershell
npm run prices:import
```

Only enter prices that have actually been checked. The application does not scrape retailer websites or generate fictional prices.

## Technology stack

**Frontend**
- React Native
- Expo
- Expo Router
- TypeScript

**Backend and database**
- Node.js
- Express.js
- MySQL 8
- `mysql2`

**External services**
- Open Beauty Facts API
- Open Prices API
- Google Gemini API

**Local and application storage**
- AsyncStorage for favourites on the device.
- A backend JSON file for recent activity, associated with the app installation ID.
- MySQL for product, retailer and manual price-observation records.

## Requirements

- Node.js and npm.
- MySQL 8.0 or a compatible version for database features.
- A Google Gemini API key for the AI Beauty Assistant.

## Installation and configuration

Clone the repository and install the frontend dependencies:

```powershell
git clone https://github.com/BaarbCampos/SalesFinder-AI-CA2.git
cd SalesFinder-AI-CA2
npm install
```

Install backend dependencies and create the local environment file:

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` with your own local settings:

```env
PORT=3000
GEMINI_API_KEY=your_gemini_api_key

DB_HOST=localhost
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=salesfinder
```

Never commit `.env` or real credentials to GitHub.

## Database setup

Create the database in MySQL if it does not already exist:

```sql
CREATE DATABASE IF NOT EXISTS salesfinder;
```

From the `backend` directory, apply the database migrations:

```powershell
npm run db:migrate
```

The migrations create the product, retailer and price-observation tables and apply the additional retailer comparison changes. Existing database records are preserved.

## Running the application

**1. Start the backend** from the `backend` directory:

```powershell
npm start
```

The backend uses port `3000` by default.

**2. Start the frontend** in a second terminal from the project root:

```powershell
npx expo start
```

Press `w` to open the web application in a browser. Alternatively, run:

```powershell
npx expo start --web
```

Keep the backend terminal running while using the app.

## Tests and checks

Run backend tests from the `backend` directory:

```powershell
npm test
```

Run TypeScript checks and lint from the project root:

```powershell
npx tsc --noEmit
npm run lint
```

## Current limitations

- Irish Open Prices data depends on community submissions and may be limited.
- Many catalogue products do not have Irish price observations.
- Manually checked retailer prices must be added and updated through the CSV workflow.
- No automatic or authorised live retailer price feeds are connected.
- Historical observations do not guarantee current prices or stock availability.
- Open Beauty Facts product records may have incomplete information or missing images.
- AI responses require a configured Gemini API key and should be treated as suggestions, not guaranteed facts.

## Project repository

[SalesFinder AI — GitHub repository](https://github.com/BaarbCampos/SalesFinder-AI-CA2)

## References

- [Open Beauty Facts](https://world.openbeautyfacts.org/)
- [Open Beauty Facts API documentation](https://openbeautyfacts.github.io/openbeautyfacts-server/api/)
- [Open Prices API](https://prices.openfoodfacts.org/api)
- [Open Prices API documentation](https://github.com/openfoodfacts/open-prices/blob/main/API.md)
- [Google Gemini API documentation](https://ai.google.dev/gemini-api/docs)
- [Expo documentation](https://docs.expo.dev/)
- [React Native documentation](https://reactnative.dev/docs/getting-started)

Open Prices data is provided under the Open Database License (ODbL 1.0). Source attribution is included in the application where the data is displayed.

## License

See the repository's `LICENSE` file for the project's licence information.
