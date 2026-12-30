let counter = 0;

const call = (name, args) => ({
    id: `resp_demo_${counter++}`, status: "completed", output_text: "",
    output: [{ type: "function_call", call_id: `call_demo_${counter}`, name, arguments: JSON.stringify(args) }]
});

const say = (text) => ({
    id: `resp_demo_${counter++}`, status: "completed", output: [], output_text: text
});

export const demoClient = {
  responses: {
    async create({ input }) {
      if (typeof input !== "string") {
        const data = input.map((item) => item.output).join("\n");
        return say(`[SIMULADO] Resultado de la herramienta:\n${data}`);
      }
      const text = input.toLowerCase();
      if (/categor|venden/.test(text)) return call("list_categories", {});
      if (/queda|stock/.test(text)) return call("get_stock", { product_id: "P002" });
      if (/calcula/.test(text)) {
        return call("preview_cart", { items: [
          { product_id: "P001", quantity: 2 }, { product_id: "P003", quantity: 1 }] });
      }
      return call("search_products", { query: text.replace(/[¿?]/g, "") });
    }
  }
};