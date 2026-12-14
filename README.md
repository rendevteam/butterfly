# Butterfly

Tu IA agéntica, más fácil. Extensión de VS Code que genera código, refactoriza, depura y automatiza tareas desde tu editor.


---

## Diferenciadores

- **Un solo modo, cero switching.** El agente decide qué hacer: codifica, refactoriza, depura y orquesta sin cambiar de contexto.
- **Agente con identidad propia.** Nómbralo, dale un emoji y un color de acento.
- **Prompt de sistema más corto.** El texto base es un 80 % más corto que el de Roo Code 3.53.1 (medición del 13/12/2026: ~690 frente a ~3 500 tokens).
- **Sin telemetría.** El cliente de telemetría, la conexión a la nube y la gestión remota (MDM) se eliminaron del código.
- **Búsqueda web nativa.** `search_web` y `fetch_url` corren localmente sin depender del provider de IA. Endpoint SearXNG configurable.
- **Code index con auto-detección.** Indexado semántico (Tree-sitter, 28+ lenguajes) que resuelve la dimensión del embedding automáticamente.
- **Detalle de contexto.** Aviso proactivo cuando el contexto se agota + desglose visual del uso.
- **Asistencia en paralelo.** El agente delega tareas a un modelo secundario que corre en paralelo con sus propias herramientas. Se controla el alcance (leer/escribir/ejecutar), el límite de acciones y el coste en vivo, y se puede detener.

---

## Instalación

1. Agrega **Butterfly** desde el [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=rendevteam.rencode)
2. Configura tu provider en Settings → API Configuration
3. Usa el botón `+` en la barra lateral para crear una tarea

---

## Uso

| Acción | Dónde |
|--------|-------|
| Nueva tarea | Botón `+` en la barra lateral |
| Mencionar archivos | `@` + nombre del archivo o carpeta |
| Entrada por voz | Botón micrófono |
| Historial | Botón de historial (filtros: Actual / Todos / Destacados) |
| Skills y MCP | Botón de marketplace |
| Configurar | Botón de settings |

---

## Personalización

- **Nombre, emoji y color del agente** — Settings → Personalización
- **Auto-aprobación granular** — 8 toggles independientes por herramienta
- **Modos personalizados** — Archivos `.roomodes` en tu proyecto
- **Búsqueda web** — Endpoint SearXNG configurable
- **Code index** — Ollama + Qdrant, selector de modelo inteligente
- **Compact tool calls** — Filas compactas por herramienta (activa por defecto)

---

## Providers

| Categoría | Providers |
|-----------|-----------|
| Cloud | Anthropic, OpenAI, Gemini, Bedrock, Vertex, Mistral, XAI, SambaNova, Baseten, Friendli |
| Gateways | OpenRouter, Requesty, Poe, Unbound, Vercel AI Gateway, LiteLLM |
| Locales | Ollama, LM Studio, VS Code LM API |
| Especializados | DeepSeek, Moonshot, Qwen, MiniMax, ZAI, Fireworks |

---

## Desarrollo

```bash
git clone https://github.com/rendevteam/butterfly.git
cd butterfly
pnpm install
pnpm install:vsix
```

Stack: TypeScript 5.9 · React + Vite 8 · pnpm 10 + Turborepo · esbuild · Vitest · lucide-react

---

## Licencia

Apache 2.0. Butterfly se basa en [Roo Code](https://github.com/RooCodeInc/Roo-Code), también con licencia Apache 2.0. Ver [LICENSE](LICENSE).
