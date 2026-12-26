# CHANGELOG

## [0.0.78] — 26/12/2026

### ℹ️ Acerca de Butterfly (C39)

**C39.08 — Ícono de información en la barra del panel.** Está a la derecha de Configuración, tanto en la barra lateral como al abrir Butterfly en una pestaña. Muestra el nombre y la versión instalada, y un enlace al sitio web, que se abre en tu navegador. También se puede abrir antes de terminar la configuración inicial, y desde la paleta de comandos como «Acerca de Butterfly».

**Archivos:** `webview-ui/src/components/about/AboutView.tsx` (nuevo), `webview-ui/src/App.tsx`, `webview-ui/src/components/welcome/RooHero.tsx`, `src/activate/registerCommands.ts`, `src/package.json`, `src/package.nls.json`, `src/package.nls.es.json`, `packages/types/src/vscode.ts`, `packages/types/src/vscode-extension-host.ts`, textos ES y EN.

### 🦋 La mariposa aletea (C39)

**C39.09 — El logo del inicio del chat mueve las alas** cada cinco segundos, con dos aleteos suaves, y luego queda quieto. Mientras descansa no consume recursos, y no se mueve si el sistema pide reducir el movimiento.

**Archivos:** `webview-ui/src/components/welcome/RooHero.tsx`, `webview-ui/src/index.css`.

## [0.0.77] — 26/12/2026

### 🌿 Elige la línea que acompaña cada mensaje (C39)

**C39.05 — Nueve formas para la línea decorativa del chat.** Están en Configuración → Personalización, debajo de la vista previa: línea simple, rama, punteada, punto final, con brillo, desvanecida, difuminada, barra y con halo. Por defecto se usa la línea simple; la de versiones anteriores es «Difuminada».

- Cada opción se muestra dibujada con tu ícono y tu color. Al elegir una, la ves al momento; si sales sin guardar, vuelve la anterior.
- La línea sale del centro del ícono; antes quedaba un poco a la derecha. También se aplica a los ajustes con sangría de Configuración.

**Archivos:** `packages/types/src/global-settings.ts`, `packages/types/src/vscode-extension-host.ts`, `src/core/webview/ClineProvider.ts`, `webview-ui/src/index.css`, `webview-ui/src/utils/accentColor.ts`, `PersonalizationSettings.tsx`, `SettingsView.tsx`, `ExtensionStateContext.tsx`, `CustomToolsSettings.tsx`, textos ES y EN.

### 💬 Textos en progreso (C39)

**C39.04 — Los puntos suspensivos se mueven siempre que algo está en curso.** Faltaba al condensar o truncar el contexto y al listar los archivos de un directorio. También se aplica a los botones y avisos de carga: indexación, worktrees, MCP, modos, dictado, diagramas y Configuración. Los campos de texto no cambian.

**C39.06 — Una acción está en curso hasta que el modelo responde.** «Está leyendo un archivo...» se quedaba quieto en cuanto empezaba «Procesando solicitud...», aunque el modelo todavía estuviera leyendo el resultado. Ahora se mueven los dos. Cuando la acción termina, los puntos desaparecen, así que el historial ya no muestra acciones terminadas como si siguieran en marcha. Vale para leer, editar, listar, buscar en la web, obtener una página, los reintentos y «Pensando...».

**Archivos:** `webview-ui/src/utils/activeRows.ts` (nuevo), `AnimatedEllipsis.tsx`, `ChatView.tsx`, `ChatRow.tsx`, `ErrorRow.tsx`, `InProgressRow.tsx`, y los componentes que muestran textos en progreso.

### 🦋 El logo en la pantalla de inicio (C39)

**C39.07 — El inicio del chat lleva el logo de Butterfly,** pequeño y discreto, centrado sobre el texto de bienvenida. Aparece con y sin tareas recientes, y usa los colores de cada tema, claro u oscuro.

**Archivos:** `RooHero.tsx`, `RooTips.tsx`, `ChatView.tsx`.

## [0.0.76] — 26/12/2026

### 🦋 Los archivos y carpetas llevan el nombre de Butterfly (C39)

**C39.01 — La carpeta de configuración ahora es `.butterfly`.** Comandos de barra, skills, reglas, herramientas personalizadas, resúmenes y worktrees nuevos usan `~/.butterfly`, y cada proyecto usa su propia carpeta `.butterfly/`. Vale para la extensión y para Butterfly CLI.

- **Tu carpeta personal se copia sola.** La primera vez que se abre esta versión, el contenido de `~/.rencode` se copia a `~/.butterfly`. La carpeta anterior no se modifica, y desde entonces ya no se lee: puedes borrarla cuando quieras. Los worktrees que ya tenías se quedan donde están. Si la copia falla, se sigue usando la anterior.
- **Los proyectos siguen funcionando sin cambios.** También se lee `.rencode/`; si un archivo está en ambas carpetas, vale el de `.butterfly/`. Lo nuevo se crea en `.butterfly/`, salvo los servidores MCP, que se agregan al `mcp.json` que el proyecto ya tenga.

**C39.02 — `.butterflyignore` y `.butterflymodes`.** Reemplazan a `.rooignore` y `.roomodes`, que se siguen leyendo.

- **Archivos reservados:** si existen los dos, se aplican ambos, y una excepción en uno no abre lo que el otro bloquea. Además, al recargarlos ya no hay un instante sin protección.
- **Modos del proyecto:** si un modo está en ambos, vale el de `.butterflymodes`. Cada modo se edita en el archivo donde está, los nuevos se guardan en `.butterflymodes`, y al eliminar uno se quita de los dos.
- El agente sigue pidiendo aprobación para modificar cualquiera de estos archivos, con el nombre nuevo o el anterior.

**C39.03 — Menciones a proyectos anteriores.** Dos avisos que aparecían en inglés y con otro nombre (falta un parámetro, proveedor retirado) ahora están traducidos. También se actualizaron el catálogo de modos, los archivos temporales, la rama sugerida para un worktree y las palabras clave del Marketplace. Ante OpenAI (con clave API), Unbound y Qdrant, la extensión se identifica como Butterfly. En LiteLLM, la cabecera `X-Zoo-Session-ID` pasa a ser `X-Butterfly-Session-ID`: si filtras tus registros por ella, actualiza el filtro.

**Archivos:** `src/shared/configNames.ts` (nuevo), `src/services/roo-config/index.ts`, `src/services/roo-config/migrateGlobalConfig.ts` (nuevo), `src/extension.ts`, `src/cli/index.ts`, `src/services/command/commands.ts`, `src/services/rules/rules.ts`, `src/services/skills/SkillsManager.ts`, `src/services/mcp/McpHub.ts`, `src/services/marketplace/SimpleInstaller.ts`, `src/services/marketplace/MarketplaceManager.ts`, `src/core/config/CustomModesManager.ts`, `src/core/ignore/RooIgnoreController.ts`, `src/core/protect/RooProtectedController.ts`, `src/core/prompts/sections/custom-instructions.ts`, `src/core/webview/webviewMessageHandler.ts`, `src/assets/marketplace/modes.yml`, textos ES y EN.

## [0.0.75] — 26/12/2026

### ✂️ Truncar y condensar a mano (C38)

**C38.03 — Truncar a mano.** Al desplegar el encabezado de la tarea hay un botón de tijeras, a la izquierda del de condensar. Cada uno hace siempre lo suyo, sin importar la opción elegida en Configuración; el aviso de contexto casi lleno y el botón del desglose sí la siguen. Truncar conserva lo que indique «Conversación que se conserva».

**C38.05 — Truncar solo cuando sirve.** En una conversación muy corta, el aviso que recibe el modelo podía pesar más que los mensajes quitados, y el contexto crecía (por ejemplo, de 5855 a 5961 tokens). Ahora la conversación queda igual y se avisa que no hay espacio que liberar. El resultado de truncar se muestra con el ícono de tijeras.

**C38.06 — Los botones explican por qué no están disponibles.** Truncar y condensar a mano quedan en gris mientras se use el 10 % de la ventana de contexto o menos, y también si no habría nada que quitar o que resumir. Al pasar el cursor se muestra el motivo, incluso mientras el agente trabaja. El desglose de contexto sigue la misma regla; antes pedía un 5 %. El modo automático y la curva inteligente no cambian.

**Archivos:** `TaskHeader.tsx`, `LucideIconButton.tsx`, `ContextBreakdownPopover.tsx`, `ChatView.tsx`, `ChatRow.tsx`, `TruncationSkippedRow.tsx` (nuevo), `TruncationResultRow.tsx`, `src/core/context-management/index.ts`, `src/core/task/Task.ts`, `src/core/webview/ClineProvider.ts`, `webviewMessageHandler.ts`, `packages/types/src/context-management.ts`, `packages/types/src/vscode-extension-host.ts`, `src/cli/tui/rows.ts`, textos ES y EN.

### ⚙️ Configuración de OpenAI Compatible (C38)

**C38.07 — La ventana de contexto, junto al modelo.** «Tamaño de ventana de contexto» y sus valores rápidos aparecen justo debajo de la descripción del modelo; antes estaban casi al final, después de los tokens máximos de salida.

**Archivos:** `OpenAICompatible.tsx`.

### 🔧 Aviso de tarea terminada (C38)

**C38.04 — Butterfly vuelve a avisar cuando una tarea termina.** Al aceptar el resultado, el aviso interno fallaba siempre porque faltaba una importación desde que se quitó la telemetría. De él dependen la asistencia en paralelo, para dar por terminado el trabajo del segundo modelo, Butterfly CLI y las integraciones que usan la API.

**Archivos:** `src/core/tools/AttemptCompletionTool.ts`.

## [0.0.74] — 25/12/2026

### 💬 Elegir una opción y añadir algo más (C37)

**C37.01 — La opción elegida viaja con lo que hayas escrito.** Cuando el agente hace una pregunta, puedes escribir una acotación (o adjuntar imágenes) y pulsar una de sus opciones: recibe las dos cosas juntas. Antes solo se enviaba la opción y el texto quedaba en la caja. Mayús + clic sigue copiando la opción a la caja, y la selección automática por tiempo no envía lo que estés escribiendo.

**C37.02 — Distintivo para la acotación.** En «Has dicho», la etiqueta «Acotación» se muestra como un chip con el color de acento elegido en Personalización.

**C37.03 — El nombre que le diste al agente aparece en toda la interfaz.** Configuración, servidores MCP, indicaciones y avisos decían siempre «Ren»; ahora usan el nombre elegido en Personalización, y cambia al momento. También se corrigieron tildes en los ajustes para abrir y cerrar archivos, y un ajuste de VS Code que todavía decía «Zoo».

**C37.04 — Configuración en espacios angostos.** Cuando la barra lateral muestra solo íconos, ya no aparece el deslizador que los tapaba, y los íconos quedan centrados. Se sigue desplazando con la rueda o el panel táctil.

**C37.05 — El color elegido se ve al momento,** en el asistente inicial y en Configuración → Personalización. Al pulsar un color cambian los botones, los íconos y las selecciones. Si sales sin guardar, vuelve el anterior. También se corrigió que elegir «Azul» no reemplazara a otro color ya guardado.

**C37.06 — Más elementos siguen tu color.** Los botones de los diálogos (como «Descartar cambios»), los interruptores, los íconos y la sección activa de Configuración, el botón de enviar y las barras de avance usan el acento elegido; antes mostraban el azul del tema o un verde fijo. También se corrigieron colores que no se aplicaban en la asistencia en paralelo y en las propuestas de evolución del agente.

**C37.07 — El asistente inicial sugiere OpenAI Compatible,** con la URL base `http://127.0.0.1:8080/v1` ya escrita para servidores locales. Volver atrás en el asistente ya no borra los datos de ese proveedor.

**C37.08 — Botón para vaciar la URL base.** Una pequeña ✕ dentro del campo de OpenAI Compatible lo vacía y deja el cursor listo para escribir, en el asistente y en Configuración.

**C37.09 — Ventana de contexto más fácil de elegir.** En OpenAI Compatible hay accesos rápidos de 16K, 32K, 64K, 128K, 192K, 256K, 512K y 1M debajo del campo; se puede seguir escribiendo cualquier otro valor. El asistente inicial propone 262144. Los perfiles existentes no cambian.

**C37.10 — Formulario más corto.** Las dos opciones de Azure de OpenAI Compatible ya no se muestran, salvo en perfiles que ya las usan.

### 🧠 Truncamiento de contexto (C38)

**C38.01 — Una alternativa a condensar.** En Configuración → Contexto puedes elegir qué hacer cuando el contexto se llena: **condensar** (el modelo resume la conversación, como hasta ahora) o **truncar** (se quitan los mensajes más antiguos y los recientes quedan intactos). Truncar es inmediato, no usa el modelo y permite elegir cuánto conservar, de 10 % a 90 %. Las instrucciones del agente no se tocan y tu última petición se conserva siempre. Los botones de condensar pasan a truncar.

**C38.02 — Truncamiento inteligente.** Es el modo inicial al elegir truncar: decide cuánto conservar según lo lleno que esté el contexto. Con 25 % de uso conserva 83 % de la conversación; con 50 %, 60 %; con 99 %, 33 %. Un contexto más lleno nunca termina con menos memoria que uno más vacío. Al truncar solo, deja como máximo la mitad del umbral y no más de 128K tokens, para que los servidores locales no relean de más. También se puede usar un porcentaje fijo.

**Corregido, también para quien sigue condensando:**

- Si el servidor rechazaba una petición por falta de espacio y la ventana configurada era mayor que la real, no se reducía nada y la tarea fallaba. Ahora se reduce siempre.
- El truncamiento de respaldo quitaba la mitad de los mensajes sin mirar su tamaño, no tenía efecto después de condensar y podía dejar resultados de herramientas sin su llamada, que los proveedores rechazan.
- Al reintentar una petición se volvía a truncar cada vez.
- En ventanas pequeñas se reservaban 8192 tokens para la respuesta, la mitad de una de 16K, y el contexto estaba casi siempre lleno. Ahora la reserva es como máximo el 20 %.
- Configuración mostraba la condensación automática activada al 100 % cuando en realidad estaba desactivada; al guardar cualquier ajuste, se activaba.

**Archivos:** `src/core/context-management/truncateHistory.ts` (nuevo), `src/core/context-management/index.ts`, `src/core/task/Task.ts`, `src/core/webview/ClineProvider.ts`, `packages/types/src/global-settings.ts`, `packages/core/src/message-utils/consolidateTokenUsage.ts`, `ContextManagementSettings.tsx`, `ContextBreakdownPopover.tsx`, `ContextWarningBanner.tsx`, `TaskHeader.tsx`, `ChatView.tsx`.

### 🔧 Ajustes (C36)

**C36.02 — Un separador de más ya no descarta la edición.** Algunos modelos escriben un `=======` extra justo antes de `>>>>>>> REPLACE`, y por esa línea se perdía el cambio completo. Ahora se ignora y se avisa al modelo. Solo se revisan los diffs que la validación ya rechazaba. Si la línea podría ser contenido (el archivo tiene una igual, o parece el subrayado de un título), se rechaza como antes.

**C36.03 — La dirección que consulta `fetch_url` se abre con un clic,** tanto en la fila completa como en la compacta. Solo se enlazan direcciones `https`.

