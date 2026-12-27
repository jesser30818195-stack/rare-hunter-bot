const express = require('express');
const app = express();
const PORT = process.env.PORT || 10000;

let cachedItems = [];
let lastFetch = 0;
const CACHE_TIME = 5 * 60 * 1000; // Actualiza cada 5 minutos

// Lista de clásicos / especiales / Gift Cards que rotan solos cada día en Cartel3 y Cartel4
// (Puedes agregar aquí más IDs cuando quieras, incluyendo el de la Valkiria de hielo)
const CLASSIC_POOL = [
  {
    id: 10945759528,
    name: "Top Hat of Gift Cards Past",
    category: "Gift Card",
    note: "Clásico / Gift Card",
    isForSale: false,
    price: 0,
    isLimited: false
  },
  {
    id: 13831559017,
    name: "Sand Stupa Cap",
    category: "Temporada",
    note: "Comprable",
    isForSale: true,
    price: 95,
    isLimited: false
  },
  {
    id: 1125510,
    name: "The Void Star",
    category: "Clásico",
    note: "Rotación diaria",
    isForSale: false,
    price: 0,
    isLimited: false
  }
];

// Palabras prohibidas en el nombre para filtrar ropa 3D si se cuela alguna
const BANNED_KEYWORDS = ["shirt", "pants", "jacket", "sweater", "shorts", "dress", "skirt", "shoes", "t-shirt", "layered", "3d clothing"];

// Verifica que el ítem cumpla tus reglas exactas
function isValidItem(item) {
  const restrictions = Array.isArray(item.itemRestrictions) ? item.itemRestrictions : [];

  // 1. NADA de Limiteds ni LimitedUnique
  if (restrictions.includes("Limited") || restrictions.includes("LimitedUnique")) {
    return false;
  }

  // 2. Nada de ropa 3D por nombre
  const lowerName = (item.name || "").toLowerCase();
  if (BANNED_KEYWORDS.some((word) => lowerName.includes(word))) {
    return false;
  }

  // 3. Permitir los que son comprables directo (precio > 0) o tengan mención de Gift Card
  const isForSale = item.priceStatus !== "Off Sale" && typeof item.price === "number" && item.price > 0;
  const isGiftCard = lowerName.includes("gift card") || (item.description || "").toLowerCase().includes("gift card");

  return isForSale || isGiftCard;
}

// Elige 2 ítems distintos de CLASSIC_POOL según el día del año (rota solo cada 24h)
function getDailyClassics() {
  if (CLASSIC_POOL.length <= 2) return CLASSIC_POOL;
  const dayIndex = Math.floor(Date.now() / (24 * 60 * 60 * 1000));
  const first = CLASSIC_POOL[dayIndex % CLASSIC_POOL.length];
  const second = CLASSIC_POOL[(dayIndex + 1) % CLASSIC_POOL.length];
  return [first, second];
}

async function fetchHybridItems() {
  const now = Date.now();
  if (cachedItems.length > 0 && (now - lastFetch) < CACHE_TIME) {
    return cachedItems;
  }

  let newestItems = [];

  try {
    // Category=11 = Accesorios (ya excluye camisas/pantalones/ropa 3D), CreatorTargetId=1 = Roblox, SortType=3 = Más recientes
    const url = "https://catalog.roblox.com/v1/search/items/details?Category=11&CreatorTargetId=1&CreatorType=User&SortType=3&Limit=30";
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" }
    });

    if (response.ok) {
      const data = await response.json();
      if (data && Array.isArray(data.data)) {
        const filtered = data.data.filter(isValidItem);

        newestItems = filtered.slice(0, 2).map((item) => {
          const isForSale = item.priceStatus !== "Off Sale" && typeof item.price === "number" && item.price > 0;
          const lowerName = (item.name || "").toLowerCase();
          const isGiftCard = lowerName.includes("gift card") || (item.description || "").toLowerCase().includes("gift card");

          return {
            id: item.id,
            name: item.name || "Ítem Nuevo",
            category: isGiftCard ? "Gift Card" : "Nuevo de Temporada",
            note: "Auto-detectado",
            isForSale: isForSale,
            price: isForSale ? item.price : 0,
            isLimited: false
          };
        });
      }
    }
  } catch (err) {
    console.error("Error consultando catálogo:", err.message);
  }

  const dailyClassics = getDailyClassics();
  // Une los 2 nuevos + los 2 clásicos rotativos (máximo 4 para tus 4 carteles)
  const combined = [...newestItems, ...dailyClassics].slice(0, 4);

  cachedItems = combined;
  lastFetch = now;
  return cachedItems;
}

app.get('/', (req, res) => {
  res.send('Auto-Bot Híbrido Rare Hunter activo 🚀 (Temporada + Rotación Diaria)');
});

app.get('/items', async (req, res) => {
  const items = await fetchHybridItems();
  res.json({
    success: true,
    count: items.length,
    items: items
  });
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en el puerto ${PORT}`);
});
