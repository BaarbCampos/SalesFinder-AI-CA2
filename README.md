# SalesFinder AI

SalesFinder AI is a student project for discovering beauty products. It combines a small sample catalogue, online product records and an AI chat assistant in a mobile-first app that can also run on the web.

## Project Objectives

- Make it easier to find beauty products by name or search term.
- Show product details, including ingredients when Open Beauty Facts provides them.
- Give users a way to ask for beauty product suggestions in everyday language.
- Keep a recent search and product-view history so the assistant can use it as preference context.
- Let users save featured sample products as favourites during the current app session.

## Main Features

- **Product search:** Search Open Beauty Facts by text. Search results can be opened to view available product information.
- **Featured products and filters:** Browse the built-in sample catalogue. Filter by category and sample price range, or sort by rating or price.
- **Beauty product information:** View fields such as brand, categories, ingredients, image, quantity and countries when present in the Open Beauty Facts record.
- **AI Beauty Assistant:** Send a message to the backend and receive a Gemini-generated reply. Product-related requests can use matching products from the demo catalogue and Open Beauty Facts.
- **Product recommendations:** The backend can filter and sort demo products by category, maximum budget and search text. The assistant can also select relevant products from its catalogue matches. These recommendations are limited to products found in those catalogues.
- **Favourites:** Save or remove featured demo products and view them on the Favourites screen. Favourites are kept in app memory and are cleared when the app restarts.
- **Search history:** The backend records searches and views of online products. The assistant screen shows recent activity and offers a **Clear history** action. This history can provide context for assistant suggestions.

## Technologies Used

- **Expo** and **React Native** for the mobile and web interface.
- **TypeScript** for the frontend code.
- **Node.js** and **Express** for the backend API.
- **Gemini API** through Google's `@google/genai` package for assistant replies.
- **Open Beauty Facts API** for online beauty product search and product records.
- **AsyncStorage** for a generated installation identifier used to separate history between app installations.

## How the Application Works

1. Start the Express backend and the Expo app.
2. Browse featured sample products, or enter a search term to request online results from Open Beauty Facts.
3. Open an online result to see the details available in its product record. The app records the search and product view through the backend.
4. Open the AI Beauty Assistant and ask a question. The app sends the message and installation identifier to the backend.
5. The backend reads recent activity, looks for relevant catalogue products when the request names a product category, and asks Gemini to prepare a reply.
6. Save featured products to Favourites if desired. This list lasts only for the current app session.

## Project Structure

```text
.
├── App.tsx                         # App screens, navigation state and session favourites
├── app.json                        # Expo app configuration
├── index.ts                        # App entry point
├── package.json                    # Frontend dependencies and commands
├── assets/                         # App icon and splash assets
├── src/
│   ├── components/                 # Shared interface components
│   ├── data/products.ts            # Featured demo products
│   ├── navigation/AppNavigator.tsx # Navigation component (the app currently switches screens in App.tsx)
│   ├── screens/                    # Home, search, product, favourites and assistant screens
│   ├── services/api.ts             # Requests from the app to the backend
│   └── types/Product.ts            # Frontend product types
└── backend/
    ├── server.js                   # Express app and API setup
    ├── package.json                # Backend dependencies and commands
    ├── .env.example                # Example backend environment settings
    └── src/
        ├── controllers/            # Request handlers
        ├── data/products.js        # Backend demo product catalogue
        ├── routes/                 # Product, recommendation and history routes
        └── services/               # Gemini, Open Beauty Facts and history logic
```

The backend creates `backend/data/user-history.json` when it saves activity. This file is generated at runtime and is not included in the project source.

## Installation and Setup

### Requirements

- Node.js and npm.
- An internet connection for package installation, Open Beauty Facts searches and Gemini replies.
- A Gemini API key to use the AI assistant.

### 1. Install frontend packages

From the project root, run:

```bash
npm install
```

### 2. Configure and start the backend

In a second terminal, run:

```bash
cd backend
npm install
```

Copy `backend/.env.example` to `backend/.env`. Set `GEMINI_API_KEY` to your own key in that local file. You can set `PORT` to choose another backend port; it defaults to `3000`.

Start the backend from the `backend` folder:

```bash
npm start
```

Keep this terminal open while using the app. Do not put the Gemini key in the frontend or commit your `.env` file.

### 3. Start the Expo app

From the project root, run:

```bash
npx expo start
```

Use the Expo terminal options to open the app on a device, emulator or web browser.

By default, the frontend connects to `http://localhost:3000`. For a physical device, set `EXPO_PUBLIC_API_URL` to the backend computer's reachable network address and port before starting Expo. For example:

```text
EXPO_PUBLIC_API_URL=http://192.168.1.20:3000
```

The example address is only a placeholder. The device and backend computer must be able to reach each other on the network.

## APIs and Data Sources

- **Open Beauty Facts:** The backend searches its public beauty product database and requests product fields used by the app. The code also supports looking up a product by barcode through the backend API. Online records may have missing fields. Open Beauty Facts is not used as a source of current prices or stock availability.
- **Gemini API:** The backend sends assistant requests to Gemini and returns the generated text to the app. A Gemini key must be configured on the backend. Gemini replies may vary and should be treated as suggestions.
- **Local demo catalogue:** Featured product names, descriptions, prices and ratings come from project data files. They are sample data and are not live shop listings. The backend's recommendation endpoint uses this catalogue for category, budget and text filtering.
- **Local history file:** The backend stores recent activity in `backend/data/user-history.json`, keyed by the installation identifier sent by the app. It keeps up to 100 events for each identifier. Clearing history removes activity for that identifier.

## Limitations

- Open Beauty Facts may not contain the product being searched for. Results depend on its database and network access.
- Product records may omit ingredients, categories, images, quantity, countries or other information. The app displays a message when some ingredient information is missing.
- Open Beauty Facts does not provide the app with current shop prices or product availability. A product record or assistant suggestion does not mean an item is in stock.
- Prices, ratings and descriptions in the featured catalogue are sample project data. They should not be treated as current offers.
- The assistant needs a working backend, internet access and a valid Gemini API key. Its replies can be incomplete or incorrect.
- Assistant recommendations are limited to relevant items found in the demo catalogue or Open Beauty Facts search results.
- Favourites are not saved between app restarts. Search and view history is stored by the backend in a local JSON file, rather than a managed database.

## Future Improvements

- Save favourites between sessions.
- Use a managed database for user history and product data.
- Add more product sources and improve product coverage.
- Add filters for ingredients, skin needs and other product details when reliable data is available.
- Add clearer product source and data freshness information.
- Improve error handling when the backend or external APIs cannot be reached.
- Add user accounts and synced preferences if the project later needs multi-device use.