**Archivos:** `webview-ui/src/components/chat/ChatView.tsx`, `UserFeedbackText.tsx` (nuevo), `WebLink.tsx` (nuevo), `ChatRow.tsx`, `CompactToolRow.tsx`, `src/core/diff/strategies/multi-search-replace.ts`, `src/core/tools/ApplyDiffTool.ts`, `src/shared/tools.ts`, `src/i18n/index.ts`, `webview-ui/src/i18n/TranslationContext.tsx`, `SettingsView.tsx`, `AgentNamingStep.tsx`, `webview-ui/src/utils/accentColor.ts` (nuevo), `WelcomeViewProvider.tsx`, `OpenAICompatible.tsx`, `ContextWindowChips.tsx` (nuevo), `webview-ui/src/index.css`, textos ES y EN.

## [0.0.73] — 25/12/2026

### ✏️ Las ediciones se ven avanzar en el editor (C36)

**C36.01 — `apply_diff` muestra el cambio mientras el modelo lo escribe.**

Antes la vista de diferencias se abría con la edición terminada; solo `write_to_file` mostraba su avance. Ahora se abre al llegar la primera línea nueva y el reemplazo aparece línea por línea, en su lugar del archivo. Con varios bloques, el editor se desplaza a cada uno; si te mueves a otra parte, no te arrastra hasta que empiece el siguiente.

- **El resultado no cambia:** al terminar se aplica la edición completa sobre el archivo original y se pide la aprobación de siempre.
- **Si la edición falla o llega cortada,** el archivo vuelve a su contenido original.
- **Autoguardado de VS Code:** aunque guarde el avance en el disco, la edición se calcula sobre el original.
- **Sin vista de diferencias** (edición sin cambiar el foco y Butterfly CLI): todo sigue igual.

**Archivos:** `src/core/tools/ApplyDiffTool.ts`, `src/core/diff/strategies/multi-search-replace.ts`, `src/integrations/editor/DiffViewProvider.ts`, `src/core/assistant-message/presentAssistantMessage.ts`, `src/shared/tools.ts`.

## [0.0.72] — 23/12/2026

### 🦋 Producción y beta: mismo código, dos versiones independientes (C34)

**C34.01 — La identidad sale de `package.json`.**

Butterfly y Butterfly - Beta comparten todo el código y se diferencian solo en `src/package.json`, `src/package.nls*.json` y `README.md`. Con las dos instaladas a la vez ya no se cruzan:

- **Nombre visible:** el canal de salida (antes «Zoo-Code» en ambas), la terminal, la pestaña del editor, la barra de estado y las acciones de código («Explicar con…») muestran el nombre de cada versión.
- **Worktrees:** al abrir uno, la beta ejecutaba el comando de producción. Cada versión abre ahora su propio panel.
- **Vistas de diferencias:** cada versión cierra solo las suyas.
- **Índice de código:** cada versión tiene su colección en Qdrant. Producción conserva la existente; la beta crea la suya y vuelve a indexar una vez.
- **Butterfly CLI:** cada CLI usa el historial de su extensión y su propia carpeta: `~/.rencli` en producción y `~/.rencli-beta` en la beta, que parte de una copia de la anterior.
- **README:** el de la beta enlaza a la beta en el Marketplace.

**Se comparten a propósito:** `~/.rencode` (reglas, comandos, skills y resúmenes globales) y la carpeta `.rencode/` de cada proyecto.

**C34.02 — Importar historial de Roo Code.** El identificador de Roo Code se había alterado con el cambio de marca y no se encontraba su carpeta. Corregido.

**C34.03 — README nuevo para el Marketplace.** Explica qué es Butterfly, los primeros pasos, los modelos compatibles, las herramientas propias y otras funciones, con capturas reales. Distingue lo que viene activo de lo que hay que activar. Detalla qué permisos pide y qué datos salen del equipo. El de la beta avisa que es una versión de prueba y enlaza a la estable.

**Archivos:** `src/shared/package.ts`, `src/extension.ts`, `src/activate/`, `src/integrations/editor/DiffViewProvider.ts`, `src/integrations/terminal/Terminal.ts`, `src/services/code-index/vector-store/qdrant-client.ts`, `src/services/ripgrep/diagnostic.ts`, `src/core/task-persistence/importRooTaskHistory.ts`, `src/cli/product.ts` (nuevo), `src/cli/`.

## [0.0.71] — 23/12/2026

### 🕘 Historial de tareas compartido con Butterfly CLI (C33)

**C33.11 — Un solo historial entre VS Code y la terminal.**

Las tareas de Butterfly CLI se guardan en el mismo historial que las de la extensión: se puede empezar una tarea en VS Code y continuarla en la terminal, o al revés.

- **Lista al día:** la vista de historial se actualiza sola cuando el CLI crea, continúa, destaca, renombra o elimina una tarea. Antes solo se releía al reiniciar VS Code.
- **Tarea abierta:** si la tarea abierta avanza en el CLI, se recarga unos 5 segundos después de que este termina. Una tarea que está trabajando no se interrumpe.
- **Ojo:** no conviene hacer trabajar la misma tarea a la vez en VS Code y en el CLI: no hay bloqueo entre ambos.
- **Archivos:** `src/core/webview/historySync.ts` (nuevo), `src/core/webview/ClineProvider.ts`. Prueba: `src/core/webview/__tests__/historySync.spec.ts`.

**C33.09 — `search_files` sin el ripgrep de VS Code.**

Si no se encuentra el ripgrep incluido en VS Code, la búsqueda en archivos usa el `rg` instalado en el sistema, igual que el listado de archivos.

- **Archivos:** `src/services/ripgrep/index.ts`.

### 🧹 Restablecer: papelera en sesiones remotas (C32)

**C32.03 — Papelera en Remote-SSH.**

En servidores Linux remotos, donde VS Code no ofrece papelera, «Mover a la papelera» usa la del sistema (`~/.local/share/Trash`). El aviso de rutas no borradas muestra el motivo de cada una y respeta el idioma.

- **Archivos:** `src/core/webview/resetFiles.ts`, `src/core/webview/ClineProvider.ts`.

## [0.0.70] — 23/12/2026

### 🧹 Comenzar desde 0: reset con selección de archivos (C32)

**C32.01 — El botón «Restablecer» pregunta qué borrar.**

En Configuración → Exportar Configuración, «Restablecer» abre un diálogo. Siempre se borran el estado, los perfiles de proveedor con sus API keys y los modos personalizados. Se pregunta por los comandos de barra, skills, reglas, resúmenes, servidores MCP y el historial de tareas (todo desmarcado; lo vacío, deshabilitado).

- **Borrado:** a la papelera (por defecto) o definitivo. Si la papelera falla, el archivo queda intacto y se avisa.
- **Alcance:** solo rutas globales; los archivos de cada proyecto y `~/.agents/` no se tocan.
- **Archivos:** `src/core/webview/resetFiles.ts` (nuevo), `src/core/webview/ClineProvider.ts`, `src/core/webview/webviewMessageHandler.ts`, `webview-ui/src/components/settings/ResetStateDialog.tsx` (nuevo), `About.tsx`, `packages/types/src/vscode-extension-host.ts`, `settings.json` y `common.json` ES/EN.

**C32.02 — Diseño del diálogo.** Las rutas largas ya no cortan el texto ni sacan los botones de la vista.

## [0.0.69] — 13/12/2026

### 🔒 Limpieza de datos internos antes de publicar el repositorio (C32)

**C32.01 — Monitor del prefill sin valores por defecto.**

La extensión traía fijos una URL de la red local y una API key del servicio `prefill-monitor`. Se quitaron: el monitor solo se activa si se configura una URL en Settings → Prefill, y la API key se envía solo si se configura. «Probar conexión» con la URL vacía responde con un error en lugar de usar una dirección interna. La key anterior se rotó en el servicio, así que la que quedó en versiones publicadas ya no sirve.

- **Archivos:** `src/core/webview/ClineProvider.ts` (`resolvePrefillConfig`, `startPrefillMonitor`), `src/core/webview/webviewMessageHandler.ts` (`testPrefillConnection`), `webview-ui/src/components/settings/PrefillSettings.tsx`, `packages/types/src/global-settings.ts`, `src/core/prefill/PrefillProgressMonitor.ts`, `settings.json` ES/EN (placeholder y nota de URL vacía).
- **Ojo:** quien usaba el monitor sin configurarlo debe poner la URL y la key del servicio en Settings → Prefill y recargar la ventana.

**C32.02 — Datos internos fuera del repositorio.**

- CHANGELOG, comentarios y `docs/ciclo11`: sin rutas del servidor, IP de la red local, subdominios internos ni la key del servicio.
- Pruebas: subdominios internos reemplazados por `staging.example.com` y `llm.example.com`.
- `src/dist-cli/cli.mjs`: mismo cambio de comentario que en `global-settings.ts` (sin recompilar).
- `.github/CODEOWNERS`: ahora `@rendevteam` (antes nombraba al equipo de Roo Code).

**C32.03 — Licencia y README.**

- `LICENSE`: se restituye el aviso «Copyright 2025 Roo Code, Inc.», que Apache 2.0 exige conservar, junto a «Copyright 2026 rendev».
- `README.md`: título «Butterfly», enlace al Marketplace de la versión estable, clon desde `rendevteam/butterfly`, licencia Apache 2.0 (decía MIT) con mención a Roo Code, y cifras del prompt de sistema según la medición del 13/12/2026.

**C32.04 — Repositorio público `rendevteam/butterfly`.**

El repositorio de producción se renombró de `rendevteam/rencode` a `rendevteam/butterfly` y es público (GitHub redirige el nombre anterior). Se actualizan el enlace `GITHUB_REPO` de la interfaz, la cabecera `HTTP-Referer` hacia los proveedores (y sus pruebas), las plantillas de issues, `CONTRIBUTING.md` (EN/ES), `locales/es/README.md`, el `repository.url` de producción y la misma cabecera en `src/dist-cli/cli.mjs` (sin recompilar).

## [0.0.68] — 13/12/2026

### 🦋 Logo de Butterfly en la bienvenida y nombre unificado en toda la interfaz (C31)

**C31.01 — Vista de bienvenida con el logo y el nombre de Butterfly.**

- **Logo:** La vista de inicio muestra el logo de Butterfly (64 px, fundido suave de entrada, sin animación con «reducir movimiento»). SVG en línea con la geometría de `assets/icons/icon.svg` y colores desde variables `--rencode-logo-*`: cuerpo claro en tema oscuro y cuerpo oscuro en tema claro. IDs de degradados únicos por instancia (`useId`). Solo aparece con `showLogo`; la pantalla vacía del chat no cambia.
- **Texto:** «Butterfly es tu agente de programación en VS Code: planifica, escribe código, depura y ejecuta tareas contigo, paso a paso.» (EN: «Butterfly is your coding agent in VS Code: it plans, writes code, debugs and runs tasks with you, step by step.»). Reemplaza el texto heredado que hablaba de «Modos integrados y extensibles» y decía RENCODE.

**C31.02 — Nombre Butterfly en todos los textos visibles.**

Se reemplazan RENCODE, RenCode y Ren Code por Butterfly en todo texto que ve quien usa la extensión:

- **i18n** de la interfaz y de la extensión (ES + EN) y `package.nls` (ruta de ejemplo `D:\ButterflyStorage`, descripción de correcciones rápidas).
- **VS Code:** título del panel y del webview, nombre de la terminal, etiqueta de la vista de diferencias (`Original ↔ Butterfly Changes`), canales de salida, barra de estado del autocompletado y acciones «Explicar / Corregir / Mejorar con Butterfly».
- **Mensajes de error** (LM Studio, VS Code LM API, eliminación del router) y prefijo de logs `Butterfly <Language Model API>`.
- **Identificación ante terceros:** `X-Title` y `User-Agent` hacia los proveedores, `userAgentAppId` de Bedrock, nombre del cliente MCP (OAuth), autor de los checkpoints.
- **Metadatos:** schema de modos personalizados, descripciones de `packages/core`, `packages/ipc` y `packages/types`, scripts de instalación y contenido del marketplace de modos.
- **Importación de historial:** los textos ahora nombran a Roo Code, que es el origen real de esas conversaciones.
- **«Acerca de»:** el texto de comunidad (enlaces a Reddit y Discord sin destino configurado) pasa a «Butterfly es un proyecto de rendev.».
- **Tareas recientes:** corregida la errata «Renómbrolas» → «Renómbralas»; el texto en inglés ahora dice lo mismo que el español.

Sin cambios en identificadores internos (`@ren-code/*`, `--rencode-*`, funciones `ZooCode*`), variables de entorno `RENCODE_AUTOCOMPLETE_*`, la carpeta `.rencode/rules` ni comentarios. Tests actualizados a los textos nuevos; sin fallas nuevas respecto de 0.0.67.

**Archivos:** 97 en `src/`, `webview-ui/`, `packages/`, `schemas/` y `scripts/` (C31.02), más `webview-ui/src/components/welcome/RooHero.tsx`, `WelcomeViewProvider.tsx`, `webview-ui/src/index.css` y `welcome.json` ES/EN (C31.01).

## [0.0.67] — 28/11/2026

### 🗑️ Botón "Borrar todos los chats" en la vista de tareas recientes (C30.01)

**C30.01 — Botón de basura para borrar todos los chats.**

Nuevo botón de basura (ícono `Trash2`) en la vista de tareas recientes (preview de la pantalla de chat), ubicado debajo de la lista de tareas. Al hacer clic, abre un diálogo de confirmación que permite borrar todas las tareas de una sola vez.

- **Ubicación:** Debajo de la lista de tareas en la preview (solo visible cuando hay tareas).
- **Confirmación:** Reutiliza `BatchDeleteTaskDialog` existente (mismo diálogo que el borrado por selección en la vista completa de historial).
- **Acción:** Envía `deleteMultipleTasksWithIds` con todos los IDs de tareas visibles.
- **i18n:** Key `history:deleteAllTasks` (ES: "Borrar todos los chats" / EN: "Delete all chats").

100% frontend.

**Archivos:** `webview-ui/src/components/history/HistoryPreview.tsx`, `webview-ui/src/i18n/locales/es/history.json`, `webview-ui/src/i18n/locales/en/history.json`.

## [0.0.66] — 14/11/2026

### 🔧 Supresión de spam de errores en handlePartial + EACCES accionable (C29.01)

**C29.01 — Supresión de errores en streaming + mensaje EACCES/EPERM accionable.**

Dos cambios para eliminar el bucle de reintentos causado por errores de streaming en `handlePartial` y por errores de permisos del sistema de archivos mal interpretados:

- **Supresión de errores en `handlePartial` (streaming).** `handlePartial` es feedback de UI en streaming; sus errores se re-reportaban por cada chunk (N filas en UI + N `tool_results` → el modelo no puede actuar → bucle de reintentos). Ahora el error se registra solo en `console.error` (suprimido para el modelo/UI); el error real se reporta **una sola vez** en `execute()`, donde el modelo sí puede actuar.
- **EACCES/EPERM como error accionable, no "camino incorrecto".** Los errores de permiso no son un problema de ruta: el camino suele ser correcto pero el usuario no tiene acceso de escritura. El error ahora incluye contexto (`current user`, "permission issue, not a path error") para que el modelo razonar (pedir acceso al usuario, usar `sudo`, o escribir en una ruta writable) en vez de reintentar ciegamente. Afecta a `WriteToFileTool` (catch de `execute`) y a `createDirectoriesForFile` en `fs.ts`.

