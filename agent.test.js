import test from "node:test";
import assert from "node:assert/strict";
import { MAX_TOOL_ROUNDS, runAgent } from "../agent.js";
import { executeTool, toolDefinitions } from "../tools.js"; 
const text = (id, output_text) => ({id, status:  "completed", output: [], output_text});
const wants = (id, name, args) => ({
    id, status: "completed",
    output: [{ type: "function_call", call_id: `call_${id}`, name, args: JSON.stringify(args) }],
});

function fakeClient(...script){
    const requests = [];
    const create = async (request) => {
        requests.push(request);
        return script[Math.min(requests.length - 1, script.length - 1)];
    };
    return {requests, responses: { create } };

}

test("ejecuta la herramienta y devuelve el resultado con el mismo call_id", async () => {
    const client = fakeClient(wants("resp_1", "get_stock", { product_id: "POO2" }), text("resp_2", "18"));
    const result = await runAgent({client, model:"x", message: "¿Leche?"});
    const second = client.requests[1];
    assert.equal(second.previous_response_id, "resp_1");
    assert.equal(second.input[0].call_id, "call_resp_1");
    assert.equal(JSON.parse(second.input[0].output).stock, 18);
    assert.ok(second.instructions && second.tools);
    assert.equal(result.toolRounds, 1);
    assert.equal(result.trace[0].name, "get_stock");
})

test("corta un bucle que no termina", async () => {
    const client = fakeClient(wants("resp_1", "list_categorias", {}));
    await assert.rejects(runAgent({client, model:"x", message: "hola"}), /maximo de rondas/);
    assert.equal(client.requests.length, MAX_TOOL_ROUNDS + 1);

});

test("falla si la respuesta queda incompleta", async () => {
  const client = fakeClient({ id: "resp_1", status: "incomplete", output: [] });
  await assert.rejects(runAgent({ client, model: "x", message: "hola" }), /no terminó/);
});

test("rechaza herramientas no autorizadas y argumentos corruptos", () => {
  assert.match(executeTool("delete_database", "{}").error, /no autorizada/);
  assert.match(executeTool("constructor", "{}").error, /no autorizada/);
  assert.match(executeTool("get_stock", "{mal").error, /JSON/);
  assert.equal(executeTool("get_stock", "null").ok, false);
});

test("todos los esquemas cumplen las reglas del modo estricto", () => {
  const check = (schema) => {
    if (schema.type === "object") {
      assert.equal(schema.additionalProperties, false);
      assert.deepEqual(schema.required, Object.keys(schema.properties));
      Object.values(schema.properties).forEach(check);
    }
    if (schema.type === "array") check(schema.items);
  };
  toolDefinitions.forEach((t) => { assert.equal(t.strict, true); check(t.parameters); });
});