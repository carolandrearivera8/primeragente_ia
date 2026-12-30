# Mercadito 2.0 - taller de agentes de IA con JavaScript

Requisitos: Node.js 22 o superior (recomendado 26 LTS), npm y VS Code.

```bash
npm ci        # instala las versiones exactas de package-lock.json
npm test      # 16 pruebas, sin clave ni red
npm run demo  # modo SIMULADO, sin clave ni costo
npm run dev   # agente real (requiere .env con tu clave)
```

Crear `.env`: en macOS `cp .env.example .env`; en PowerShell `Copy-Item .env.example .env`.
Abre http://127.0.0.1:3000. Al editar `.env`, detén (Ctrl+C) y vuelve a iniciar.

Archivos: `store.js` (negocio), `tools.js` (esquemas y despacho), `agent.js` (bucle),
`server.js` (HTTP), `demo-client.js` (modelo simulado), `public/` (interfaz), `test/`.

Es un prototipo didáctico: no está listo para producción.