100% backend. Tests actualizados para reflejar la supresión.

**Archivos:** `src/core/tools/BaseTool.ts`, `src/core/tools/WriteToFileTool.ts`, `src/core/tools/__tests__/writeToFileTool.spec.ts`, `src/utils/fs.ts`.

## [0.0.65] — 13/11/2026

### 🎯 Mejoras en la vista de tareas recientes (C28)

**C28.01 — Borrado rápido: anclar al top (fix) + C28.02 — "Destacadas" primero.**

Dos mejoras de UX en la vista de tareas recientes (la preview de la pantalla de chat):

- **C28.01 — Anclar al top para permitir borrado rápido.** El contenedor de bienvenida/preview usaba `my-auto`, que centraba el bloque verticalmente; al borrar una tarea el bloque se contraía y se re-centraba en el mismo tick, impidiendo el `shift`+clic múltiple para borrar varias de seguidas. Ahora el centrado es condicional: con tareas recientes el bloque se ancla al top (las restantes no se mueven al borrar → el `shift`+clic encadenado funciona); sin tareas (bienvenida) se mantiene centrado como antes.
- **C28.02 — Sección "Destacadas" primero.** La preview separa ahora los grupos en dos: **"Destacadas"** (favoritos, `isFavorite`, sin límite) al inicio, y el **resto de chats** debajo (con el límite existente de 6), separadas por un divisor sutil (`--rencode-surface-border`, dark/light compatible). Sin favoritos → la vista es idéntica a la anterior (no aparece sección ni divisor); sin dead-ends. Los favoritos heredan la animación de borrado rápido de C28.01 (anclados al top), por lo que el `shift`+clic sigue funcionando.

100% frontend. Reutiliza la key i18n existente `history:favorites` (ES/EN).

**Archivos:** `webview-ui/src/components/chat/ChatView.tsx`, `webview-ui/src/components/history/HistoryPreview.tsx`, `webview-ui/src/components/history/__tests__/HistoryPreview.spec.tsx`.

## [0.0.64] — 12/11/2026

### 🎨 Consistencia visual del Modo Lite (C27.02)

**C27.02 — Consistencia visual.**

Pulido visual del **Modo Lite** (0.0.63): el control de visibilidad de secciones pasa a ser parte estable de la UI de settings, con comportamiento coherente y estado visual claro.

**Cambios:**
- **Sección "UI" permanente** (`sectionCatalog`): `"ui"` se cataloga como permanente (no ocultable) — es la casa del control de visibilidad. En el sidebar la fila `ui` se muestra **deshabilitada (gris)** para comunicar que no se puede ocultar.
- **No colapsable, con íconos:** `SectionVisibilityControl` siempre visible (no se pliega) y cada sección se muestra con su ícono (`sectionIcons`).
- **Guardado diferido:** los overrides de visibilidad se leen de `cachedState` y se aplican al **Guardar**, no al interactuar (misma convención de deferred save del resto de settings).
- **Reset limpio:** al desactivar el preset de Lite se **limpian los overrides** del usuario (restaurar vista completa), evitando estado fantasma.
- **Resync de indexing en caliente:** al cambiar la visibilidad de secciones, se **re-sincroniza el índice de indexing** para que el conteo refleje el nuevo estado sin reinicio.
- **Sidebar robusto:** scrollbar cuando el contenido desborda y cierre del gap de ancho en modo compacto.

**Archivos:** `webview-ui/src/components/settings/{sectionCatalog,SectionVisibilityControl,SettingsView,About}.ts(x)`, `webview-ui/src/context/ExtensionStateContext.tsx`, `webview-ui/src/components/welcome/WelcomeViewProvider.tsx`, `webview-ui/src/i18n/locales/{es,en}/{settings,welcome}.json`, `packages/types/src/{global-settings,vscode-extension-host}.ts`, `src/core/webview/ClineProvider.ts`.

## [0.0.63] — 11/11/2026

### 🎛 Modo Lite

**C27.01 — Modo Lite.**

Nueva feature que reduce la carga cognitiva de un usuario principiante al abrir Settings: oculta las secciones avanzadas (MCP, prefill, contexto, asistencia, etc.) y da **control absoluto** sobre qué secciones ve cada usuario.

**Modelo de 3 piezas + 1 egress:**
- `SECTION_ADVANCED_CATALOG` — `Record<SectionName, boolean>` exhaustivo. TypeScript rompe el build si falta catalogar una sección nueva (mismo mecanismo que `sectionIcons`). Catalogar una feature avanzada futura = 1 línea.
- `userSectionVisibilityOverrides` — `Partial<Record<SectionName, boolean>>`. Override por sección del usuario (control absoluto). Persistido.
- `liteModePreset` — `boolean`. Preset batch "ocultar todo el avanzado" (Decisión A: el override del usuario siempre manda).
- Egress `SectionVisibilityControl` — elemento de UI **permanente** (no es una `SectionName`, por construcción no puede ocultarse). Botón de engranaje fijo en el sidebar que expone preset + reset + override por sección. Nunca se oculta aunque el usuario oculte las 21 secciones.

**Derivación (1 línea):** `getEffectiveSectionVisibility(s) = userSectionVisibilityOverrides[s] ?? (liteModePreset ? !SECTION_ADVANCED_CATALOG[s] : true)`.

**Toggles:** en `About` (acceso rápido) y en la pantalla de bienvenida (onboarding, primera vez). Escriben al mismo `liteModePreset`, por lo que se mantienen en sincronía.

**Persistencia:** los 2 campos (`liteModePreset` + `userSectionVisibilityOverrides`) fluyen por el canal bidireccional estándar (`updateSettings`) y sobreviven reinicios. Lección §16.8 aplicada: en AMBAS `getState()` y `getStateToPostToWebview()`.

**Archivos:** `packages/types/src/{global-settings,vscode-extension-host}.ts`, `src/core/webview/ClineProvider.ts`, `webview-ui/src/context/ExtensionStateContext.tsx`, `webview-ui/src/components/settings/{SettingsView,sectionCatalog,SectionVisibilityControl,About}.tsx`, `webview-ui/src/components/welcome/WelcomeViewProvider.tsx`, `webview-ui/src/i18n/locales/{es,en}/{settings,welcome}.json`.

## [0.0.62] — 09/11/2026

### 🧬 Agent Evolution: mejoras duraderas al system prompt (C25)

**C25.01 — Agent Evolution (Evolución del agente).**

Nueva feature opt-in que permite al agente proponer mejoras duraderas al system prompt. Durante la tarea, si el agente detecta un patrón útil (regla de código, preferencia del usuario, corrección recurrente), propone una entrada con `{ section, title, instruction, rationale }` mediante la herramienta `agent_evolve`. La entrada aparece como card interactiva en el chat: el usuario puede **aprobar** (se persiste en `promptEvolution.entries` y se inyecta en la sección «PROMPT EVOLUTION» del system prompt para toda la sesión) o **rechazar** (no-op, la entrada no se escribe).

**Detalles:**
- Herramienta `agent_evolve` (opt-in, oculta si `promptEvolution.enabled !== true`).
- Card de chat `PromptEvolutionCard` con parse defensivo (`safeJsonParse` + try/catch) — lección C25.3.
- **Barra sticky `PromptEvolutionPendingBar`** anclada sobre el input: la propuesta pendiente nunca se pierde al hacer scroll; lista las directivas no resueltas y al resolverla la fila pasa a estado final (feedback) y sale de la barra.
- **Feedback no invasivo** al aprobar/rechazar: mini línea (verde/rojo) con auto-dismiss (2.5s) tanto en la barra como en la card en línea; la card ya resuelta reemplaza sus botones por ese feedback.
- Sección «PROMPT EVOLUTION» en el system prompt: declaración de capability (visible aunque no haya directivas aprobadas) + lista de directivas; rotación LRU por `maxTokens` (default 2000).
- Tab de settings «Evolución del agente»: toggle, presupuesto de tokens, lista de directivas aprobadas con remove individual y clear-all.
- Icono: `Dna` (lucide-react), sección `promptEvolution`.
- i18n ES + EN completo.

**Archivos:** `src/core/prompts/{system,types,sections/prompt-evolution}.ts`, `src/core/task/{Task,build-tools}.ts`, `src/core/prompts/tools/filter-tools-for-mode.ts`, `src/core/prompts/tools/native-tools/agent_evolve.ts`, `src/core/tools/AgentEvolveTool.ts`, `src/core/webview/{ClineProvider,webviewMessageHandler}.ts`, `packages/types/src/{vscode-extension-host,global-settings}.ts`, `webview-ui/src/components/chat/{ChatRow,PromptEvolutionCard,PromptEvolutionPendingBar,ChatView}.tsx`, `webview-ui/src/components/settings/{PromptEvolutionSettings,SettingsView,sectionIcons}.ts(x)`, `webview-ui/src/context/ExtensionStateContext.tsx`, `webview-ui/src/i18n/locales/{es,en}/{settings,chat}.json`.

## [0.0.61] — 04/11/2026

### 🔗 Rutas absolutas como chip + Marco de movimiento (motion framework)

**C26.01 — Chip visual para rutas absolutas referenciadas.**

Nueva regex `pathRegexGlobal` que detecta rutas absolutas con 2+ segmentos (ej. `/home/usuario/proyecto/notas.md`) y las renderiza como chip `.rencode-path-chip` (tint menta RE NMINT, para distinguirlas semánticamente de los comandos de barra: comando = acción `/cmd` · ruta = ubicación `/a/b`). El requisito de 2+ segmentos evita solapamiento con `commandRegexGlobal` (1 segmento). No matchea rutas relativas ni URLs. `max-width: 100%` + `word-break: break-all` para que rutas largas no desborden la fila.

**C21.02 — Marco de movimiento (motion framework).**

Preset de animación configurable en Personalización (`calm` / `flow`). Controla la entrada de filas nuevas y micro-pulsos en estado activo, aplicándose vía `data-motion` en `<html>` (solo `transform`/`opacity` → compositor, cero reflow). Default `calm` = sin entradas ni pulsos (cero reflow). Previsualización en vivo en settings.

**Archivos:** `src/shared/context-mentions.ts`, `webview-ui/src/components/chat/{ChatRow,CommandMentionText,TaskHeader,ReasoningBlock}.tsx`, `webview-ui/src/components/settings/{PersonalizationSettings,SettingsView}.tsx`, `webview-ui/src/context/ExtensionStateContext.tsx`, `packages/types/src/{global-settings,vscode-extension-host}.ts`, `src/core/webview/ClineProvider.ts`, `webview-ui/src/index.css`, i18n ES+EN.

## [0.0.60] — 02/11/2026

### 🛡️ Ajuste de system prompt para reducir alucinaciones (C25)

**C25.01 — Refuerzo de reglas anti-alucinación en el system prompt.**

Se ajusta el system prompt para mitigar alucinaciones: se refuerza la instrucción de no afirmar resultados sin verificarlos, de no inventar rutas, nombres de símbolos o outputs, y de distinguir explícitamente entre lo verificado y lo asumido.

**Archivos:** `src/core/prompts/sections/` (secciones de reglas/objective).

## [0.0.59] — 30/10/2026

### ✨ Comandos slash: chip por token + menú a mitad de texto + TaskHeader (C24)

**C24.01 — Chip `.rencode-slash-chip` solo sobre el token `/comando`, no todo el mensaje.**

Antes (C18.13), el criterio binario `message.text.startsWith("/")` envolvía **todo** el mensaje (comando + texto libre) dentro del chip. El texto escrito a continuación del comando heredaba el estilo de chip. Ahora se segmenta con el mismo `commandRegexGlobal` que el backend: cada token `/comando` → chip sutil; el resto → prosa normal (Mention, que también resalta `@menciones`).

**C24.02 — Comandos a mitad de texto también resaltados.**

El chip solo se pintaba si el mensaje *empezaba* por `/`. Un `/comando` en medio del texto se renderizaba sin chip. Mismo fix: segmentación por regex.

**C24.03 — Menú de sugerencias a mitad de texto.**

`shouldShowContextMenu` exigía `text.startsWith("/") && !text.includes(" ")` — solo al inicio del textarea. Nueva función `getCommandTokenAt(text, position)` detecta un token `/comando` "en curso" justo delante del cursor (al inicio **o** a mitad de texto). Al seleccionar, el token en curso se reemplaza preservando el texto circundante.

**C24.04 — Componente reutilizable `CommandMentionText`.**

Extracción DRY del render segmentado a `CommandMentionText.tsx` (nuevo), usado en 3 puntos: `ChatRow.tsx` (case `user_feedback`), `TaskHeader.tsx` (vista colapsada + expandida). Esto cubre también el caso del **primer mensaje** (comando como título de tarea).

**Archivos:** `CommandMentionText.tsx` (nuevo) · `ChatRow.tsx` · `TaskHeader.tsx` · `context-mentions.ts` (`getCommandTokenAt` + `shouldShowContextMenu`) · `ChatTextArea.tsx` (handleInputChange + handleMentionSelect).

## [0.0.58] — 29/10/2026

### 🐛 Fix chip de prefill congelado + barra de progreso + chips TPS (C23)

**C23.01 — Fix: el chip de prefill (C22.03) congelaba el % tras el 1er prefill.**

El chip mostraba el porcentaje máximo al que llegó el primer prefill (66%, 88%, 99%…) y lo dejaba pegado indefinidamente, hasta que un prefill posterior superaba ese valor. Causa raíz: el chip usaba un modelo *acumulativo* (C22.05) con `useCallback([isActive])` → **stale closure**: en prefills cortos, entre el tick `{active:true}` y el tick `{active:false}` React no re-renderizaba, así que `if (isActive)` en la rama de "terminado" fallaba y el grace timer (único punto que limpiaba `lastActivePrefill`) **nunca arrancaba**. La regla "no retroceder" (`p.percent < prev.percent → return prev`) además bloqueaba cualquier % menor posterior.

- **Fix:** `PrefillStatusChip.tsx` reescrito en modelo **state-driven** (sin memoria). Muestra el último mensaje recibido; si `active && progress > 0` → lo pinta, si no → reposo inmediato. Elimina grace timer, "no retroceder" y el multi-state (ya no hay stale closure).
- **Servicio Python NO era el bug:** verificado en vivo que el log llama-server emite `progress = 1.00` al completar y `GET /` devuelve `percent: 0` en reposo.

**C23.02 — Barra de progreso (reemplaza ícono Gauge):**

El ícone `Gauge` se sustituye por una **barrita** (`h-1.5 w-10 rounded-full`, fill `bg-[var(--rencode-color-ren)]` width = %) + el `%` al lado. Reposo: barra vacía `opacity-40`. Activo: `opacity-100`. Sin color hardcodeado (variables `--rencode-*`).

**C23.03 — Chips TPS (prefill + inferencia):**

