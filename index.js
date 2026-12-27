const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

// 1. Tu lista curada de IDs raros / promos / archivo
// Aquí solo agregas o quitas IDs sin tener que tocar Roblox Studio
const CURATED_ITEMS = [
  { id: 102791988633538, category: "Gift Card", note: "Top Hat of Gift Cards Past (Dic 2026)" },
  { id: 124727635686515, category: "Temporada", note: "Gorra de Stupa de Arena (Songkran)" },
  { id: 2713326463,      category: "Evento 2019", note: "Power Eyes (Zombie Rush)" },
  { id: 3061027322,      category: "Evento 2019", note: "Super Social Shades" }
  // Aquí puedes ir pegando los IDs de tus Cuernos, Faraón, Fish and Chips, etc.
];

// Memoria caché para no saturar la API de Roblox
let cachedData = null;
let lastFetchTime = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutos

// Función que consulta el estado actual de los ítems en el catálogo de Roblox
async function fetchItemDetails() {
  const now = Date.now();
  if (cachedData && (now - lastFetchTime < CACHE_DURATION)) {
    return cachedData;
  }

  const results = [];

  for (const item of CURATED_ITEMS) {
    try {
      const response = await fetch(`https://economy.roblox.com/v2/assets/${item.id}/details`);
      if (!response.ok) continue;

      const data = await response.json();

      results.push({
        id: item.id,
        name: data.Name || "Desconocido",
        description: data.Description || "",
        category: item.category,
        note: item.note,
        isForSale: data.IsForSale || false,
        price: data.PriceInRobux || 0,
        isLimited: data.IsLimited || data.IsLimitedUnique || false,
        created: data.Created || "",
        updated: data.Updated || ""
      });
    } catch (error) {
      console.error(`Error consultando el ID ${item.id}:`, error.message);
    }
  }

  cachedData = results;
  lastFetchTime = now;
  return results;
}

// Ruta principal de prueba (para comprobar que el bot está vivo en Render)
app.get('/', (req, res) => {
  res.send('Auto-Bot de Caza de Rarezas activo 🚀');
});

// Ruta JSON que consumirá tu juego en Roblox Studio
app.get('/items', async (req, res) => {
  try {
    const items = await fetchItemDetails();
    res.json({
      success: true,
      count: items.length,
      lastUpdated: new Date(lastFetchTime).toISOString(),
      items: items
    });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Error obteniendo ítems de Roblox' });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en el puerto ${PORT}`);
});
