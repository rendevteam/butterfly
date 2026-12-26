# Butterfly

**Tu IA agéntica, más fácil.**

Butterfly es un agente de programación para VS Code. Le pides una tarea en el chat y la lleva a cabo en tu proyecto: lee archivos, escribe código, ejecuta comandos y te muestra cada paso.

Es gratuito, de código abierto y trabaja con el modelo de IA que elijas, en la nube o en tu propio equipo.

![Tres pantallas de Butterfly en VS Code: la bienvenida, la elección del nombre, el ícono y el color del agente, y una tarea terminada en el chat](https://butterfly.rendev.cl/wp-content/themes/butterfly/assets/img/readme-butterfly.png)

[Sitio web](https://butterfly.rendev.cl) · [Herramientas](https://butterfly.rendev.cl/herramientas/) · [Código en GitHub](https://github.com/rendevteam/butterfly) · [Reportar un problema](https://github.com/rendevteam/butterfly/issues)

## Por qué usar Butterfly

- **Un solo agente.** Planifica, programa, depura y responde preguntas en la misma conversación, sin que tengas que cambiar de modo.
- **Con tu estilo.** Elige su nombre, su ícono y el color del hilo que une sus mensajes en el chat.
- **Fácil de empezar.** El Modo Lite deja a la vista solo los ajustes esenciales. Puedes mostrar los demás cuando los necesites.
- **Más espacio para tu código.** El prompt de sistema, las instrucciones fijas que el modelo lee antes de tu primer mensaje, es un 80 % más corto en su texto base que el del proyecto original (medición del 13/12/2026). Un desglose te muestra en qué se gasta la ventana de contexto.
- **Tareas fáciles de encontrar.** Destaca las conversaciones importantes, cámbiales el título y retómalas cuando quieras.
- **Sin telemetría.** La extensión no recoge estadísticas de uso.

## Primeros pasos

1. Instala **Butterfly** desde el [Marketplace de VS Code](https://marketplace.visualstudio.com/items?itemName=rendevteam.rencode).
2. Abre Butterfly en la barra lateral y dale un nombre, un ícono y un color a tu agente.
3. Elige tu proveedor, escribe la clave o la dirección del servidor y selecciona el modelo.
4. Pide tu primera tarea. Con `@` mencionas archivos y con `/` abres los comandos.

Algunas ideas para probar:

- «Explícame cómo está organizado este proyecto.»
- «Escribe pruebas para el validador de fechas.»
- «Compila el proyecto y corrige los errores que aparezcan.»

## Modelos compatibles

Butterfly no incluye un modelo: conectas el que prefieras. Si es un servicio de pago, el consumo lo cobra tu proveedor.

- **En tu equipo:** Ollama, LM Studio y cualquier servidor compatible con la API de OpenAI, como llama.cpp.
- **En la nube:** Anthropic, OpenAI, Google Gemini, DeepSeek, Mistral, xAI, Amazon Bedrock y Google Vertex AI, entre otros.
- **Varios modelos con una sola cuenta:** OpenRouter, LiteLLM, Requesty, Vercel AI Gateway y otros.

Puedes guardar varios perfiles y cambiar de modelo desde el chat.

## Qué puede hacer el agente

Además de leer, editar y ejecutar, Butterfly suma sus propias [herramientas](https://butterfly.rendev.cl/herramientas/). La consulta a la web viene activa; las otras tres se activan en Configuración.

- **Consultar la web.** Busca información y lee páginas completas sin salir del chat.
- **Delegar trabajo.** Pide ayuda a un segundo modelo, que avanza en paralelo. Ves su progreso en vivo y puedes detenerlo.
- **Recordar.** Anota lo importante de la sesión en un archivo, para que otra sesión retome la tarea.
- **Mejorar.** Propone nuevas reglas para sus propias instrucciones, que solo se aplican si las apruebas.

## Más funciones

### Mientras trabajas

- **Desde el editor.** Selecciona un fragmento y, con el clic derecho, pide que lo explique, lo mejore o lo sume al chat.
- **Desde la terminal.** Pide que explique o corrija un comando que falló.
- **Lista de pasos.** En las tareas largas, el agente anota lo que falta y ves cómo avanza.
- **Mensajes en cola.** Escribe la siguiente instrucción sin esperar: se envía cuando termina la tarea en curso.
- **Archivos modificados.** Un panel reúne los cambios de la conversación, con sus diferencias.
- **Conversaciones largas.** Cuando el contexto se llena, puedes condensarlo en un resumen y seguir en el mismo chat.
- **Imágenes.** Adjunta capturas o diseños, si tu modelo los admite.

### En tu proyecto

- **Reglas.** El agente sigue las instrucciones de `AGENTS.md` y de la carpeta `.butterfly/rules`. El comando `/init` analiza el proyecto y crea un `AGENTS.md` por ti.
- **Archivos reservados.** En `.butterflyignore` indicas qué archivos no debe leer.
- **Skills y comandos.** Guarda procedimientos y peticiones frecuentes para reutilizarlos.
- **Varias ramas a la vez.** Con los worktrees de Git, cada rama tiene su propia carpeta y su propia ventana de VS Code.

### Opcionales

Se activan cuando los necesitas. Con el Modo Lite, primero muestra su sección en Configuración → UI.

- **Puntos de control.** Guardan el estado de los archivos durante la tarea, para comparar cambios o volver atrás. Requieren Git.
- **Servidores MCP.** Conectan al agente con servicios como GitHub, Notion o Playwright. El Mercado incluye un catálogo para instalarlos.
- **Autocompletado.** Sugiere código mientras escribes, con un modelo local o en la nube.
- **Búsqueda semántica.** Encuentra código por lo que hace, aunque no recuerdes su nombre. Requiere una base de datos Qdrant.
- **Dictado por voz.** Requiere un servidor de transcripción compatible con Whisper.

## Tus permisos y tus datos

- **Permisos.** Butterfly lee archivos sin preguntar, también fuera del proyecto abierto. Para editar, ejecutar comandos o consultar la web, pide tu aprobación. Puedes cambiar cada permiso en Configuración → Auto-aprobación.
- **Tu código.** Los mensajes y los archivos que usa el agente se envían al proveedor de modelos que elegiste. Con un modelo local, no necesitan salir de tu equipo.
- **Consultas a la web.** Las búsquedas pasan por un servidor SearXNG, que por defecto es de rendev y puedes cambiar por el tuyo. Las páginas se leen mediante Jina Reader, un servicio externo. Ambas herramientas se pueden desactivar en los ajustes del proveedor.

## Requisitos

VS Code 1.100 o posterior. La interfaz está disponible en español e inglés.

## Compilar desde el código

Necesitas Node.js 20 y pnpm 10.

```bash
git clone https://github.com/rendevteam/butterfly.git
cd butterfly
pnpm install:vsix
```

## Licencia

Butterfly es un proyecto de [rendev](https://rendev.cl) con [licencia Apache 2.0](https://github.com/rendevteam/butterfly/blob/main/LICENSE). Se basa en [Roo Code](https://github.com/RooCodeInc/Roo-Code), que usa la misma licencia.