Nuevo `TpsChips.tsx` (2 chips, 1 listener) a la derecha del chip de prefill, con valores **persistentes** ("último valor conocido", no vuelven a reposo):
- **Prefill TPS** (ícone `Timer`): `prompt eval time = … tokens per second` del último prompt.
- **Inferencia TPS** (ícone `Zap`): `eval time = … tokens per second` del último sampling.
- Muestran `—` hasta el primer parseo.

**Servicio Python (`prefill-monitor/app.py`):** 2 regex nuevas + 2 campos persistentes `prefill_tps` / `inference_tps` (NO se resetean en `_set_inactive()`). `EVAL_LINE` usa lookbehind `(?<!prompt )\beval time` para no matchear `prompt eval time` (sin ancla `^` — la línea empieza por timestamp). Verificado en vivo tras restart: `GET /` → `{"prefillTps": 102.3, "inferenceTps": 39.1}`.

- **Tipos:** `PrefillProgress` añade `prefillTps?` + `inferenceTps?`; `PrefillProgressMonitor.ts` los pasea en `emit`.
- **Archivos:** `app.py` · `packages/types/src/vscode-extension-host.ts` · `src/core/prefill/PrefillProgressMonitor.ts` · `webview-ui/src/components/chat/PrefillStatusChip.tsx` · `webview-ui/src/components/chat/TpsChips.tsx` (nuevo) · `ChatTextArea.tsx` · i18n `chat.json` (es+en).
- **Iconos:** `Timer`, `Zap`, `Gauge` verificados en lucide-react 1.24.0.

**C23.04 — Fix: el % parpadeaba (aparecía/desaparecía) durante el prefill.**

El servicio Python definía `active = changed` (el log creció *en ese tick* de 500ms). Durante un prefill largo, los ticks donde el log no crecía devolvían `active:false` aunque el prefill siguiera en curso → el chip hacía `setPrefill(null)` → el % parpadeaba.

- **Fix (`app.py`):** `active` ahora = hay un prefill **en curso** (`progress < 1.0`), no "el log creció este tick". El flag es estable durante todo el prefill y se reestablece solo cuando `progress` llega a `1.0` (→ `_set_inactive` → `percent 0`). Verificado en vivo tras `docker compose restart www`.

**C23.05 — Layout: barra inferior a 2 filas.**

La fila única de selectores + chips no cabía cómodamente. Se divide en 2 filas (`flex flex-col`):
- **Fila 1:** `ModeSelector` · `ApiConfigSelector` · `AutoApproveDropdown` + (TTS) `IndexingStatusBadge` (Búsqueda Semántica) a la derecha.
- **Fila 2** (solo `!isEditMode`): `PrefillStatusChip` + `TpsChips` (Estado % · Velocidad prefill · Velocidad sampling).

**C23.06 — Espaciado:** gap horizontal entre chips de la fila 2 `gap-0.5` → `gap-1.5`; gap vertical entre filas `gap-1`.

**C23.07 — Chip de prefill elástico (`flex-1`).**

El chip ocupa **todo el ancho libre** de la fila 2 (antes dejaba espacio sin usar). Nueva distribución: `[Gauge] Prefill [══════barra elástica══════] NN%`. La barra interior (`flex-1 min-w-0`) absorbe el ancho restante; los velocímetros quedan a la derecha. Se añaden ícone `Gauge` + etiqueta `chat:prefill.label` ("Prefill"). En reposo: `opacity-45` + % oculto (layout estable).

- **Archivo:** `webview-ui/src/components/chat/PrefillStatusChip.tsx` (reescrito `flex-1`) · i18n `chat.json` (es+en, key `prefill.label`).

**Nota de funcionamiento:** el monitor y los 3 chips corren de forma **continua e independiente** (un `setInterval` en el extension host que hace `GET` al servicio cada `prefillPollMs`, sin depender de mensajes del usuario). Se arranca al abrir el panel y corre hasta cerrarlo.

**C23.08 — Layout: fusión a una sola fila + chips compactos.**

El layout de 2 filas (C23.05) se percibía caótico y poco ordenado. Se fusiona en **una sola fila** con separación clara entre controles de sesión (izquierda) y métricas LLM (derecha):

`[Modo] [Config] [✓ Aprobaciones]  …  [índice] [Gauge ▓▓▓░░ 66%] [⚡ 74 t/s]`

- **`PrefillStatusChip`:** barra elástica `flex-1` (C23.07) reemplazada por **barra fija `w-10` (40px)** + `%`. Elimina la etiqueta "Prefill" (ahora solo `Gauge + barra + %`). Reposo: `opacity-45`.
- **`TpsChips`:** 2 chips (`Timer` + `Zap`) reemplazados por **1 mini-chip** con `Zap` que muestra el TPS de inferencia (el más relevante para el usuario). Al hover: tooltip con ambos valores (`Prefill: N t/s · Inferencia: N t/s`).
- **`ChatTextArea`:** las 2 filas (`flex flex-col`) se fusionan en **1 sola fila** (`flex`). Controles a la izquierda, métricas LLM a la derecha (`flex-shrink-0`).
- **i18n:** nuevas keys `tpsBothTooltip` + `tpsUnknownTooltip` (es+en).

**Archivos:** `PrefillStatusChip.tsx` · `TpsChips.tsx` (reescrito) · `ChatTextArea.tsx` · i18n `chat.json` (es+en).

## [0.0.57] — 29/10/2026

### 🔧 Prefill Monitor: API key por defecto (C22.06)

**C22.06 — Fix: servicio requería auth pero no se enviaba por defecto.**

El servicio `prefill-monitor` requiere autenticación Bearer pero `resolvePrefillConfig()` no tenía un default de `apiKey` (era `undefined` → sin header `Authorization`). El monitor siempre recibía `401 Unauthorized` y degradaba a `active: false`, haciendo que el chip permaneciera en modo reposo permanente (invisible).

- **Fix:** API key por defecto en `resolvePrefillConfig()` (ClineProvider.ts). *Retirado en C32.01: ya no hay valores por defecto.*
- Si el usuario configura una key propia en Settings → Prefill, esa tiene prioridad.
- **Archivos:** `src/core/webview/ClineProvider.ts`

## [0.0.56] — 29/10/2026

### 🔌 Prefill Monitor: servicio HTTP + autenticación + chip siempre visible (C22.02 + C22.03)

**C22.02 — Migración a servicio HTTP:**

El monitor de prefill migra de *tail directo del log* (extension host) a un **servicio HTTP dedicado** (`prefill-monitor`, Docker/Python 3.12). La extensión consume el endpoint vía `fetch()` con autenticación Bearer.

- **Servicio:** `prefill-monitor-www` (python:3.12-slim, `proxy_net` + `internal`, puerto LAN `19010:9100`).
- **Publicación:** detrás de NGINX con un subdominio propio (`server_name` único, CORS restringido).
- **Autenticación:** API key en `.env` del servicio. Middleware Bearer: 401 si no match. `GET /health` siempre abierto.
- **Config en Settings:** `prefillServiceUrl` + `prefillServiceApiKey`.
- **Degración elegante:** timeout 3s, si no responde → `active: false` (sin crash).

**C22.03 — Chip siempre visible + Test Connection:**

- **Chip siempre visible** en la barra inferior del chat:
  - Reposo: ícono Gauge estático, opacidad reducida, tooltip "LLM Server en reposo".
  - Prefill activo: Gauge girando + `animate-pulse` + porcentaje + tooltip con tokens/tps.
- **Botón "Probar conexión"** en Settings → Prefill:
  - Enruta el fetch a través del **extension host** (Node.js) para evitar restricciones CSP del webview.
  - Timeout 5s. Resultado inline: ✓ + JSON formateado, o ✗ + mensaje de error.

**C22.04 — Polling interval configurable:**

- Nuevo campo `prefillPollMs` en Settings → Prefill (default: 500ms, rango: 100–5000ms).
- Controla la frecuencia con la que el monitor consulta el servicio.
- Valores: `100` (máxima fluidez, 10 req/s; default desde 2026-12-26, antes `500`) → `5000` (ahorro, 1 req/5s).

### 📂 Archivos

| Capa | Archivo |
|------|---------|
| Servicio | `prefill-monitor/{app.py, docker-compose.yml, .env, prefill-monitor.conf, __documentation/README.md}` (repositorio aparte) |
| Types | `packages/types/src/global-settings.ts` · `packages/types/src/vscode-extension-host.ts` |
| Monitor | `src/core/prefill/PrefillProgressMonitor.ts` (reescrito: HTTP + auth) |
| Provider | `src/core/webview/ClineProvider.ts` (`resolvePrefillConfig`, 3 puntos getState) |
| Webview | `PrefillStatusChip.tsx` (siempre visible) · `PrefillSettings.tsx` (URL + API key + test) · `SettingsView.tsx` (tab "Prefill") · `sectionIcons.ts` (Gauge) |
| i18n | `locales/{es,en}/settings.json` · `locales/{es,en}/chat.json` |

---

## [0.0.55] — 28/10/2026

### 📈 Chip de avance de prefill del llama-server (C22.01)

Muestra al usuario el **porcentaje de avance del prefill** que el llama-server está
procesando en este momento, como **señal genérica** en la barra inferior del chat.
Resuelve la ansiedad de "¿sigue vivo?" cuando el modelo lee un archivo extenso: en
ese intervalo (entre enviar la request y recibir el primer token) el prefill puede
tardar varios segundos con contexto grande, y antes no había feedback.

**Cómo funciona:** el log del llama-server ya emite el progreso en vivo en cada
request (líneas `prompt processing … progress = X`). El extension host (Node, mismo
usuario del log) hace *tail* del log cada ~500 ms, parsea la última línea de
`prompt processing` y decide si hay un prefill "vivo" en curso (con `n_slots = 1`,
la última línea con `progress < 1` ES el prefill actual). No se asocia a ninguna
tarea concreta: es el estado genérico del server.

**Características:**
- **Chip diminuto** en la fila de badges inferior (junto al índice de código): ícono
  `Gauge` + porcentaje. **Aparece sólo mientras hay prefill en curso**; en reposo no
  contamina la UI.
- **Detalle al hover:** tokens procesados + velocidad (tokens/s), si el log lo reporta.
- **Degradación elegante:** si no se localiza el log del llama-server, la feature no
  arranca y no muestra nada (cero impacto).
- **Robusto a rotación/truncado:** el script del cluster trunca el log al reiniciar el
  server; el monitor se relee el tail en cada tick (no usa un watcher con offset fijo,
  que se desincronizaría).
- **Configurable:** la ruta del log se resuelve automáticamente (el `.log` más reciente
  del directorio de logs del servidor de modelos) y puede forzarse con el env `PREFILL_LOG_PATH`.

**Arquitectura:** monitor de polling en el extension host + mensaje dedicado de bajo
costo `prefillProgress` (patrón igual a `indexingStatusUpdate` / `assistanceProgress`)
+ chip reactivo en el webview. 100 % aditivo: no toca el flujo de la request, ni
`getState()`/`getStateToPostToWebview()`, ni el parser de tools.

**Archivos:**
- `src/core/prefill/PrefillProgressMonitor.ts` (nuevo — tail + parseo + deduplicación).
- `src/core/webview/ClineProvider.ts` (arranque/detención + resolución dinámica de la ruta del log).
- `packages/types/src/vscode-extension-host.ts` (tipo `prefillProgress` + interfaz `PrefillProgress`).
- `webview-ui/src/components/chat/PrefillStatusChip.tsx` (nuevo — chip + tooltip).
- `webview-ui/src/components/chat/ChatTextArea.tsx` (anclaje en la fila de badges).
- `webview-ui/src/i18n/locales/{es,en}/chat.json` (keys `prefill.*`).

**Estado:** beta. Pendiente validación en vivo + sync a producción.

---

## [0.0.54] — 27/10/2026

### 📝 Resumen Dinámico: artefacto de continuidad progresivo (C20.01)

Nueva tool **`build_summary`** que, en lugar de depender de la condensación (lenta y costosa,
y que pierde estructura), permite al agente **registrar progresivamente** los eventos relevantes
de la sesión en un **artefacto markdown** en disco. En la siguiente sesión agéntica, basta con que
el modelo lea ese artefacto para retomar el contexto: la continuidad deja de costar un LLM call
y pasa a ser un append pequeño por turno.

**Características:**
- **Progressivo y append-only:** el agente llama `build_summary` cuando ocurre algo relevante
  (decisiones y sus razones, reglas que impone el usuario, bugs/fixes, valores concretos, cambios
  de alcance). Cada llamada añade líneas `[HH:MM:SS] — …` al artefacto; nunca se reescribe. Las
  correcciones se añaden como línea nueva, no se corrige la anterior.
- **Cero tokens de lectura:** el modelo **no lee** el artefacto en sesión; solo lo escribe.
- **Ruta fija por sesión:** `~/.rencode/summaries/{slug}.md` (misma raíz que los slash commands).
  El slug se deriva del título de la sesión (o del parámetro opcional `name`); base dir configurable.
- **Heurística write/no-write:** la descripción de la tool (concreta, no verbosa) le dice al agente
  qué incorporar y qué descartar (saludos, confirmaciones vacías y pasos mecánicos NO entran).
- **Nivel de detalle (`detail`):** `concise` (una frase por evento) o `detailed` (con razones y
  contexto no obvio). Se inyecta en la descripción de la tool según la configuración.
- **Un clic:** chip en el chat (ruta + `+N`) y botón en las acciones de la tarea abren el `.md`
  en el editor para revisarlo o editarlo a mano.
- **Opt-in:** deshabilitado por defecto. Actívalo en **Configuración → Resumen dinámico**
  (toggle + directorio + nivel de detalle).

**Arquitectura:** tool nativa completa (7+2 capas: schema, `BaseTool`, parser 2-fases, dispatcher,
flag de disponibilidad por settings) + sección condicional del system prompt (estática, no invalida
el cache) + persistencia vía settings + UI (chip ChatRow, botón TaskActions, sección en Settings).

**Archivos (principales):**
- `src/core/prompts/tools/native-tools/build_summary.ts` (schema + heurística, factory por `detail`).
- `src/core/tools/BuildSummaryTool.ts` (implementación append-only + slug + ruta por sesión).
- `src/core/prompts/sections/build-summary.ts` (sección del system prompt condicional).
- `src/core/webview/ClineProvider.ts` (`openSummary` + `buildSummary` en `getState`/`getStateToPostToWebview`).
- `webview-ui/src/components/settings/DynamicSummarySettings.tsx` (config).
- `webview-ui/src/components/chat/{ChatRow,TaskActions}.tsx` (chip + botón un clic).

**Estado:** beta. Pendiente validación en vivo + sync a producción.

---

## [0.0.53] — 27/10/2026

### 🗂️ Reordenamiento del panel de configuración: orden lógico + divisores + mini títulos por categoría (C19.01)

El sidebar de Configuración se reorganiza en 4 categorías con una estructura coherente
y se añaden ayudas visuales (divisores entre grupos y mini títulos de categoría). La
sección "Idioma" (antes oculta) se hace visible dentro de "Apariencia".

**Nuevo orden (categorías separadas por divisores):**

- **Agente** — Proveedores · Contexto · Autoaprobación · Comandos de barra · Skills ·
  Reglas · Modos · Asistencia
- **Integraciones** — Servidores MCP · Puntos de control · Worktrees · Autocompletado ·
  Voz · Terminal
