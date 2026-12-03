const API_URL = "http://localhost:3000";

export interface BeautyProduct {
  id: string;
  name: string;
  brand: string;
  categories: string;
  ingredients: string;
  image: string;
  quantity: string;
  countries: string;
}

export async function sendMessageToAI(
  message: string,
  history: { role: "user" | "ai"; text: string }[] = []
): Promise<string> {
  const response = await fetch(`${API_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Unable to contact SalesFinder AI.");
  }

  return data.reply;
}

export async function searchBeautyProducts(query: string): Promise<BeautyProduct[]> {
  const response = await fetch(
    `${API_URL}/api/beauty-products/search?q=${encodeURIComponent(query)}`
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Search failed.");
  }

  return data.products ?? [];
}
