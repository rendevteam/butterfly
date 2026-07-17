# CHANGELOG

## [0.0.8] — 2026-08-10

### Rendimiento

- **environment_details optimizado**: Secciones "Open Tabs" y "Workspace Files" condicionadas para no aparecer cuando `maxOpenTabsContext` y `maxWorkspaceFiles` están en 0, eliminando encabezados vacíos redundantes en cada turno.

### Idioma

- **Español como idioma predeterminado**: Instalaciones nuevas inician en español por defecto, alineado con la filosofía "Español Primero" de RENCODE. Fallback a inglés para locales no reconocidos.

### Herramientas

- **disabledTools por defecto**: `switch_mode` y `new_task` deshabilitados por defecto. `switch_mode` es redundante con modo único "Ren"; `new_task` elimina subtareas innecesarias.

---

## [0.0.7] — 2026-07-15

### Interfaz

- **Rollback completo de animaciones en chat**: Eliminado `ren-animate-chat-row-enter` de ChatView y FollowUpSuggest. `transform: translateY(8px)` interfería con los cálculos de altura de Virtuoso, causando scroll excesivo al ejecutar comandos. Limpieza de keyframes y clases no utilizadas en `index.css`.

---

## [0.0.6] — 2026-07-15

### Rendimiento

- **Comandos secuenciales**: System prompt ajustado para ejecutar `execute_command` uno a uno, evitando acumulación en lote en el chat view.
- **Eliminar Current Mode de environment_details**: Bloque redundante removido (~15-20 tokens ahorrados por turno de conversación).
- **Optimizar roleDefinition**: Reducido de ~75 a ~8 tokens eliminando capacidades ya definidas en otras secciones del system prompt.

---

## [0.0.5] — 2026-07-14

### Interfaz

- **Rollback parcial de animaciones**: Eliminadas animaciones problemáticas `ren-fade-in`, `ren-slide-in-right` y `ren-slide-in-down` del chat, barra de progreso y acciones de tarea. Mantendidas animaciones funcionales (entrada filas de chat, botones, badges, diálogos). Variables CSS conservadas para futuras iteraciones.

---

## [0.0.4] — 2026-07-14

### Interfaz

- **Animaciones sutiles en chat**: Variables CSS centralizadas, keyframes y clases utilitarias para transiciones fluidas en filas de chat, sugerencias Follow-Up, botones de acción y barra de progreso.
- **Toolbar reordenada**: Nuevo orden New Task → Settings → Task History → Marketplace.
- **Open in Editor oculto**: Eliminado ícono de popout de la toolbar del webview.

### Limpieza

- **Elementos UI ocultos**: Telemetría, Contacto y Comunidad, Historial Roo Code, Toggle Ctrl+Enter y Terminal Avanzada. (Funciones óptimas activadas por defecto)
- **Telemetría desactivada**: Valor predeterminado cambiado a `"disabled"`.

### Historial

- **Filtro "Todos" predeterminado**: Task History muestra todas las tareas por defecto en lugar de solo las del workspace actual.

### Dependencias

- **Lucide React 1.24.0**: Actualizado de 0.518.0 a 1.24.0.

---

## [0.0.3] — 2026-07-12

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

## [0.0.2] — 2026-07-11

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

## [0.0.1] — 2026-07-10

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