- **Apariencia** — UI · Notificaciones · Idioma · Personalización
- **Otro** — Experimental · Exportar Configuración

**Cambios:**
- **Divisores visuales:** una línea (`h-px`) con `--rencode-surface-border` se inserta
  automáticamente entre cada categoría (compatible dark/light, sin colores hardcodeados).
- **Mini títulos de categoría:** etiqueta discreta (10px, uppercase, atenuada) al inicio
  de cada grupo; se oculta en modo compacto. Etiqueta i18n
  `settings:categories.{agent|integrations|appearance|other}`.
- **"Idioma" visible:** la sección `language` ahora aparece en la sidebar (antes oculta),
  dentro de Apariencia.
- **Implementación:** la lista lineal `sectionOrder` se reemplaza por
  `sectionGroups: { label; sections: SectionName[] }[]` (un grupo = una categoría con
  etiqueta). El sidebar itera por grupo empujando divisor + título + items. `"prompts"`
  sigue oculto pero se conserva al final de `sectionOrder` para el índice de búsqueda.

**Archivos:**
- `webview-ui/src/components/settings/SettingsView.tsx` (`sectionGroups`, render del sidebar con divisores + mini títulos).
- `webview-ui/src/i18n/locales/{es,en}/settings.json` (sección `categories`).

**Estado:** 100% frontend. No toca backend, tipos ni persistencia.

---

## [0.0.52] — 26/10/2026

### 🎨 Consistencia visual del chat: alineación con la línea decorativa (C18.10–12)

Homologa el estilo visual de tres elementos del chat para que queden alineados con la línea
decorativa (`rencode-border-l`, hilo conductor C8.06) y entre sí.

- **C18.10** — Fila `context_status` (notificaciones de Context Budget Awareness): elimina la
  `opacity: 0.6` del envoltorio y el color explícito del ícono `Gauge`; ahora hereda el color por
  defecto del chatrow y usa `normalColor`/`fontSize`/`fontWeight` idénticos a la fila de estado
  estándar (`apiRequest.title`).
- **C18.11** — Fila `followup` (preguntas del agente + sugerencias): el cuerpo pasa de `ml-6` a
  `ml-2 pl-4 rencode-border-l`, mostrando la misma línea decorativa de indentación que todas las
  filas de tools.
- **C18.12** — `FileChangesPanel` ("Se han modificado N archivos"): cambia de `px-3` (12px) a
  `px-2` (8px) para que su chevron e ícono queden alineados con la línea decorativa (`ml-2 = 8px`)
  y con `CompactToolRow` (ya `px-2`).

## [0.0.51] — 26/10/2026

### 🎨 Estandarización visual del chat: iconos Lucide + migración del emoji del agente a icono + nuevos colores (C19.01–02)

Esta versión unifica la identidad visual del chat bajo un sistema de **iconos Lucide** profesional,
elimina los emojis y codicons residuales, y expande la paleta de personalización del agente.

**Estandarización de iconos en el chat (C19.01):**
- **Emojis → Lucide** en `ChatRow`: los casos `assistance_request` (🤝 → `<Handshake/>`) y
  `assistance_result` (✅/✖️ → `<CircleCheck/>`/`<CircleX/>`) ahora usan iconos Lucide consistentes
  con el resto del chat.
- **Codicons → Lucide** en todo el chat: `ChatRow` (server, error, arrow-swap, lock ×3,
  chevron-up/down ×2, terminal-cmd), `CommandExecutionError`, `AutoApprovedRequestLimitWarning`,
  `ProfileViolationWarning` (warning), `ErrorRow` (check/copy/chevron), `UpdateTodoListToolBlock`
  (feedback/checklist) y los botones de scroll de `ChatView` (chevron/history). Se eliminó la
  función residual `toolIcon()` y las clases `codicon` mezcladas en componentes Lucide.
- El `ChatRow` queda **libre de emojis** en el render (el emoji del agente se migró a icono).

**Migración del emoji del agente a icono Lucide (C19.02):**
- **`agentEmoji` → `agentIcon`**: el campo de personalización ahora guarda el slug de un icono
  Lucide (ej. `"bot"`, `"cpu"`, `"zap"`) en lugar de un emoji. Nuevo componente `AgentIcon` que
  resuelve el slug a su componente (fallback `Bot`).
- **Paleta de iconos (12):** Bot, Cpu, Zap, Brain, Rocket, Target, Wrench, Sparkles, Star,
  Code, Globe, Terminal. Disponible en onboarding (`AgentNamingStep`) y en
  Settings → Personalización.
- Migración limpia: el emoji guardado anteriormente se descarta; el default es ahora `Bot`.

**Nuevos colores del hilo conductor (C19.02):**
- Se añaden 4 acentos a la paleta, coherentes con la estética de la interfaz (light + dark):
  - **Neutral** (grises) — modo neutro: `#6b7280` / `#9ca3af`
  - **Steel** (azul acero) — `#4a6fa5` / `#7ba3d4`
  - **Plum** (violeta ciruela) — `#7c3aed` / `#a78bfa`
  - **Slate** (pizarra) — `#475569` / `#94a3b8`

### Archivos
- **Nuevo:** `webview-ui/src/components/chat/AgentIcon.tsx`
- **Backend/types:** `packages/types/src/global-settings.ts`, `packages/types/src/vscode-extension-host.ts`,
  `src/core/webview/ClineProvider.ts` (getState + getStateToPostToWebview)
- **UI:** `ChatRow.tsx`, `ChatView.tsx`, `CommandExecutionError.tsx`, `AutoApprovedRequestLimitWarning.tsx`,
  `ProfileViolationWarning.tsx`, `ErrorRow.tsx`, `UpdateTodoListToolBlock.tsx`,
  `PersonalizationSettings.tsx`, `SettingsView.tsx`, `AgentNamingStep.tsx`, `WelcomeViewProvider.tsx`
- **CSS/i18n:** `index.css`, `TranslationContext.tsx`, `locales/{es,en}/{settings,welcome}.json`

---

## [0.0.50] — 26/10/2026

### 🎛️ Asistencia en paralelo: UI en vivo + control world-class del modelo secundario (C17.04–06, C18.01–09)

Sobre el núcleo de C17.02 (el ghost ya ejecutaba tools), esta versión da al usuario
**control de clase mundial** sobre el modelo secundario: qué puede hacer, cuánto esfuerzo
gasta, cuánto cuesta, qué archivos toca — con una UI en vivo y consistente con el chat.

**Visibilidad y control en vivo:**
- **Acordeón / "sub-chat" en vivo** — `AssistanceProgressCard` (collapsable): estado + última
  acción + contador + tiempo + tokens. Desplegado: timeline completo numerado de cada acción
  del ghost + tarea + perfil + archivos + resumen final. Auto-despliega al arrancar.
- **Detener y capturar / Abortar** — mientras el ghost está `working`: capturar lo hecho hasta
  ese momento (marcado parcial, lo entrega el primario) o abortar agresivamente. Ambos idempotentes.
- **Coste en vivo** — `tokensIn`/`tokensOut` en cada update; el card muestra la suma compacta
  (ej. "4.2K tokens") en el header.
- **Archivos modificados** — `filesTouched` extraído del timeline (write/apply_diff) como chips.
- **Dismiss (X)** — visible solo en estados terminales; limpia el card sin afectar al job.
- **Scroller en acordeón** — el cuerpo expandido (`max-h-64 overflow-y-auto`) con header fijo.
- **Identificación multi-job** — el card de aprobación muestra `[perfil]` + fragmento de tarea.
- **Estilo consistente** — `--rencode-surface` + stripe de acento a la izquierda (filosofía
  "Background Opacity First", C8.03), sin borde perimetral prominente.

**Control de alcance y esfuerzo (el problema de los 32K tokens):**
- **Scope control** — `assistance.allowWrites` / `assistance.allowCommands` en Settings →
  Asistencia. Si un flag es `false`, esa clase de acción se auto-niega sin aprobación (el ghost
  hace forward progress sin tocar archivos/comandos).
- **Máximo de acciones** — `assistance.maxActions` (límite duro de tool calls; default sin
  límite). Al alcanzarlo, el ghost se detiene y captura su resultado parcial.
- **Calibración de esfuerzo** — instrucción de eficiencia inyectada al prompt del ghost
  ("mínimo de tool calls, 3–5 típicas, no over-research"), sin tocar el system prompt del primario.
- **Primario no stuck** — tras delegar, el tool result instruye al primario a llamar
  `attempt_completion` de inmediato (antes se quedaba en "Procesando..." esperando).

**Cambios:**
- `packages/types/src/global-settings.ts` — `assistance.allowWrites` / `allowCommands` / `maxActions`.
- `packages/types/src/vscode-extension-host.ts` — payload de `assistanceProgress` (tokens, filesTouched) y `assistanceApproval` (profile, taskSnippet).
- `src/core/assistance/GhostTask.ts` — scope gate, `maxActions` gate, tokens en `emitProgress`.
- `src/core/tools/AskForAssistanceTool.ts` — plumb de scope/maxActions + tool result accionable.
- `src/core/prompts/tools/native-tools/ask_for_assistance.ts` — descripción: no esperar, llamar `attempt_completion`.
- `src/core/webview/ClineProvider.ts` — `effortInstruction`, `postProgress` con tokens, `finalizeGhostJob` con filesTouched, approval payload.
- `webview-ui/.../chat/AssistanceProgressCard.tsx` (**nuevo**) — card en vivo (tokens, files, dismiss, scroller, restyling).
- `webview-ui/.../chat/AssistanceApprovalCard.tsx` — perfil + tarea.
- `webview-ui/.../chat/ChatView.tsx` — upsert por jobId, dismiss, limpieza en reset.
- `webview-ui/.../settings/AssistanceSettings.tsx` — checkboxes de scope + input `maxActions`.
- i18n `chat.json` / `settings.json` (ES+EN).

> Nota: beta `0.0.50`. El secundario usa el **mismo modelo** que el primario (intencional); el
> control de esfuerzo se logra con instrucción + `maxActions` + `timeoutMs`. Pendiente validación
> en vivo antes de homologar a producción.

---

## [0.0.49] — 25/10/2026

### 🤝 Asistencia en paralelo con tools: el modelo secundario ejecuta sus propias herramientas (C17.02)

El modelo secundario de `ask_for_assistance` ahora es un **Task "ghost" headless y efímero**
que corre **en paralelo** al modelo principal usando el **mismo motor de tools** (read, search,
write, ejecutar comandos). El principal no se bloquea: sigue trabajando y recibe el resultado
más tarde como `<sysmsg type="assistance_result">` con un **resumen de una línea por acción**
construido mecánicamente (sin depender de la calidad del LLM secundario), incluidas las acciones
realizadas, los errores y un breve resultado. El modelo principal decide qué (si algo) hacer
a continuación.

- **Task ghost:** instanciación completa de `Task` con el perfil secundario, **sin** apilar en el
  stack del provider (el principal sigue siendo la tarea visible — sin clobber de la UI) y
  **efímero** (no persiste HistoryItem ni archivos en disco).
- **Resumen de acciones (1 línea por tool_use):** `buildActionSummary()` parsea el historial API
  del ghost → `Actions performed: ...`, `Errors encountered: ...` y `Result: ...`. Los errores se
  explicitan para que el principal pueda rehacer o evitar el trabajo fallido.
- **Aprobaciones:** read-only + `ask_followup_question` siempre auto-aprobados. Las acciones de
  **escritura/ejecución** dependen de la nueva opción `assistance.autoApproveAll`:
  - `false` (por defecto): el ghost **pausa** y muestra una mini-sección de aprobación en el chat
    del principal (botones Aprobar/Denegar, canal dedicado `assistanceApproval`).
  - `true`: auto-aprobación total (con **advertencia de riesgo** en Settings).
- **Config:** toggle `autoApproveAll` + warning en Settings → Asistencia.
- **Sistema de prompts:** el tool `ask_for_assistance` y la sección `SYSTEM MESSAGES` describen
  el nuevo formato de resultado (resumen de acciones) y que el secundario corre con sus propias tools.

**Cambios:**
- `src/core/assistance/GhostTask.ts` (**nuevo**) — subclase `Task` con override de `ask()` (política de aprobación) + sin persistencia.
- `src/core/assistance/buildActionSummary.ts` (**nuevo**) — extractor mecánico del resumen de acciones.
- `src/core/assistance/AssistanceManager.ts` — `registerGhostJob()` (job sin single-completion).
- `src/core/task/Task.ts` — `saveClineMessages`/`saveApiConversationHistory` → `protected` (para que el ghost sea efímero).
- `src/core/tools/AskForAssistanceTool.ts` — ahora spawnea el ghost en vez de una single-completion.
- `src/core/webview/ClineProvider.ts` — `createGhostAssistanceTask()`, `finalizeGhostJob()`, canal de aprobación (`ghostApprovalWaiters`) + `resolveAssistanceApproval()`.
- `src/core/webview/webviewMessageHandler.ts` — case `assistanceApprovalResponse`.
- `packages/types/src/{global-settings,vscode-extension-host,message}.ts` — `autoApproveAll`, types de mensaje, `assistance_approval` clineSay.
- `webview-ui/.../chat/AssistanceApprovalCard.tsx` (**nuevo**) — tarjeta de aprobación.
- `webview-ui/.../chat/ChatView.tsx` — estado + handlers + render de las tarjetas.
- `webview-ui/.../settings/AssistanceSettings.tsx` + i18n `settings.json`/`chat.json` (ES+EN).
- `src/core/prompts/sections/context-budget.ts` + `native-tools/ask_for_assistance.ts` — texto actualizado.

> Nota: beta `0.0.49`. Pendiente validación en vivo con un perfil real antes de homologar a producción.

---

## [0.0.48] — 24/10/2026

### 🎨 Consistencia visual del indicador de contexto con la paleta del usuario

El indicador de uso de contexto (barra de progreso + círculo del TaskHeader) ahora es
coherente con el acento personalizable del usuario en vez de usar colores fijos que
desentonaban con la interfaz.

- **Barra y círculo:** su estado normal ("safe") hereda el acento personalizable
  (`--rencode-chatrow-accent`), por lo que sigue la paleta elegida (navy/mint/cyan/coral/amber)
  en light y dark.
- **Tramo crítico (≥70%):** conserva el rojo semántico en barra y círculo (no adopta el acento).
- **Texto del TaskHeader:** pasa a escala de grises neutra (`--vscode-foreground`); el estado
  se comunica por el color del círculo, no por el texto.

**Cambios:**
- `webview-ui/src/index.css` — `--rencode-color-context-safe` apunta a `--rencode-chatrow-accent` (light + dark).
- `webview-ui/src/components/chat/TaskHeader.tsx` — el texto del indicador pasa a color neutro.

---

## [0.0.47] — 24/10/2026

### 🧮 Context Budget Awareness: conciencia de presupuesto para el modelo (C16.01)

El modelo ahora recibe notificaciones de presupuesto de contexto inyectadas en su
conversación en umbrales clave, para auto-regular su comportamiento de forma gradual.

- **3 niveles:** `init` (tras el primer intercambio, informativo) · `mid` (50%) ·
  `high` (75%). En "high" el modelo prioriza la finalización y sugiere condensar (sin ejecutarlo).
