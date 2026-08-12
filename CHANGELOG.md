# CHANGELOG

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