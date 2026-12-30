export const products = [
  { id: "P001", name: "Arroz blanco 1 kg", category: "Abarrotes", price: 4800, stock: 25, unit: "bolsa" },
  { id: "P002", name: "Leche entera 1 L", category: "Lácteos", price: 4200, stock: 18, unit: "caja" },
  { id: "P003", name: "Huevos AA x 12", category: "Refrigerados", price: 10500, stock: 12, unit: "cubeta" },
  { id: "P004", name: "Aceite vegetal 900 ml", category: "Abarrotes", price: 9200, stock: 10, unit: "botella" },
  { id: "P005", name: "Café molido 250 g", category: "Abarrotes", price: 14500, stock: 8, unit: "paquete" },
  { id: "P006", name: "Banano", category: "Frutas y verduras", price: 2800, stock: 30, unit: "kg" },
  { id: "P007", name: "Pechuga de pollo", category: "Carnes", price: 13900, stock: 9, unit: "kg" },
  { id: "P008", name: "Papel higiénico x 4", category: "Aseo", price: 8900, stock: 14, unit: "paquete" },
  { id: "P009", name: "Detergente líquido 1 L", category: "Aseo", price: 11900, stock: 7, unit: "botella" },
  { id: "P010", name: "Arepas blancas x 5", category: "Panadería", price: 5800, stock: 16, unit: "paquete" }
];
// Palabras que no ayudan a identificar un producto ("productos de aseo" -> "aseo").
const STOP_WORDS = new Set([
  "de", "del", "la", "el", "los", "las", "un", "una", "y", "en", "con", "para", "por",
  "producto", "productos", "articulo", "articulos",
  "que", "hay", "tienen", "tienes", "venden", "quiero"
]);

const MAX_QUANTITY = 20;

function normalize(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// Variantes simples de plural en español: huevos -> huevo, arroces -> arroz.
function termVariants(token) {
  const variants = new Set([token]);
  if (token.length > 3 && token.endsWith("s")) variants.add(token.slice(0, -1));
  if (token.length > 4 && token.endsWith("es")) variants.add(token.slice(0, -2));
  if (token.length > 4 && token.endsWith("ces")) variants.add(token.slice(0, -3) + "z");
  return [...variants];
}

export function searchProducts({ query }) {
  if (typeof query !== "string" || !query.trim()) {
    return { ok: false, error: "Escribe el nombre o la categoría que deseas buscar." };
  }

  const terms = normalize(query)
    .split(/[^a-z0-9]+/)
    .filter((token) => token && !STOP_WORDS.has(token));

  if (terms.length === 0) {
    return { ok: false, error: "Escribe el nombre o la categoría que deseas buscar." };
  }

  const matches = products
    .filter((product) => {
      const haystack = normalize(`${product.name} ${product.category} ${product.id}`);
      // Se compara con el INICIO de cada palabra: "te" ya no coincide con "abarrotes".
      const words = haystack.split(/[^a-z0-9]+/);
      return terms.every((term) => termVariants(term).some((variant) =>
        words.some((word) => word === variant || (variant.length >= 3 && word.startsWith(variant)))));
    })
    .slice(0, 8)
    .map(({ id, name, category, price, unit }) => ({ id, name, category, price, currency: "COP", unit }));

  return {
    ok: true,
    query,
    count: matches.length,
    products: matches
  };
}

export function getStock({ product_id }) {
  if (typeof product_id !== "string" || !product_id.trim()) {
    return { ok: false, error: "Se requiere el identificador del producto." };
  }

  const product = products.find((item) => item.id === product_id.trim().toUpperCase());
  if (!product) {
    return { ok: false, found: false, error: "No existe un producto con ese identificador." };
  }

  return {
    ok: true,
    found: true,
    product_id: product.id,
    product_name: product.name,
    stock: product.stock,
    unit: product.unit
  };
}

export function previewCart({ items }) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 10) {
    return { ok: false, valid: false, error: "El carrito debe tener entre 1 y 10 líneas de producto." };
  }

  const quantities = new Map();
  for (const item of items) {
    if (!item || typeof item.product_id !== "string" ||
        !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY) {
      return {
        ok: false,
        valid: false,
        error: "Cada producto necesita ID y cantidad entera entre 1 y 20."
      };
    }
    const id = item.product_id.trim().toUpperCase();
    quantities.set(id, (quantities.get(id) ?? 0) + item.quantity);
  }

  const issues = [];
  const cartLines = [];

  for (const [id, quantity] of quantities.entries()) {
    const product = products.find((item) => item.id === id);
    if (!product) {
      issues.push({ product_id: id, message: "Producto no encontrado." });
      continue;
    }
    // El límite se aplica al total por producto, no solo a cada línea.
    if (quantity > MAX_QUANTITY) {
      issues.push({ product_id: id, product_name: product.name, requested: quantity,
        message: `El máximo por producto es ${MAX_QUANTITY} unidades.` });
      continue;
    }
    if (quantity > product.stock) {
      issues.push({
        product_id: id,
        product_name: product.name,
        requested: quantity,
        available: product.stock,
        message: `Solicitaste ${quantity}; solo hay ${product.stock} ${product.unit}(s).`
      });
      continue;
    }
    cartLines.push({
      product_id: product.id,
      product_name: product.name,
      quantity,
      unit: product.unit,
      unit_price: product.price,
      subtotal: product.price * quantity,
      currency: "COP"
    });
  }

  if (issues.length > 0) {
    return {
      ok: true,
      valid: false,
      issues,
      message: "Resuelve las novedades antes de validar el carrito. " +
        "No se reservó inventario ni se creó un pedido."
    };
  }

  const total = cartLines.reduce((sum, line) => sum + line.subtotal, 0);
  return {
    ok: true,
    valid: true,
    items: cartLines,
    total,
    currency: "COP",
    message: "Vista previa válida. No se creó un pedido, no se cobró y no se reservó inventario."
  };
}

export function listCategories() {
  const categories = {};
  for (const { id, name, category } of products) {
    (categories[category] ??= []).push({ id, name });
  }
  return { ok: true, categories };
}