- **Triggers one-shot por nivel** (Set); `mid`/`high` re-armables tras una condensación que baje
  el contexto por debajo del umbral; `init` one-shot estricto.
- **Glosa `<sysmsg type="context_budget">`:** identifica al modelo que la alerta es sistémica,
  no del usuario. Nueva sección "SYSTEM MESSAGES" en el system prompt (estática, condicional al
  toggle `enabled`).
- **Configurable:** `contextBudget` en GlobalSettings (master + 3 niveles + 3 templates
  personalizables). UI en Settings → Contexto.
- **Feedback visual:** fila sutil en el chat (ícone `Gauge`, `context_status`, 0 tokens al modelo).

**Cambios:**
- `packages/types/src/context-budget.ts` (**nuevo**) — tipos + `DEFAULT_CONTEXT_BUDGET` + umbrales.
- `packages/types/src/global-settings.ts`, `vscode-extension-host.ts`, `message.ts` — schema + Pick + clineSay.
- `src/core/task/Task.ts` — `checkContextBudget()` + `injectContextStatus()` + llamada en el loop.
- `src/core/prompts/sections/context-budget.ts` (**nuevo**) — sección "SYSTEM MESSAGES".
- `webview-ui/src/components/chat/ChatRow.tsx` — case `context_status`.
- `webview-ui/src/components/settings/ContextManagementSettings.tsx` — sección de configuración.
- `webview-ui/src/i18n/locales/{es,en}/{chat,settings}.json`.

---

## [0.0.46] — 22/10/2026

### 📊 Context Breakdown: desglose del consumo de contexto (C15.01 + C15.02)

Nuevo popover **Contexto** en el TaskHeader (ícono de gráfico de barras junto a la barra de
progreso) que muestra, en tiempo real, qué está consumiendo la ventana de contexto del modelo.
Categorías: **System Prompt**, **Usuario**, **Asistente**, **Tool Results** y **Otros** (definiciones
de tools + diferencia con el conteo real). Cada categoría muestra tokens estimados (charCount/4),
porcentaje y número de mensajes.

- **Condensar contextual:** botón dentro del popover para condensar el contexto (~75%) con
  estado de carga y mensaje "ya optimizado" cuando no hay margen.
- **Aviso de contexto alto:** cuando el consumo supera un umbral, se muestra un banner con
  porcentaje y acción "Condensar".

**Cambios:**
- `packages/types/src/context-management.ts` — tipos `ContextCategory`, `ContextBreakdownItem`, `ContextBreakdown`.
- `packages/types/src/vscode-extension-host.ts` — mensajes `getContextBreakdown` / `contextBreakdownResponse`.
- `src/core/task/Task.ts` — `getContextBreakdown()` + `cachedSystemPrompt` + `estimateTokens()`.
- `src/core/webview/webviewMessageHandler.ts` — handler del request.
- `webview-ui/src/components/chat/ContextBreakdownPopover.tsx` (**nuevo**) — popover con tabla de categorías.
- `webview-ui/src/components/chat/TaskHeader.tsx` — botón trigger + prop `isCondensing`.
- `webview-ui/src/components/chat/ChatView.tsx` — pasa `isCondensing` al TaskHeader.
- `webview-ui/src/i18n/locales/{es,en}/chat.json` — strings `contextBreakdown.*` + `contextWarning.*`.

---

## [0.0.45] — 19/10/2026

### 🎙️ Entrada por voz vía Whisper (C13.01)

El usuario puede hablar en vez de escribir en el chat. Nuevo tab **Settings → "Voz"** con
input para configurar el endpoint Whisper compatible (formato OpenAI).

- **Botón de micrófono** en el textarea (visible solo si `whisperUrl` está configurado).
- **VoiceInputBar:** barra con waveform animada (Web Audio API AnalyserNode), timer MM:SS,
  cancel/stop/send.
- **Transcripción:** POST multipart form-data al endpoint → texto insertado en el textarea.
- **Persistencia:** `whisperUrl` (GlobalSettings). Vacío/nulo = entrada por voz deshabilitada.

### 📋 Agrupar tool calls en el chat — activo por defecto

Nueva opción en **Settings → UI**: "Agrupar llamadas a herramientas". **Activa por defecto.**
Los mensajes de tools consecutivas se muestran en formato compacto (una línea por herramienta
con ícono, nombre y contexto). Haz clic en cualquier línea para expandir el detalle completo.

- **Renderizado:** cada tool message se muestra como una fila compacta (~16px): ícono +
  `tool_name` + contexto breve + ✓. Click expande al `ChatRow` estándar.
- **Íconos por tool:** read_file (libro), search_files (lupa), execute_command (terminal),
  write_to_file (diff), search_web (globe), fetch_url (link), etc.
- **Streaming:** la última tool en streaming muestra animación pulse.

**Cambios:**
- `packages/types/src/global-settings.ts` — `whisperUrl` + `groupByToolCalls`.
- `packages/types/src/vscode-extension-host.ts` — `ExtensionState` (+`whisperUrl`, +`groupByToolCalls`).
- `src/core/webview/ClineProvider.ts` — exposición en `getState()` + `getStateToPostToWebview()`.
- `webview-ui/src/context/ExtensionStateContext.tsx` — init + normalization.
- `webview-ui/src/components/settings/UISettings.tsx` — checkbox "Agrupar llamadas a herramientas".
- `webview-ui/src/components/settings/VoiceSettings.tsx` (**nuevo**) — tab "Voz".
- `webview-ui/src/components/settings/SettingsView.tsx` — destructure + handleSubmit + props.
- `webview-ui/src/components/chat/CompactToolRow.tsx` (**nuevo**) — fila compacta de tool.
- `webview-ui/src/components/chat/VoiceInputBar.tsx` (**nuevo**) — barra de grabación.
- `webview-ui/src/components/chat/ChatView.tsx` — integración de CompactToolRow.
- `webview-ui/src/components/chat/ChatTextArea.tsx` — botón mic + `isVoiceMode`.
- `i18n/locales/{es,en}/settings.json` — `ui.groupByToolCalls` + `voice`.
- `i18n/locales/{es,en}/chat.json` — strings de voz.

**Estado:** beta + producción.

---

## [0.0.44] — 11/10/2026

### 🖼️ Actualización de icono

Se actualiza el ícono principal de la extensión (`icon.png`) con la nueva identidad visual.
Sin cambios de funcionalidad (ajuste menor de imagen + README).

**Cambios:**
- `src/assets/icons/icon.png` — nuevo icono.
- `README.md` — actualización menor.

---

## [0.0.43] — 11/10/2026

### 🔍 Code Index: auto-detección de dimensión + selector de modelo inteligente (C12.01 + C12.02)

El code index (`codebase_search`) deja de exigir meter la dimensión del modelo a mano para modelos
no registrados, y sus providers **Ollama** y **OpenAI-compatible** pasan de un input de texto libre a
un **picker buscable** (mismo componente/lógica que el de Proveedores) que auto-lista los modelos del
endpoint con fallback a entrada manual.

**C12.01 — Auto-detección de dimensión:** `createVectorStore()` ahora resuelve la dimensión en 4
escalones: (1) diccionario `EMBEDDING_MODEL_PROFILES` (gratis) → (2) **probe de 1 llamada** al
embedder que mide la longitud del vector real → (3) dimensión manual del usuario → (4) error.
`createVectorStore()`/`createServices()` pasan a ser `async`. Se registra `embeddinggemma-2` (768)
en el diccionario Ollama. Los modelos conocidos siguen siendo instantáneos (el probe solo se dispara
para modelos no registrados).

**C12.02 — Selector de modelo inteligente:** Ollama lista `{baseUrl}/api/tags` y OpenAI-compatible
`{baseUrl}/models`. Al elegir modelo, el campo "Dimensión" se oculta (la auto-detección la resuelve);
solo aparece como fallback manual cuando no hay modelo elegido. `AutocompleteModelPicker` ahora es
parametrizable (`modelsUrl`/`label`/`hintKey`) y `getAutocompleteModels` acepta un `modelsUrl`
explícito (para endpoints de listado no estándar como Ollama).

**Cambios:**
- `src/services/code-index/service-factory.ts` — resolución de dimensión en 4 escalones + `detectVectorDimension()` + `createVectorStore()`/`createServices()` async.
- `src/services/code-index/manager.ts` — `await createServices()`.
- `src/shared/embeddingModels.ts` — `embeddinggemma-2` (768) en el diccionario Ollama.
- `webview-ui/src/components/settings/AutocompleteModelPicker.tsx` — parametrizable (`modelsUrl`/`label`/`hintKey`).
- `webview-ui/src/components/chat/CodeIndexPopover.tsx` — Ollama + OpenAI-compatible: input libre → picker inteligente + "Dimensión" se oculta al elegir.
- `src/core/autocomplete/fetchModels.ts` — `getAutocompleteModels(baseUrl, apiKey, modelsUrl?)`.
- `src/core/webview/webviewMessageHandler.ts` — `requestAutocompleteModels` pasa `modelsUrl`.
- `src/services/code-index/__tests__/service-factory.spec.ts` — tests actualizados a async + nuevos casos de auto-detección.

**Estado:** beta + producción. Build `pnpm build` 3/3 ✓. Nota de infraestructura: Ollama desplegado
en local (Ollama); Qdrant pendiente (ver README Sección 6.10.3).

---

## [0.0.41] — 10/10/2026

### 🌐 Motor de búsqueda web configurable

El endpoint SearXNG de la herramienta `search_web` deja de estar hardcodeado en el núcleo y
pasa a ser configurable desde la interfaz.

- **Nueva sección Settings → "Búsqueda Web"** (icono `Globe`): un input para la URL base del
  motor SearXNG (`/search?format=json`).
- **Persistencia** en el estado global de la extensión (`searxngUrl`); no se pierde al guardar.
- Campo **vacío/nulo → default** `https://searxng.rendev.cl` (comportamiento anterior).
- **i18n** completo en español e inglés.

**Cambios:**
- `packages/types/src/global-settings.ts` — `DEFAULT_SEARXNG_URL` + field `searxngUrl`.
- `packages/types/src/vscode-extension-host.ts` — `ExtensionState` (+`searxngUrl`).
- `src/core/tools/SearchWebTool.ts` — lee `searxngUrl` en runtime + normaliza la URL.
- `src/core/webview/ClineProvider.ts` — exposición en `getState()` **y** `getStateToPostToWebview()`.
- `webview-ui/.../settings/WebSearchSettings.tsx` (nuevo) + `SettingsView.tsx` (tab + icono + render + persistencia).
- `i18n/locales/{es,en}/settings.json` — sección `webSearch`.

**Estado:** beta. Pendiente de sincronización a `rencode` (producción).

---

## [0.0.40] — 10/10/2026

### 🦋 Rebrand de identidad de la extensión a "Butterfly"

Renombre de la identidad visible de la extensión (displayName, vistas de sidebar, toolbar,
configuración) a **Butterfly**, co-equitativa con **RenCode** (el motor). Los identificadores
técnicos (workspace `name`, Extension ID, publisher) se mantienen.

- `displayName`: `Butterfly` (producción) / `Butterfly - Beta` (beta).
- `description`: `Tu IA agéntica, más fácil`.
- NLS (ES + EN) actualizado.

**Cambios:** `src/package.json`, `src/package.nls.json`, `src/package.nls.es.json`.

---

## [0.0.39] — 27/08/2026

### Ajuste a configuración de importación y exportación

Se estandariza función de acuerdo al naming de la aplicación.

---

## [0.0.38] — 26/08/2026

### ✏️ Ajuste menor a `apply_diff` (C11.05)

Mejora del prompt de la tool `apply_diff` para reducir fallos de formato con modelos pequeños:
se reemplazan los placeholders del ejemplo por un caso concreto (`const maxRetries = 3` → `5`) y se
añade la invariante explícita de que cada bloque DEBE abrir con el marcador `SEARCH` (un opener
ausente es un error de parse que no se repara automáticamente).

**Cambios:**
- `src/core/prompts/tools/native-tools/apply_diff.ts` — `DIFF_PARAMETER_DESCRIPTION` actualizado.
- Sincronizado a `rencode` (producción).

---

## [0.0.37] — 24/08/2026

### 🪶 Reducción del peso del VSIX (C12.01)

El paquete VSIX pasa de **30.07 MB / 1805 archivos** a **13.1 MB / 506 archivos**
(−56% de peso, −72% de archivos), eliminando contenido no esencial sin perder
funcionalidad.

**Cambios:**

- **Sourcemaps excluidos** del VSIX (50 MB descomp., 361 archivos).
- **Tree-sitter selectivo:** solo 10 WASM de lenguajes comunes (typescript, tsx,
  javascript, python, rust, go, java, html, css, json). Eliminados 26 WASM de
  lenguajes de nicho (objc, ocaml, tlaplus, kotlin, c_sharp, swift, etc.).
- **esbuild excluido** del VSIX (12 MB) — solo necesario para custom tools.
- **vscode-material-icons eliminados** (911 archivos, 4.1 MB) — reemplazados por
  íconos Lucide (`File` / `Folder`) en el ContextMenu.
- **Archivos residuales eliminados:** `roo-logo.svg` (279 KB), `roo.png` (23 KB),
  `rencode-logo.png` (539 KB).
- **Código muerto limpiado:** inyección `MATERIAL_ICONS_BASE_URI` eliminada de
  `ClineProvider.ts` (2 bloques).

**Detalle por directorio:**

| Directorio | Antes | Después |
|-----------|-------|---------|
| `dist/` | 95.58 MB / 62 | 26.65 MB / 34 |
| `webview-ui/` | 47.93 MB / 801 | 15.95 MB / 441 |
| `assets/` | 3.14 MB / 926 | 1.9 MB / 15 |

---

## [0.0.36] — 23/08/2026

### 🧹 Limpieza de paquetes innecesarios del monorepo (C11.04)

Se eliminan cuatro paquetes/apps que no son necesarios para construir ni publicar la
extensión VS Code, purgando todas sus referencias. El monorepo queda reducido a la
cadena de build de la extensión (100% local): `src/` + `webview-ui/` +
`packages/{types,core,ipc,build,config-*}`.

**Paquetes eliminados:**
- `apps/cli/` — Agente CLI (`roo`), binario público independiente.
- `apps/vscode-nightly/` — Canal nightly alternativo (app huérfana de CI).
- `apps/vscode-e2e/` — Test E2E de la extensión (herramienta de CI).
- `packages/vscode-shim/` — Shim de la API `vscode` (solo lo usaba el CLI).

**Cambios:**
- Borrado de los 4 directorios (299 archivos) + workflows `cli-release.yml` y `e2e.yml`.
- Purga de referencias: `knip.json`, `package.json` (root, scripts `*nightly`), `.changeset/config.json`, `code-qa.yml` (cobertura cli/cloud/telemetry).
- Wiring de nightly eliminado de `webview-ui/` (`package.json`, `turbo.json`, `vite.config.ts`, `sourcemapPlugin.ts`) y `scripts/install-vsix.js`.
- Eliminada la dependencia rota `@ren-code/cloud` de `src/package.json` (residuo de C11.02).
- `nightly-publish.yml` (pre-release de la extensión principal) se conserva intacto.
- Lockfile regenerado (`pnpm install`).
- Doc: `docs/ciclo11/c11.04-limpieza-paquetes-innecesarios.md`.

