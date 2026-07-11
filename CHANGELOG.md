# CHANGELOG

## [0.0.1] — 2026-07-10

### Nuevo

- **RENCODE**: Extensión de VS Code impulsada por IA con un equipo de desarrollo completo en una sola extensión.
- **Modo Ren Unificado**: Un solo modo que combina codificación, arquitectura, depuración, preguntas y orquestación sin cambiar de contexto.
- **+35 Providers de IA**: Soporte para Anthropic, OpenAI, Gemini, Ollama, LM Studio, Bedrock, Vertex, OpenRouter, LiteLLM, Mistral, XAI (Grok), SambaNova, Baseten, Friendli, DeepSeek, Moonshot, Qwen, MiniMax, ZAI, Fireworks y más.
- **Router multi-provider**: Failover automático entre providers de IA.
- **Indexado vectorial del codebase**: Búsqueda semántica con Tree-sitter en 28 lenguajes de programación.
- **MCP (Model Context Protocol)**: Integración con servidores MCP para extender las capacidades del agente.
- **Marketplace de Skills**: Instalación de skills y herramientas MCP de la comunidad.
- **Checkpoints por tarea**: Git shadow repo automático por tarea para revertir cambios con un clic.
- **Auto-aprobación personalizable**: Control granular de qué herramientas se ejecutan sin confirmación.
- **18 idiomas**: Interfaz traducida a español, inglés, francés, alemán, japonés, coreano, chino, ruso, portugués, italiano, polaco, holandés, turco, vietnamita, hindi, indonesio, catalán y checo.

### Rendimiento

- **System prompt optimizado**: Reducción de ~760 tokens por generación de prompt, liberando espacio en la ventana de contexto para contenido útil.
- **Secciones temáticas organizadas**: Estructura del prompt dividida en Navigation, Command Execution, Code Quality, Communication y Environment.
- **Eliminación de referencias obsoletas**: Limpieza completa de modos eliminados, nombres antiguos y duplicaciones.

### Interfaz de Usuario

- **Iconografía Lucide React**: Migración completa a iconos de la librería Lucide para una interfaz moderna y consistente.
- **Paleta de colores semántica**: Cian para acciones de Ren, ámbar para el usuario, púrpura para razonamiento, esmeralda para éxito, violeta para stop/rechazo.
- **Variables CSS centralizadas**: Colores, radios y estilos gestionados desde `index.css` para consistencia y facilidad de personalización.
- **Barra de herramientas completa**: 5 iconos siempre visibles sin menús ocultos ni overflow.
- **Animaciones sutiles**: Fade-in, hover scale y pulso CSS en estados de carga, sin excesos visuales.
- **Inputs y selects coherentes**: Bordes redondeados uniformes con variables CSS.
- **Logo RENCODE (gecko)**: Identidad visual propia y distintiva.
- **Bordes de inputs/selects configurables**: Variable `--rencode-radius-input` para personalización.
- **Formato de números grandes**: Separador de miles para mejor legibilidad.

### Herramientas del Agente

- **Lectura y escritura de archivos**: Soporte completo para leer, escribir y editar archivos del proyecto.
- **Edición precisa**: Múltiples estrategias de edición (search/replace, diffs, patches) para diferentes escenarios.
- **Búsqueda con regex**: Búsqueda avanzada en archivos con expresiones regulares.
- **Ejecución de comandos**: Ejecución en terminal con detección automática del shell (bash, zsh, PowerShell, cmd).
- **Subtareas y delegación**: Creación de subtareas y delegación de trabajo.
- **Generación de imágenes**: Integración con modelos de generación de imágenes.
- **Preguntas al usuario**: Sistema de follow-up con respuestas sugeridas.

### Control y Seguridad

- **Archivos protegidos**: Control de qué archivos el agente puede modificar.
- **.rooignore**: Ignora archivos y carpetas del alcance del agente.
- **Gestión de contexto**: Monitoreo de uso de tokens, truncamiento automático y condensación de conversación.

### Comportamiento del Agente

- **Reglas de comunicación estrictas**: El agente responde de forma accionable y directa, sin conversación innecesaria.
- **Respuesta a saludos**: Los saludos y mensajes conversacionales se responden inmediatamente con herramientas accionables.
- **Español neutro formal**: Al responder en español, se usa español neutro evitando jerga regional, modismos o coloquialismos.

### Infraestructura

- **Monorepo con pnpm workspaces + Turborepo**: Arquitectura modular con paquetes compartidos.
- **TypeScript + React + Vite**: Stack moderno para extension host y webview.
- **Vitest**: Suite de pruebas unitarias.
- **ESLint + Prettier**: Linting y formateo automático.
- **Husky**: Git hooks para validación en pre-commit y pre-push.
