import { getStock, listCategories, previewCart, searchProducts } from "./store.js";

// Atajo para un objeto en modo estricto: todo obligatorio y sin extras.
const object = (properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false
});

const tool = (name, description, properties) => ({
  type: "function", name, description, strict: true, parameters: object(properties)
});

export const toolDefinitions = [
  tool("list_categories",
    "Lista las categorías y productos del catálogo. Úsala si preguntan qué se vende.",
    {}),
  tool("search_products",
    "Busca por nombre, categoría o ID. Devuelve precio e ID, pero no existencias.",
    { query: { type: "string" } }),
  tool("get_stock",
    "Consulta las existencias de un producto con el ID exacto del catálogo.",
    { product_id: { type: "string" } }),
  tool("preview_cart",
    "Valida existencias y calcula una vista previa. No crea pedidos ni reserva.",
    { items: {
        type: "array",
        items: object({ product_id: { type: "string" }, quantity: { type: "integer" } })
    } })
];

// Lista cerrada: el modelo solo puede activar estas funciones.
const handlers = new Map([
  ["list_categories", listCategories],
  ["search_products", searchProducts],
  ["get_stock", getStock],
  ["preview_cart", previewCart]
]);

export function executeTool(name, rawArguments) {
  const handler = handlers.get(name);
  if (!handler) return { ok: false, error: "Herramienta no autorizada." };
  let args;
  try {
    args = JSON.parse(rawArguments);
  } catch {
    return { ok: false, error: "Los argumentos de la herramienta no son JSON válido." };
  }
  try {
    return handler(args);
  } catch {
    return { ok: false, error: "No fue posible ejecutar la herramienta." };
  }
}