---

## [0.0.35] — 22/08/2026

### 🧹 Eliminación total del paquete cloud + MDM (C11.02)

Se elimina el paquete `@ren-code/cloud` (auth cloud, organizaciones, marketplace
organizational, sync) y el módulo MDM (`MdmService`) de forma total e irreversible.
Son características multi-tenant/enterprise no usadas que añaden complejidad y
superficie de ataque. La extensión queda 100% local: sin login, sin organizaciones
ni allow-list MDM.

**Cambios:**
- Borrado completo de `packages/cloud/` y `src/services/mdm/`.
- `packages/types/src/cloud.ts` → recortado a `OrganizationAllowList`/`ORGANIZATION_ALLOW_ALL` + tipos mínimos `CloudUserInfo`/`CloudOrganizationMembership` (siempre vacíos).
- `ExtensionState`: los campos cloud pasan a opcionales (el webview usa defaults seguros).
- `ClineProvider`: eliminados estado cloud, sync de perfiles, `checkMdmCompliance`, validación `ProfileValidator`/allow-list y logout cloud.
- `webviewMessageHandler`: eliminados los handlers cloud (`rooCloudSignIn`, `cloudLandingPageSignIn`, `rooCloudSignOut`, `rooCloudManualUrl`, `switchOrganization`, `showMdmAuthRequiredNotification`, `clearCloudAuthSkipModel`) y el import de `@ren-code/cloud`.
- `extension.ts` / `registerCommands.ts`: eliminada la init de `CloudService` y `MdmService`.
- `Task.ts`: eliminado el path `CloudService.captureEvent` (dead-path).
- Limpieza de mocks/refs cloud en ~15 archivos de test.
- Doc: `docs/ciclo11/c11.02-eliminar-cloud-mdm.md`.

---

### 🧹 Eliminación total de telemetría (C11.01)

Se elimina la telemetría (PostHog) de la aplicación de forma total. La telemetría es una
característica inútil que no aporta valor al usuario ni al producto.

**Cambios:**
- Borrado completo de `packages/telemetry/` (cliente PostHog, schemas, types).
- Eliminada la dependencia `@ren-code/telemetry` de `src/package.json` y `posthog-js` de `webview-ui/package.json`.
- `packages/types/src/telemetry.ts` → eliminado. Infraestructura de errores → `error.ts`. Schemas de propiedades de app → `app-properties.ts`. Bloque PostHog → eliminado.
- Eliminados `telemetrySetting`, `telemetryKey`, `machineId` de `ExtensionState`, `globalSettingsSchema` y `ClineProvider`.
- Eliminada la implementación de `TelemetryPropertiesProvider` en `ClineProvider`.
- Eliminados los allows de `*.posthog.com` de las cabeceras CSP del webview.
- Borrado `webview-ui/src/utils/TelemetryClient.ts` (cliente PostHog del webview).
- Borrado `webview-ui/src/components/common/TelemetryBanner.tsx` (banner de opt-in).
- Eliminadas todas las llamadas a `telemetryClient.capture(...)` en la UI (ErrorBoundary, DismissibleUpsell, MarketplaceItemCard, ModeSelector, UISettings, App).
- Eliminados los strings i18n de telemetría (welcome + settings, EN + ES).
- Limpieza de ~90 archivos de test (mocks, fixtures, guards).
- `packages/cloud/src/telemetry.ts` — módulo local autocontenido para el paquete cloud (eliminación en C11.02).

---

## [0.0.34] — 22/08/2026

### 🧹 Eliminación del Announcement modal

Se elimina la funcionalidad de "anuncio de versión" (modal que se mostraba al abrir la extensión tras cada release). La información de novedades queda cubierta por este CHANGELOG.

**Cambios:**
- Deshabilitado el componente `Announcement` y el botón `VersionIndicator` (código comentado para rollback fácil).
- Eliminados los strings i18n asociados (`chat:announcement.*` en ES + EN).
- `shouldShowAnnouncement` ahora es opcional en el tipo `ExtensionState`.
- Sin impacto en el system prompt, tools ni funcionalidad existente.

---

## [0.0.33] — 20/08/2026

### ✨ Unificación de acento + Consistencia tipográfica (C9.04)

El color elegido por el usuario (C9.03) ahora también se aplica a los **botones primarios** y **sliders** de la interfaz, para que toda la UI adopte el acento de forma coherente. Además, la pestaña "Personalización" se alinea tipográficamente con el resto de secciones.

**Botones primarios:**
- Al elegir un color de la paleta (Menta, Cian, Coral, Ámbar), los **botones primarios** de la interfaz adoptan ese color.
- El texto del botón se mantiene **blanco** en ambos temas (light y dark) para garantizar legibilidad.
- Hover (más claro) y Active (más oscuro) proporcionan feedback de interacción consistente.
- **Navy (default):** conserva el indigo desaturado original — sin cambios si el usuario no personaliza.

**Sliders:**
- La **pista (range)** y el **thumb** de los sliders adoptan el acento personalizable.
- Afecta todos los sliders en Settings (Contexto, UI, etc.).

**Consistencia tipográfica (Personalización):**
- La pestaña "Personalización" ahora usa el mismo `<SectionHeader>` estándar que las otras 21 secciones de Settings (misma jerarquía: title + descripción, sticky, sin ícono).
- Se **elimina** el ícono decorativo que diferenciaba visualmente esta sección.
- Añadida descripción: "Nombre, emoji y color del hilo del chat."

---

## [0.0.32] — 19/08/2026

### ✨ Mejoras de UI del chat + Color personalizable del hilo conductor (C9.03)

Mejoras menores en la interfaz del chat y una nueva opción de personalización. Todos los cambios son de presentación; no tocan el system prompt ni las tools.

**Emoji personalizable en el chat:**
- El bloque donde el agente habla ("… ha dicho") y el bloque "Tarea completada" ahora muestran el **emoji elegido por el usuario** (default 🦎) en lugar de un ícono fijo. Se reutiliza el token `.rencode-chatrow-icon` para mantener el tamaño (16px) y la alineación.

**Mensajes del usuario (fix):**
- Los mensajes del usuario ahora **preservan los saltos de línea**. Antes, un texto con varias líneas se colapsaba en una sola en el chat y en los mensajes en cola (clase `whitespace-pre-wrap`).

**Jerarquía tipográfica:**
- Los **títulos** del chat ("Tarea completada", "Has dicho", "… está usando la consola", "… ha dicho") comparten el mismo peso (12px/700).
- Los **estados de solicitud** ("Procesando solicitud…", "Solicitud procesada exitosamente.", cancelada/falló) pasan a un nivel más discreto (12px/400) vía nuevos tokens `--rencode-chatrow-status-size/weight`.

**Color personalizable del hilo conductor (nuevo):**
- El color de la **línea vertical de indentación** que une los bloques del chat se puede elegir desde el **onboarding** y desde **Settings → Personalización**.
- **Paleta curada de 5 colores** (Azul, Menta, Cian, Coral, Ámbar) — no es un color libre: cada uno tiene dos variantes (light + dark) para integrarse bien a **40% de opacidad** en cualquier tema de VS Code.
- Default: **Azul** (marca RENDEV). La elección se resuelve reactivamente vía un atributo `data-border-color` en la raíz y la media query `prefers-color-scheme`, así que cambia de forma automática al alternar tema claro/oscuro.

---

## [0.0.31] — 18/08/2026

### ✨ Nueva feature: Personalización del nombre y emoji del agente (Agent Naming)

El usuario ahora puede darle **nombre** y **emoji representativo** a su asistente, tanto durante el onboarding como desde **Settings → Personalización**. El nombre se aplica a toda la capa de presentación: mensajes del chat **y** system prompt.

**Onboarding** (tras la Bienvenida, antes de la Selección de Proveedor):
- **Nuevo paso:** "¡Dale personalidad a tu asistente!" con input de nombre, paleta de emojis + entrada libre validada, opción de *Omitir* (usa `Ren` 🦎) y **vista previa en vivo**.
- **Inyección centralizada:** el nombre se resuelve vía `i18next` `defaultVariables` en un solo punto, sin modificar cada mensaje. Los ~60 strings de chat (es + en) usan `{{agentName}}`.
- **Comportamiento por defecto sin cambios:** si el usuario no configura nada, se muestra `Ren` (emoji `🦎`). La identidad interna del agente sigue siendo `Ren` (solo la capa de presentación usa el alias).

**Settings → Personalización** (nueva pestaña, tras "Modos"):
- Editar nombre (máx 24) y elegir emoji (paleta + entrada libre).
- Botón **"Restaurar valores predeterminados"** (→ `Ren` 🦎). El guardado pasa por el `handleSubmit` central de la vista, coherente con el resto de ajustes.

**System prompt (identidad del agente):**
- El **modo unificado** se renombró `ren` → `code` / `Ren` → `Code` (neutro en identidad; la capacidad la definen los tool groups, no el nombre).
- La `roleDefinition` ahora es un template (`You are {{agentName}}; an expert software engineer.`) que se resuelve con el nombre configurado en **todos** los call-sites del prompt: petición principal, reintentos (fallback) y **previsualización/copia** desde Modos.
- Los mensajes del chat y el system prompt usan el mismo `agentName`, por lo que la personalización es **transversal**.

**Alcance:** el nombre (texto) se inyecta en chat y system prompt; el emoji se captura y se muestra en el onboarding/settings (v1: la inyección del emoji en mensajes de estado queda para una iteración posterior).

---

## [0.0.30] — 18/08/2026

### Centralización de tokens de diseño (ChatRow + Settings)

Unificación del sistema de diseño del webview en tokens CSS centralizados (`index.css`), eliminando los valores hardcodeados repetidos en cada componente. Cambiar una propiedad globalmente (color, tamaño, peso, grosor, espaciado) ahora se hace en un solo lugar.

- **ChatRow:** tokens `--rencode-chatrow-*` (color de íconos, color/tamaño/peso de títulos, tamaño de ícono, gap del header, grosor/color de la línea de indentación) + clases utilitarias `.rencode-border-l` y `.rencode-chatrow-icon`. Se eliminaron ~25 `fontWeight: "bold"` y ~20 `size-4 shrink-0` redundantes: los headers ahora heredan de un único `headerStyle`.
- **Settings:** tokens `--rencode-settings-*` + clases `.rencode-settings-section-title` (sección 18px/500) y `.rencode-settings-subtitle` (sub-setting 14px/700), unificando los dos niveles jerárquicos de títulos y el espaciado entre ícono y texto.
- **Componentes alineados:** ChatRow, ErrorRow, WarningRow, ReasoningBlock, TodoChangeDisplay, y secciones de Settings (Rules, Skills, Slash Commands, Auto-approve, Terminal, Context Management, Custom Tools).

---

## [0.0.29] — 17/08/2026

### Mejoras visuales

- Se realizan mejoras visuales transversales al CharRow y SettingsView.


## [0.0.28] — 16/08/2026

### ✨ Nueva feature: Autocompletado (ghost text)

**Primer segundo consumidor de LLM** del proyecto, **desacoplado de `Task`/`ClineProvider`** (0 archivos tocados en el core): vive en `src/core/autocomplete/` + 1 registro en `activate()`. El monorepo queda probado estructuralmente.

**Qué hace:** sugerencias de código en el editor (ghost text) con un modelo pequeño local. Se aceptan con `Tab` y se descartan con `Escape` (nativos de la API de VS Code).

- **Pestaña "Autocompletado"** en Configuración (tras Proveedores, ícono `WandSparkles`): toggle *Habilitar* (off por defecto) · Proveedor (fijo "OpenAI Compatible") · **URL base** · **Clave API** · **Modelo** (selector "inteligente" que lista los modelos de `{baseUrl}/models`, con entrada manual de fallback) · Contexto (toggle "últimos mensajes del usuario", solo tarea activa).
- **Persistencia completa** vía "Guardar" (sobrevive a recargas) + **status bar** (`$(lightbulb) Autocompletado: activo/desactivado`).
- **Motor:** fetch nativo (cero deps), `AbortController` + **sequence guard** anti-flicker + debounce 100ms. Local-first (default Ollama `localhost:11434/v1`).

**Ingeniería del mecanismo (C7.02):** prompt de continuación (sin `suffix`, sin opt-out) + sanitizer que **descarta eco, fences, refusals ("Lo siento…") y reflejo de prompt** + muestreo determinista (`top_k 5`, `temp 0.2`, `max_tokens 64`) + completar en línea vacía. Validado en vivo en el endpoint local.

> **Nota de modelo:** para calidad real conviene un **7B+ o un FIM dedicado** (p. ej. `starcoder2`); un instruct de 1.5B no es un modelo FIM. El mecanismo ya está listo para aprovechar un modelo bueno (cambiar el modelo en la pestaña).

---

## [0.0.25] — 15/08/2026

### ✨ Nueva native tool: `fetch_url`

Segunda native tool propia del proyecto. Obtiene el contenido de una URL y lo devuelve al modelo en **markdown limpio** (JS-rendered, sin HTML muerto) vía Jina Reader (`r.jina.ai`). Cero dependencias nuevas (`https` nativo, patrón `SearchWebTool.ts`).

**Disponibilidad condicional (mecanismo nuevo y reutilizable):**
- Nuevo flag `webSearchEnabled` por perfil (default `true`, con migración). Si está desactivado, **`search_web` y `fetch_url` quedan ocultas** al modelo (system prompt + tool list).
- UI: checkbox "Búsqueda y fetch web" en ApiOptions → Advanced.

**Auto-aprobación:** el toggle existente `alwaysAllowSearchWeb` ahora cubre **ambas** tools (búsqueda y fetch) — cero migración del key.

**Comportamiento (refinado en microiteraciones 2-5 tras pruebas runtime):**
- **Solo HTTPS** — las URLs `http://` se rechazan en validación.
- **Gatille explícito:** el fetch solo se ejecuta cuando el usuario pide profundizar en un resultado o provee una URL; de lo contrario se responde desde los snippets de `search_web` (anti-overfetching vía ingeniería de prompt).
- **Detección de URLs muertas:** Jina devuelve HTTP 200 incluso cuando la URL destino es 404/403; ahora se detecta (`Warning: Target URL returned error`) y se devuelve un error accionable para que el modelo pruebe otra URL.
- **Fail-fast 10s** (timeout de socket + header `X-Timeout`), con límite de 3 fetches por tema vía prompt.
- `maxChars` default 5000, hard cap 20000; el mensaje de truncado es coherente en el máximo (no sugiere re-fetch imposible).
- Feedback visual en chat (bloque con ícono `Link` + AnimatedEllipsis) y strings ES/EN.

### System prompt: `Current Date`

Se añade la fecha actual a la sección `SYSTEM INFORMATION` (formato `15 Aug. 2026` — mes en texto para evitar la ambigüedad DD/MM vs MM/DD). El modelo ya no adivina "mañana" en preguntas con fecha relativa (clima, deadlines). La fecha se congela al iniciar cada tarea (se reconstruye al condensar contexto), sin impacto en prompt caching.

---

## [0.0.24] — 14/08/2026

