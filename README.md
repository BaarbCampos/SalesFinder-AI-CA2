# SalesFinder AI

AI-powered beauty shopping and offers discovery mobile application.

## Run locally

1. Install the root dependencies with `npm install`.
2. In `backend/`, install dependencies with `npm install` and copy `.env.example` to `.env`. Add a valid `GEMINI_API_KEY` to `backend/.env` to enable assistant replies.
3. Start the backend from `backend/` with `npm start` (port 3000 by default).
4. In the project root, start Expo with `npx expo start`.

The app defaults to `http://localhost:3000`. To use a physical device, set `EXPO_PUBLIC_API_URL` to the backend machine's reachable LAN URL before starting Expo, for example `http://192.168.1.20:3000`. This variable contains only a server address; never put the Gemini key in the Expo app.

## Search history

The app keeps a randomly generated installation identifier in AsyncStorage. The backend uses that identifier to keep searches and product views separate, recording up to the latest 100 events for each installation in `backend/data/user-history.json`. The AI assistant uses recent searches and viewed product names/categories as preference context; a product view does not confirm availability or price. Use **Clear history** in the assistant to remove history for this installation.

Open Beauty Facts product information is attributed in the product view and search screens. Its data may be incomplete and is not a source of prices or availability.

Run backend tests from `backend/` with `npm test`; run the frontend type check from the root with `npx tsc --noEmit` and lint with `npx expo lint`.
