import test from "node:test";
import assert from "node:assert/strict";
import { getStock, listCategories, previewCart, searchProducts } from "../store.js";

test("busca productos por nombre sin distinguir mayusculas o tildes", () => {
    const result = searchProducts({query: "arroz"});
    assert.equal(result.ok, true);
    assert.equal(result.count, 1);
    assert.equal(result.products[0].id, "P001");
    assert.equal(result.products[0].price, 4800);
})

test("busca con plurales y frases de varias palabras", () => {
  assert.equal(searchProducts({ query: "arroces" }).products[0].id, "P001");
  const aseo = searchProducts({ query: "productos de aseo" });
  assert.deepEqual(aseo.products.map((p) => p.id), ["P008", "P009"]);
});

test("no inventa coincidencias para productos fuera del catálogo", () => {
  const result = searchProducts({ query: "salmón noruego" });
  assert.equal(result.ok, true);
  assert.equal(result.count, 0);
});

test("consulta existencias por ID", () => {
  const result = getStock({ product_id: "p002" });
  assert.equal(result.ok, true);
  assert.equal(result.stock, 18);
});

test("rechaza una cantidad superior al inventario", () => {
  const result = previewCart({ items: [{ product_id: "P007", quantity: 10 }] });
  assert.equal(result.ok, true);
  assert.equal(result.valid, false);
  assert.equal(result.issues[0].available, 9);
});

test("calcula el total correcto de una vista previa válida", () => {
  const result = previewCart({
    items: [
      { product_id: "P001", quantity: 2 },
      { product_id: "P003", quantity: 1 }
    ]
  });
  assert.equal(result.valid, true);
  assert.equal(result.total, 20100);
  assert.match(result.message, /No se creó un pedido/);
});

test("rechaza cantidades no enteras o menores que uno", () => {
  const result = previewCart({ items: [{ product_id: "P001", quantity: 0 }] });
  assert.equal(result.valid, false);
  assert.match(result.error, /cantidad entera/);
});

test("no confunde fragmentos de palabras (té no es abarrotes)", () => {
  assert.equal(searchProducts({ query: "té" }).count, 0);
});

test("entiende una pregunta con palabras de relleno", () => {
  const result = searchProducts({ query: "qué aseo tienen" });
  assert.deepEqual(result.products.map((p) => p.id), ["P008", "P009"]);
});

test("aplica el máximo al total repetido de un mismo producto", () => {
  const result = previewCart({ items: [
    { product_id: "P006", quantity: 20 },
    { product_id: "P006", quantity: 10 }
  ] });
  assert.equal(result.valid, false);
  assert.match(result.issues[0].message, /máximo/);
});

test("lista las categorías del catálogo", () => {
  const { categories } = listCategories();
  assert.equal(Object.keys(categories).length, 7);
});