### Ingeniería de SystemPrompt — Cierre de native tools (ciclo 5.1)

Se cierran las 3 tools restantes del plan de ingeniería de prompts. **Las 12 native tools de la sesión quedan auditadas y optimizadas.**

| Tool | Antes (palabras) | Después (palabras) | Ahorro | Hallazgo clave corregido |
|------|:---:|:---:|:---:|---|
| `skill` | 51 | 29 | **−43%** | 🔴 Ejemplos citaban skills inexistentes (`create-mcp-server`, `create-mode`) |
| `read_command_output` | ~150 | ~90 | **−40%** | 🔴 Claim falso del trigger (`[OUTPUT TRUNCATED - …]` nunca se emite; se corrige al formato real) + guía anti-ruido (search preferido, limit concreto) |
| `update_todo_list` | ~250 | ~142 | **−43%** | 🟡 Redundancia intro/Core Principles/When to Use; param duplicaba el schema |

**Ahorro acumulado de la reingeniería de prompts (ciclos 1 → 5):**

| Superficie | Antes | Después | Ahorro |
|------------|:---:|:---:|:---:|
| `read_file` description | ~330 | ~135 | −59% |
| `write_to_file` description | 218 | ~95 | −56% |
| `execute_command` description | 64 | 29 | −55% |
| `update_todo_list` description | ~250 | ~142 | −43% |
| `skill` description | 51 | 29 | −43% |
| `read_command_output` description | ~150 | ~90 | −40% |
| `search_web` description | ~130 | ~85 | −35% |
| `list_files` description | ~60 | ~40 | −33% |
| `attempt_completion` description | ~170 | ~115 | −32% |
| `apply_diff` description | 62 | 41 | −34% |
| `search_files` description | ~90 | ~70 | −22% |
| `noToolsUsed()` (respuestas de error) | ~90 tokens | ~35 | −61% |
| `missingToolParameterError` | +55 tokens de reminder | 0 | −100% |
| **Total (descripciones de tools)** | **~1,575 palabras** | **~870 palabras** | **≈ −45% (~700 palabras ≈ 900+ tokens por sesión)** |

> Los prompts de tools se inyectan en **cada sesión** del agente: el ahorro se paga en cada conversación, no una sola vez. Además se corrigieron 8 bugs reales verificados en código (claims falsos, ejemplos inválidos contra el schema, formatos inexistentes).

---

## [0.0.23] — 14/08/2026

### Ingeniería de SystemPrompt — Ciclo 2 (continuación)

- **`search_web` — resiliencia de engines**: la estrategia de búsqueda pasó de serial ("prefer google cse; duckduckgo as fallback") a paralela (`"google cse,duckduckgo"` en una sola llamada). Diagnóstico en vivo: los engines del SearXNG son intermitentes (`google cse` cayó horas después de la auditoría); SearXNG hace failover transparente al recibir múltiples engines.
- **`search_files` — control de volumen de resultados**: se añadió instrucción de acotamiento (regex específico + directorio estrecho + file_pattern) y se eliminó el ejemplo con regex catch-all (`.*`). En el motor de búsqueda (`ripgrep/index.ts`), `MAX_RESULTS` bajó de 300 a 50 y se corrigió el límite para que cuente **matches** (antes cortaba por **archivos**, lo que permitía volcar cientos de matches concentrados en pocos archivos). El mensaje de truncamiento, el tope y el corte ahora son consistentes.
- **`write_to_file`**: descripción 218 → ~95 palabras (−56%). Se eliminó la duplicación "primarily for new files" ×2 y el filler de "best practices"; la regla de contenido completo vive una sola vez (parámetro `content`).
- **`list_files`**: corregido el wording "or not provided" (el parámetro `recursive` es obligatorio y nunca se omite — contradictorio con el schema).
- **`apply_diff`**: recorte de redundancias (regla de exact match y recomendación de `:start_line:` se repetían entre la descripción y los bullets CRITICAL). Lógica y formato de la tool intactos.

---

## [0.0.22] — 14/08/2026

### Ingeniería de SystemPrompt — Native tools y respuestas de error

Auditoría e ingeniería de las definiciones de prompt de las herramientas nativas, eliminando inconsistencias, contradicciones y verboseo. **Reducción neta de tokens en todas las definiciones modificadas.**

- **`execute_command`**: descripción 64 → 29 palabras. Se elimina el claim inexacto "each runs in a new terminal" (el terminal se reutiliza por tarea en el provider VSCode) y se reemplaza por la conducta accionable (chaining + cwd). Ejemplos 4 → 2 de alto impacto.
- **`attempt_completion`**: descripción ~170 → ~115 palabras. Se documenta el caso conversacional (respuesta directa sin tools) como ciudadano de primera, y se elimina la hipérbole "code corruption and system failure".
- **`search_web`**: descripción ~130 → ~85 palabras. Se corrigen los engines recomendados tras verificación en vivo del SearXNG (`google` no existe; `brave`/`startpage` rotos en runtime). Se añade bullet anti-repetición: entregar la respuesta vía `attempt_completion`, no en texto plano.
- **`ask_followup_question`**: se documenta el uso como punto de control (confirmar dirección antes de pasos costosos), no solo para información faltante. 4 ejemplos del espectro completo. Se elimina el parámetro legacy `mode` del schema.
- **`read_file`**: descripción ~330 → ~135 palabras. La guía de modos (slice/indentation) se consolida en el parámetro `mode` (antes estaba en 4 lugares). Se elimina la lista de formatos de imagen (el código soporta 11, el prompt listaba 9).
- **Respuestas de error** (`responses.ts`): `noToolsUsed()` ahora le indica al modelo envolver su respuesta anterior en `attempt_completion` sin repetirla (corrige el bug de repetición de tokens). Se elimina el reminder redundante de ~55 tokens que se inyectaba en cada error.
- **Guidelines**: bullet de `attempt_completion` fusionado (2 → 1) incluyendo el caso conversacional.

---

## [0.0.21] — 14/08/2026

### Mejoras en búsqueda web
- Ahora se entrega feedback instantáneo de lo que visualiza el modelo. Esto da mayor control al usuario respecto a las fuentes sobre las cuales trabajará.

---

## [0.0.20] — 12/08/2026

### ✨ Nuevo - Búsqueda web reimplementada  
- Se reimplementa la herramienta nativa de búsqueda web, con un enfoque más conservador, limitando la cantidad de resultados por búsqueda, evitando overhead en las salidas. Actualmente se emplea la API del [Metabuscador RENDEV SearXNG](https://searxng.rendev.cl/)

---

## [0.0.19] — 11/08/2026

### Optimización
- **Tokens ahorrados en environment_details**: Evitar emitir etiquetas `<environment_details>` vacías cuando no hay información de entorno disponible (~4-6 tokens ahorrados por turno).

---

## [0.0.18] — 10/08/2026

### Actualización menor en interfaz  
- Se actualiza iconografía y sonidos de la extensión.  

---


## [0.0.17] — 10/08/2026 - Stable

### System Prompt

- **Reordenamiento de secciones**: CORE RULES movida a primera posición (comportamiento antes de identidad). Role Definition relegada a posición secundaria. CAPABILITIES y TOOL USE GUIDELINES agrupadas. Sección TOOL USE vacía eliminada.
- **TOOL USE GUIDELINES condensada**: 8 bullets → 5 bullets, ~120 tokens ahorrados, sin pérdida de reglas operativas.

### Interfaz

- Botón de envío: `SendHorizontal` reemplazado por `CircleChevronRight` para coherencia visual con íconos circulares del input.

---

## [0.0.16] — 09/08/2026

### Interfaz

- **Simplificación botones TaskActions**: Eliminación de botón Copy (redundante) del chat. Orden final: `[Editar título] [Exportar] [Eliminar] | [Favorito]`. Pipe separator restaurado entre acciones destructivas y de preferencia.
- **Simplificación TaskItemFooter**: Eliminación de CopyButton y ExportButton del footer del historial, manteniendo solo Delete y Favorite para reducir ruido visual.
- **Confirmación eliminación en HistoryPreview**: El preview del historial en la sidebar ahora usa `DeleteTaskDialog` para confirmar eliminación, homogeneizando el comportamiento con el historial completo y previniendo eliminaciones accidentales.
- Idiomas: Se remueven idiomas no mantenidos.

---

## [0.0.15] — 08/08/2026

### Rollback

- **Rollback a 0.0.12**: Eliminación de todo lo relativo a búsqueda web (`search_web`). La implementación presentó problemas significativos y se ha decidido revertir al estado estable 0.0.12, manteniendo todo lo anterior (títulos de conversación, conversaciones destacadas, optimizaciones de system prompt, etc.).

---

## [0.0.14] — 07/08/2026

### Arquitectura

- **Primera Native Tool Propia — `search_web`**: Implementación completa de búsqueda web como herramienta nativa. Retrospectiva documentada de arquitectura 7+2 capas obligatoria para futuras native tools, incluyendo checklist, errores comunes y plantilla reutilizable.

### Interfaz

- **Feedback Visual para Native Tools**: Bloques visuales en chat indicando progreso de herramientas nativas (ícono Globe + animación ellipsis).
- **Auto-aprobación para Native Tools**: Toggle dedicado `alwaysAllowWebSearch` en panel de auto-aprobación.
- **System prompt mejorado**: Regla general de flujo de herramientas para evitar respuestas sin tool tras recibir resultados.

---

## [0.0.13] — 07/08/2026

### Diseño

- **Búsqueda Web — Documento Preliminar**: Definición de arquitectura para integración de `search_web` con motor SearXNG configurable. Schema de configuración, especificación de API, consideraciones de seguridad y plan de implementación en fases.

---

## [0.0.12] — 06/08/2026

### ✨ Nuevo

- **Títulos de Conversación ✏️**: Personaliza el nombre de cada conversación con un título descriptivo. Dile adiós a los mensajes genéricos en el historial: ahora cada tarea tiene un nombre claro y significativo que te permite encontrarla al instante.

---

## [0.0.11] — 06/08/2026

### ✨ Nuevo

- **Conversaciones Destacadas ⭐**: Marca tus conversaciones más importantes con un corazón ❤️ para encontrarlas al instante. El filtro "Destacados" en el historial te permite navegar solo entre las tareas que realmente importan, sin perder tiempo buscando entre docenas de conversaciones.

---

## [0.0.10] — 06/08/2026

### SystemPrompt

- **Reingeniería del System Prompt**: Reestructuración de componentes rules, tool use guidelines, system information e instrucciones personalizadas.

---

## [0.0.9] — 05/08/2026

### Idioma

- **Español como idioma predeterminado**: Instalaciones nuevas inician en español por defecto, alineado con la filosofía "Español Primero" de RENCODE. Fallback a inglés para locales no reconocidos.

---

## [0.0.8] — 20/07/2026

### Rendimiento

- **environment_details optimizado**: Secciones "Open Tabs" y "Workspace Files" condicionadas para no aparecer cuando `maxOpenTabsContext` y `maxWorkspaceFiles` están en 0, eliminando encabezados vacíos redundantes en cada turno.

---

## [0.0.7] — 15/07/2026

### Interfaz

- **Rollback completo de animaciones en chat**: Eliminado `ren-animate-chat-row-enter` de ChatView y FollowUpSuggest. `transform: translateY(8px)` interfería con los cálculos de altura de Virtuoso, causando scroll excesivo al ejecutar comandos. Limpieza de keyframes y clases no utilizadas en `index.css`.

---

## [0.0.6] — 15/07/2026

### Rendimiento

- **Comandos secuenciales**: System prompt ajustado para ejecutar `execute_command` uno a uno, evitando acumulación en lote en el chat view.
- **Eliminar Current Mode de environment_details**: Bloque redundante removido (~15-20 tokens ahorrados por turno de conversación).
- **Optimizar roleDefinition**: Reducido de ~75 a ~8 tokens eliminando capacidades ya definidas en otras secciones del system prompt.

---

## [0.0.5] — 14/07/2026

### Interfaz

- **Rollback parcial de animaciones**: Eliminadas animaciones problemáticas `ren-fade-in`, `ren-slide-in-right` y `ren-slide-in-down` del chat, barra de progreso y acciones de tarea. Mantendidas animaciones funcionales (entrada filas de chat, botones, badges, diálogos). Variables CSS conservadas para futuras iteraciones.

---

## [0.0.4] — 14/07/2026

### Interfaz

- **Animaciones sutiles en chat**: Variables CSS centralizadas, keyframes y clases utilitarias para transiciones fluidas en filas de chat, sugerencias Follow-Up, botones de acción y barra de progreso.
- **Toolbar reordenada**: Nuevo orden New Task → Settings → Task History → Marketplace.
- **Open in Editor oculto**: Eliminado ícono de popout de la toolbar del webview.

### Limpieza

- **Elementos UI removidos**: Telemetría, Contacto y Comunidad, Historial RenCode, Toggle Ctrl+Enter y Terminal Avanzada. (Funciones óptimas activadas por defecto)
- **Telemetría desactivada**: Valor predeterminado cambiado a `"disabled"`.

### Historial

- **Filtro "Todos" predeterminado**: Task History muestra todas las tareas por defecto en lugar de solo las del workspace actual.

### Dependencias

- **Lucide React 1.24.0**: Actualizado de 0.518.0 a 1.24.0.

---

## [0.0.3] — 12/07/2026

### Nuevo

- **Flash de líneas leídas**: Resaltado temporal en las líneas que el agente lee.
- **Barra de contexto inteligente**: Color dinámico según uso de la ventana de contexto.
- **Vista inicial RENCODE**: Logo propio (gecko) con animación sutil.

### Interfaz

- **Settings**: Iconografía Lucide en 11 secciones con variables CSS centralizadas.
- **Inputs y selects**: Bordes uniformes con `--rencode-radius-input` (2px).
- **Badges**: Iconos Lucide para indexing y autenticación.

### Limpieza

- **Elementos ocultos**: Badge de autenticación, botones de baja frecuencia y fila "Tamaño" en TaskHeader.

---

## [0.0.2] — 11/07/2026

### Nuevo

- **Iconografía Lucide**: Migración completa del chat con colores semánticos por rol.

### Interfaz

- **Barra de herramientas**: 5 iconos visibles, sin menú overflow.
- **Botones**: Paleta propia con bordes `rounded-sm`. Botón stop como `CirclePause`.
- **Animación ellipsis**: Pulso CSS en estados de carga.
- **Números**: Separador de miles.

### Rendimiento

- **System prompt**: ~760 tokens ahorrados con condensación y limpieza.

---

## [0.0.1] — 10/07/2026

### Nuevo

- Extensión VS Code con IA integrada — un equipo de desarrollo en una sola extensión.
- Modo Ren Unificado: codificación, arquitectura, depuración y orquestación en un solo modo.
- +35 providers de IA con failover automático.
- Indexado vectorial del codebase con Tree-sitter (28 lenguajes).
- MCP, Marketplace de Skills y checkpoints por tarea.
- Interfaz en 18 idiomas.

### Herramientas

- Lectura, escritura y edición de archivos · Búsqueda regex · Ejecución de comandos · Subtareas · Generación de imágenes.

### Infraestructura

- Monorepo (pnpm + Turborepo) · TypeScript + React + Vite · Vitest · ESLint + Prettier · Husky.