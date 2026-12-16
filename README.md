# 1. Project Title

**SalesFinder AI – Beauty Product Discovery and Recommendation App**

# 2. Project Description

SalesFinder AI helps people discover beauty products and learn about them. Users can search for products, view available product information, and ask the AI Assistant for recommendations.

This is a product discovery app. It is not an online shop: users cannot buy products or check out in the app.

# 3. Technologies Used

- **Expo:** Runs the app during development and supports mobile and web use.
- **React Native:** Builds the app screens for mobile devices.
- **TypeScript:** Helps describe and check the app's data and code.
- **Node.js:** Runs the backend server.
- **Express:** Provides the backend routes used by the app.
- **MySQL:** Stores the backend's sample `products` table. The active app screens do not call the MySQL product routes directly. The AI recommendation service can read the table when matching products.
- **Open Beauty Facts API:** Supplies online beauty product information when records are available.
- **Google Gemini API:** Creates replies for the AI Beauty Assistant.
- **AsyncStorage:** Saves the device's favourite product IDs and installation ID locally.

# 4. Main Features

- **Home screen:** Shows featured products, search, filters, and a link to the AI Assistant.
- **Product search:** Searches Open Beauty Facts using a product name or search term.
- **Featured Products:** Shows items from the app's sample catalogue.
- **Category and price filters:** Filters featured sample products by category and sample price range. Users can also sort them by rating or price. These filters do not change online search results.
- **Product information:** Shows details available from the sample catalogue or an Open Beauty Facts record. Some details may be missing.
- **Favourites:** Users can save or remove featured products. Favourites are saved locally and remain after the app closes.
- **AI Beauty Assistant:** Users can ask beauty product questions and request recommendations.
- **Recent activity:** The Assistant screen shows recent searches and product views. Users can clear this history.

The app does not show confirmed live prices, stock, or purchase links.

# 5. Application Screens

- **Home:** Search online, browse featured products, use filters, and open product details.
- **Favourites:** View saved featured products and remove them from the list.
- **AI Assistant:** Chat about beauty products, see recent activity, and clear history.

# 6. APIs and Data

- Open Beauty Facts provides product records when available. Records can be incomplete.
- Google Gemini powers replies from the AI Assistant. Recommendations can use matching items from Open Beauty Facts and the backend catalogue.
- Featured products come from sample catalogue data in the project.
- Sample prices are examples. They are not live market prices.

# 7. Data Storage

- Favourite product IDs and an installation ID are saved on the device using AsyncStorage.
- Search and product-view history is saved by the backend in `backend/data/user-history.json`.
- MySQL stores the backend's sample products in a `products` table. The active frontend does not call the backend's MySQL product routes directly. The AI recommendation service may read this table when finding matching products; it can also use Open Beauty Facts results.

# 8. How to Run the Project (Windows)

You need Node.js and npm. To use the AI Assistant, you also need a Google Gemini API key. MySQL is only needed if you want to use the backend products table.

## Set up the backend

1. Open PowerShell in the project folder and install the backend packages:

   ```powershell
   cd backend
   npm install
   ```

2. Create the backend environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Open `backend/.env` and set `GEMINI_API_KEY` to your own key. The file also supports `PORT`, `DB_HOST`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`. The example uses port `3000` and database name `salesfinder`; update the database values to match your MySQL setup. Do not share or commit your key.

4. If using MySQL, create the database named in `DB_NAME`, then create and fill the sample products table from the `backend` folder:

   ```powershell
   node src/data/seed.js
   ```

5. Start the backend from the `backend` folder:

   ```powershell
   npm start
   ```

Keep this PowerShell window open.

## Set up the app

1. Open a second PowerShell window in the project folder and install the app packages:

   ```powershell
   npm install
   ```

2. Start Expo:

   ```powershell
   npm start
   ```

Expo shows options for opening the app on a device, emulator, or web browser. By default, the app connects to `http://localhost:3000`. For a physical phone, set `EXPO_PUBLIC_API_URL` before starting Expo to the backend computer's reachable address and port, for example `http://<computer-address>:3000`. Replace the placeholder with the computer's actual network address. Both devices must be on a network that lets the phone reach the computer.

# 9. Limitations

- Online product information depends on Open Beauty Facts and may be missing or incomplete.
- Some products do not have images or other details.
- Featured product prices are sample prices, not live prices.
- The app has no checkout, stock checking, or purchase links.
- AI recommendations may be incomplete or inaccurate.
- The AI Assistant needs a working backend, internet access, and a valid Gemini API key.

# 10. Future Improvements

- Add more products and improve product coverage.
- Add verified links to online retailers.
- Show clearer and more complete product information when available.
- Improve the search and browsing experience.

# 11. Project Team

- **Group member 1:** [Full name]
- **Group member 2:** [Full name]
