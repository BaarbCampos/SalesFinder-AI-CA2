# SalesFinder AI

**SalesFinder AI** is a beauty product discovery and price comparison application focused on the Irish market.

The application allows users to discover real beauty products, explore skincare, makeup, perfumes and haircare, and compare manually checked retailer prices when matching price observations are available.

The goal is to help users identify where a beauty product has the lowest recorded price and access the retailer's product page.

## Contributors

- Barbara Campos
- Ruby Souza

## Main Features

### Product Discovery
- Search real beauty products using the Open Beauty Facts database.
- Browse products by category: Skincare, Makeup, Perfume and Haircare.
- Search by product name or brand.
- View product images, brands, descriptions, barcodes and available sizes.
- Browse products even when no price observations are available.

### Retailer Price Comparison
- Compare manually checked prices from supported Irish retailers.
- Match products using exact barcodes and product sizes.
- Sort comparable prices from lowest to highest.
- Highlight the lowest observed price when at least two different retailers have valid observations in the same currency.
- Display retailer names, prices, currencies, check dates and product links.
- Keep historical price records for reference.

Supported retailers:
- Boots Ireland
- Superdrug
- Brown Thomas
- Arnotts
- Roches Pharmacy
- CH Tralee

Retailer records do not imply live retailer integrations or partnerships.

### Current Price Comparison Demonstration

The project successfully demonstrated a real manual price comparison for:

**Product:** La Roche-Posay Anthelios UVMUNE 400 Face & Body Hydrating Milk

- Barcode: 3337875917872
- Size: 150 ml
- Brand: LA ROCHE-POSAY

| Retailer | Observed Price |
|---|---:|
| Roches Pharmacy | €24.99 |
| CH Tralee | €25.00 |

**Lowest observed price:** €24.99 at Roches Pharmacy.

**Difference:** €0.01.

Both observations were manually checked on 26 December 2026.

These are historical manually checked observations, not live prices or confirmed current stock.

### Open Beauty Facts Integration

Open Beauty Facts provides the product catalogue, including:
- Product names and brands.
- Barcodes.
- Product images.
- Categories.
- Product quantities and sizes.

The integration uses public API endpoints and does not require a paid subscription or API key.

### Open Prices Integration

Open Prices provides community-reported historical price observations.

The application displays available observations with:
- Price and currency.
- Observation date.
- Shop or location.
- Available discount information.
- Source attribution.

Open Prices observations are kept separate from manually checked retailer prices. They do not confirm current retailer prices or product availability.

Open Prices data is provided under the Open Database License (ODbL 1.0), with attribution in the application.

### AI Beauty Assistant

The application includes an AI Beauty Assistant powered by Google Gemini.

It supports beauty-related questions and product recommendations across:
- Skincare
- Makeup
- Perfume
- Haircare

A Gemini API key is required to use AI responses.

### Other Features

- Favourites saved locally using AsyncStorage.
- Recent search and product-view history.
- Product detail pages.
- Category browsing.
- Expo Router navigation.

## Price Matching and Comparison Rules

SalesFinder AI follows strict matching rules to avoid incorrect comparisons.

- Products must have the same barcode.
- Product sizes and normalized units must match exactly.
- EUR and GBP prices are compared separately.
- Two observations from the same retailer do not count as a comparison between different retailers.
- Prices are sorted from lowest to highest within the same currency.
- A lowest-price label is displayed only when at least two distinct retailers have comparable observations.

When only one retailer has a recorded price, the application explains that more observations are needed.

Manually checked retailer observations are labelled **MANUALLY CHECKED** and include their check date.

They are not automatically updated and may become outdated.

## Manual Retailer Price Import

SalesFinder AI includes a CSV-based workflow for adding manually checked retailer prices.

The CSV template is located at:

`backend/data/manual-retailer-prices.template.csv`

Copy it to:

`backend/data/manual-retailer-prices.csv`

The local populated CSV is excluded from Git through `.gitignore`.

Each record supports:

- Product barcode.
- Product name.
- Brand.
- Exact size and unit.
- Retailer.
- Store location.
- Actual price.
- Currency.
- Product page URL.
- Date and time checked.
- Evidence reference.

The importer validates product information against Open Beauty Facts, creates the canonical product when it can verify the exact barcode and size, and stores the retailer mapping and price observation in a database transaction.

It also prevents duplicate observations.

To import prices, open a terminal in the `backend` directory and run:

```powershell
npm run prices:import
```

Only genuine manually checked prices should be entered.

The application does not scrape retailer websites or generate fictional prices.

## Technology Stack

### Frontend
- React Native
- Expo
- Expo Router
- TypeScript

### Backend
- Node.js
- Express.js
- MySQL
- mysql2

### External Services
- Open Beauty Facts API
- Open Prices API
- Google Gemini API

### Local Storage
- AsyncStorage for favourites.
- Backend JSON storage for recent activity.

## Requirements

- Node.js
- npm
- MySQL 8.0 or compatible version for database functionality.
- Google Gemini API key for AI Assistant functionality.

Open Beauty Facts and Open Prices public read requests do not require paid subscriptions or API keys.

## Installation and Configuration

Clone the repository:

```powershell
git clone https://github.com/BaarbCampos/SalesFinder-AI-CA2.git
cd SalesFinder-AI-CA2
```

Install frontend dependencies:

```powershell
npm install
```

Install backend dependencies:

```powershell
cd backend
npm install
```

Create the backend environment file:

```powershell
Copy-Item .env.example .env
```

Configure `backend/.env` with your own local settings:

```env
PORT=3000
GEMINI_API_KEY=your_gemini_api_key

DB_HOST=localhost
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=salesfinder
```

Never commit `.env` or real credentials to GitHub.

## Database Setup

Create the MySQL database if it does not already exist:

```sql
CREATE DATABASE IF NOT EXISTS salesfinder;
```

From the `backend` directory, run the database migration:

```powershell
npm run db:migrate
```

The migration creates the required product, retailer and price observation tables and applies the additional retailer comparison migrations.

Existing database records are preserved.

## Running the Application

### Start the Backend

From the `backend` directory:

```powershell
npm start
```

The backend runs on port 3000 by default.

### Start the Frontend

Open a second terminal in the project root:

```powershell
npx expo start
```

Press `w` to open the web application in the browser.

Alternatively:

```powershell
npx expo start --web
```

Keep the backend terminal running while using the application.

## Testing

Run backend tests:

```powershell
cd backend
npm test
```

Run TypeScript checks from the project root:

```powershell
npx tsc --noEmit
```

Run lint:

```powershell
npm run lint
```

## Current Limitations

- Irish Open Prices coverage depends on community submissions.
- Many beauty products do not have Irish price observations.
- Manually checked retailer prices must be entered and updated through the CSV workflow.
- No automatic or authorized live retailer price feeds are connected.
- Historical observations do not guarantee current prices or stock availability.
- Product information from Open Beauty Facts can be incomplete.
- AI responses require a configured Gemini API key.

## Repository

GitHub: https://github.com/BaarbCampos/SalesFinder-AI-CA2

## License

See the repository's LICENSE file. Open Prices data attribution and licensing requirements are respected in the application.