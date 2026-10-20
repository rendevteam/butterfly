# Butterfly

Tu IA agéntica, más fácil. Extensión de VS Code (RenCode) que genera código, refactoriza, depura y automatiza tareas desde tu editor.

- [rencode.dev](https://rencode.dev)
- [github.com/rendevteam/rencode](https://github.com/rendevteam/rencode)
- Versión: `0.0.44`

---

## Diferenciadores

- **~760 tokens ahorrados por tarea.** System prompt condensado sin pérdida de calidad. A 100 tareas/semana, son ~76.000 tokens menos de gasto.
- **Agente con identidad propia.** Nómbralo, dale un emoji y un color de acento.
- **Búsqueda web como tool nativa.** `search_web` y `fetch_url` corren localmente, sin depender del provider de IA. Endpoint SearXNG configurable desde Settings.
- **Telemetría eliminada de raíz.** No es un toggle: PostHog, auth cloud, organizaciones y MDM fueron borrados del código. Tu proyecto no sale de tu máquina.
- **Un solo modo, cero switching.** Los 5 modos originales de Roo Code se absorbieron en un modo unificado. El agente decide qué hacer.
- **Indexado vectorial con auto-detección.** Code index (Tree-sitter, 28+ lenguajes) que resuelve la dimensión del embedding con un probe, sin configurarlo a mano.
- **35+ providers.** Cloud, gateways, locales (Ollama, LM Studio) y especializados. Failover automático.
- **UI con identidad propia.** Paleta canónica de 3 colores, acento personalizable (5 opciones), superficies por opacidad de fondo, iconografía Lucide.

---

## Instalación

1. Instala **Butterfly** desde el [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=rendevteam.rencode)
2. Configura tu provider en Settings → API Configuration
3. Usa el botón `+` en la barra lateral para crear una tarea

---

## Uso

| Acción | Dónde |
|--------|-------|
| Nueva tarea | Botón `+` en la barra lateral |
| Mencionar archivos | `@` + nombre del archivo o carpeta |
| Entrada por voz | Botón micrófono (si tienes Whisper configurado) |
| Historial | Botón de historial (filtros: Actual / Todos / Destacados) |
| Skills y MCP | Botón de marketplace |
| Configurar | Botón de settings (providers, auto-aprobación, voz, búsqueda web, personalización) |

---

## Personalización

- **Nombre y emoji del agente** — Settings → Personalización (o en el onboarding)
- **Color de acento** — 5 opciones (navy, mint, cyan, coral, amber). Afecta íconos del chat, hilo, botones y sliders.
- **Auto-aprobación** — 8 toggles independientes: lectura, escritura, comandos, MCP, búsqueda web, subtareas, modo, followup
- **Modos personalizados** — Archivos `.roomodes` en tu proyecto
- **Búsqueda web** — Endpoint SearXNG configurable (Settings → Búsqueda Web)
- **Code index** — Embedder (Ollama) + vector store (Qdrant), selector de modelo inteligente

---

## Providers

| Categoría | Providers |
|-----------|-----------|
| Cloud | Anthropic, OpenAI, Gemini, Bedrock, Vertex, Mistral, XAI, SambaNova, Baseten, Friendli |
| Gateways | OpenRouter, Requesty, Poe, Unbound, Vercel AI Gateway, LiteLLM |
| Locales | Ollama, LM Studio, VS Code LM API |
| Especializados | DeepSeek, Moonshot, Qwen, MiniMax, ZAI, Fireworks |
| Propietario | RenCode Gateway |

---

## Desarrollo

```bash
git clone https://github.com/rendevteam/rencode.git
cd rencode
pnpm install
pnpm install:vsix    # build + instalar VSIX
```

Stack: TypeScript 5.9 · React + Vite 8 · pnpm 10 + Turborepo · esbuild · Vitest · lucide-react

Monorepo con tres áreas: `src/` (backend), `webview-ui/` (React frontend), `packages/types/` (schemas compartidos). Desarrollo experimental en `rencode-beta`, sync selectivo a producción.

---

MIT
