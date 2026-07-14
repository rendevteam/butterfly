# CHANGELOG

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
