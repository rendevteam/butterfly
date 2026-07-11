# Metodología de Desarrollo — RENCODE

## Filosofía Central

El proyecto RENCODE se desarrolla bajo una **modalidad de iteraciones**, donde cada iteración representa un avance pequeño, medible y validable en el proyecto refactorizado.

---

## Principios

### 1. Iteraciones Pequeñas y Frecuentes
Cada iteración debe ser lo suficientemente pequeña para ser:
- Implementada en un solo ciclo de trabajo
- Compilada y validada sin fricción
- Revertida si produce regresiones

### 2. Validación Inmediata
Al finalizar cada iteración:
- Se ejecuta el build completo (`pnpm vsix`)
- Se verifica que el VSIX se genera sin errores
- Se valida la funcionalidad en VS Code antes de avanzar

### 3. Documentación Progresiva
Cada iteración genera su propio archivo de documentación:
- Ubicación: `__documentation/iteration[N].md`
- Contenido: cambios realizados, archivos modificados, notas técnicas, resultado del build

### 4. Acumulación de Valor
Cada iteración se construye sobre la anterior. El proyecto evoluciona de forma incremental, sin saltos abruptos ni reescrituras masivas.

---

## Flujo de Trabajo por Iteración

```
┌─────────────────────────────────────────────────────────────┐
│  1. DEFINIR                                                  │
│     · Describir el alcance de la iteración                   │
│     · Identificar archivos y áreas afectadas                 │
│     · Estimar complejidad                                    │
└────────────────────────┬────────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────────┐
│  2. IMPLEMENTAR                                              │
│     · Aplicar cambios al código fuente                       │
│     · Usar Tools (apply_diff, write_to_file) para cambios    │
│       precisos en archivos críticos (JSON, configs)          │
│     · Usar comandos de consola (sed, find, xargs) para       │
│       reemplazos masivos en texto plano                      │
│     · Evitar corrupción de sintaxis en archivos estructurados │
└────────────────────────┬────────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────────┐
│  3. COMPILAR                                                 │
│     · Ejecutar: pnpm vsix                                    │
│     · Verificar que el build completa exitosamente           │
│     · Si falla, diagnosticar y corregir antes de continuar   │
└────────────────────────┬────────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────────┐
│  4. VALIDAR                                                  │
│     · Instalar VSIX en VS Code                               │
│     · Probar funcionalidad afectada                           │
│     · Confirmar que no hay regresiones                       │
└────────────────────────┬────────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────────┐
│  5. DOCUMENTAR                                               │
│     · Crear/actualizar __documentation/iteration[N].md       │
│     · Registrar cambios, archivos y notas técnicas            │
│     · Incluir resultado del build                             │
└────────────────────────┬────────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────────┐
│  6. AVANZAR A SIGUIENTE ITERACIÓN                            │
│     · Definir iteration[N+1].md                              │
│     · Repetir ciclo                                          │
└─────────────────────────────────────────────────────────────┘
```

---

## Estructura de Documentación

```
__documentation/
├── METODOLOGIA.md              ← Este archivo
├── iteration1.md               ← Iteración 1: Rebranding
├── iteration2.md               ← Iteración 2: [Próximo tema]
├── iteration3.md               ← Iteración 3: [Próximo tema]
└── ...
```

### Formato de `iteration[N].md`

```markdown
# Iteración N: [Título]

## Fecha
YYYY-MM-DD

## Estado
✅ COMPLETADA / 🔄 EN PROGRESO / ⏸️ BLOQUEADA

## Resumen
Descripción breve del alcance.

## Cambios Realizados
### 1. [Área]
- Cambio específico
- Archivo modificado

### 2. [Área]
- ...

## Archivos Renombrados
| Original | Nuevo |
|----------|-------|

## Archivos Modificados
Lista de archivos.

## Resultado del Build
```
DONE  Packaged: ../bin/rencode-X.Y.Z.vsix (N files, X MB)
Tasks:    N successful, N total
Time:     X.XXXs
```

## Validación Requerida
1. ...
2. ...

## Notas Técnicas
- ...
```

---

## Reglas de Implementación

### Apéndices vs. Nuevas Iteraciones

Cuando una iteración completada requiere mejoras adicionales **dentro del mismo ámbito**, se evita crear una nueva iteración numérica y se usa un **apéndice** dentro del archivo original.

**Criterio:**
- **Mismo ámbito** (apéndice): Cambios en los mismos archivos, misma funcionalidad, mismo objetivo visual/técnico.
- **Nuevo ámbito** (nueva iteración): Archivos distintos, funcionalidad nueva, objetivo diferente.

**Ejemplo:**
- Iteración 10: Variables CSS para botones, bordes redondeados, botón stop → **Mismo ámbito**
- Apéndice Iteración 10: Ocultar botones del textarea → **Apéndice** (mismo componente, mismo ámbito visual)
- Iteración 11: Variables CSS en SettingsView → **Nuevo ámbito** (otro componente, otra vista)

**Formato del apéndice:**
```markdown
---

## Apéndice: [Título breve del cambio]

### Fecha
YYYY-MM-DD

### Resumen
Descripción breve.

### Cambios Realizados
...

### Validación
- ✅ ...
```

### Directiva de Comentarios en Código
Todo cambio realizado en el código fuente debe incluir un comentario explicativo que indique:
- **Qué** se modificó o eliminó
- **Por qué** se realizó el cambio (referencia a la iteración)
- **Cuándo** se realizó (iteración y fecha si es relevante) #Obtener fecha y hora vía consola si es necesario.

Esto facilita la comprensión futura de los cambios y permite rastrear la evolución del código sin depender exclusivamente de git history.

**Ejemplo:**
```typescript
// Mode badges removed in Iteration 4 — single "Ren" mode makes them obsolete
```

### Uso de Tools vs. Comandos de Consola

| Tipo de Cambio | Herramienta | Razón |
|----------------|-------------|-------|
| Modificaciones precisas en JSON | `apply_diff` | Evita corrupción de sintaxis |
| Creación de archivos nuevos | `write_to_file` | Control total del contenido |
| Reemplazos quirúrgicos en TSX/TS | `apply_diff` | Precisión sin corrupción |
| Renombrado de archivos | `mv` | Simple y directo |
| Restauración de archivos | `git checkout` | Recuperación segura |

### Precauciones Críticas

1. **Nunca uses sed agresivo en archivos JSON**: Los patrones genéricos pueden corromper la sintaxis. Usa `apply_diff` o Python para JSON.

2. **Nunca uses sed**: Históricamente ha causado corrupción. Usa `apply_diff` para cualquier reemplazo en código fuente, incluso cuando son múltiples cambios.

3. **Verifica después de cada cambio masivo**: Ejecuta `pnpm vsix` para detectar errores temprano. # Esto lo realizará el usuario. Agente quedará en espera de resultado. Usuario informará si hay errores, y si la iteración fue aplicada correctamente.

4. **Restaura antes de reintentar**: Si un cambio corrompe archivos, usa `git checkout` para restaurar y vuelve a intentar con un enfoque más preciso.

5. **No renombres archivos .tsx/.ts sin verificar imports**: Un rename de archivo requiere actualizar todos los imports que lo referencian.

6. **Mantén los cambios atómicos**: Cada iteración debe poder compilarse independientemente.

7. **Verifica existencia de íconos antes de importarlos**: No todos los íconos de Lucide están disponibles en todas las versiones. Verificar versión instalada (`grep '"lucide-react"' webview-ui/package.json`) antes de asumir disponibilidad.

8. **Usa variables CSS para colores centralizados**: Nunca hardcodear colores en componentes. Definir en `index.css` bajo `:root` con prefijo `--rencode-color-` para mantener consistencia y facilitar cambios futuros.

### Formato de Nombres de Archivos de Iteración

Cada archivo de iteración sigue este formato:

```
iteration{#}-{descripcion-breve-de-lo-realizado}.md
```

**Reglas:**
- **Número de iteración** al inicio (`iteration1`, `iteration2`, etc.)
- **Guion** separando número de descripción
- **Descripción breve** en minúsculas, separada por guiones, en español
- **Sin subiteraciones en el nombre** (las subiteraciones se documentan dentro del archivo principal)

**Ejemplos:**
```
iteration1-rebranding-rencode.md
iteration3-modo-unificado-ren.md
iteration9-iconografia-lucide.md
```

Esto facilita la búsqueda futura cuando tengamos muchas iteraciones.

### Formato del Commit Message

Después de cada cambio significativo, el mensaje de commit debe seguir este formato:

```
{Objetivo principal de la iteración}
```

- **Sin número de iteración** (no incluir "iteración 6:", "iteration 5:", etc.)
- **Solo el objetivo principal** de forma concisa y descriptiva
- **En español** (idioma del proyecto)

**Ejemplos:**
```
✅ mostrar todos los íconos en la barra de herramientas (eliminar menú overflow)
✅ redefinir parámetros predeterminados de instalación
✅ optimizar system prompt eliminando referencias obsoletas
```

**Comando para commit saltando validación:**
```bash
git add <archivos> && git commit --no-verify -m "objetivo principal de la iteración" && git push --no-verify
```

---

## Roles

| Rol | Responsabilidad |
|-----|-----------------|
| **Desarrollador (Usuario)** | Define el alcance de cada iteración, compila, valida en VS Code, da feedback |
| **Asistente (Ren)** | Implementa los cambios, documenta, resuelve errores de build |

---

## Comunicación

- El desarrollador define el alcance de cada iteración
- El asistente implementa y reporta el resultado
- El desarrollador compila y valida
- Si hay errores, se corrigen antes de avanzar
- Si todo está en orden, se avanza a la siguiente iteración

---

## Historial de Iteraciones

| # | Archivo | Estado | Fecha |
|---|---------|--------|-------|
| 1 | `iteration1-rebranding-rencode.md` | ✅ Completada | 2026-07-09 |
| 2 | `iteration2-badges-modo-followup.md` | ✅ Completada | 2026-07-09 |
| 3 | `iteration3-modo-unificado-ren.md` | ✅ Completada | 2026-07-09 |
| 4 | `iteration4-parametros-instalacion.md` | ✅ Completada | 2026-07-09 |
| 5 | `iteration5-auditoria-system-prompt.md` | ✅ Completada | 2026-07-09 |
| 6 | `iteration6-barra-herramientas.md` | ✅ Completada | 2026-07-09 |
| 7 | `iteration7-mejoras-visuales.md` | 🔄 En progreso | 2026-07-09 |
| 8 | `iteration8-animacion-ellipsis.md` | ✅ Completada | 2026-07-09 |
| 9 | `iteration9-iconografia-lucide.md` | ✅ Completada | 2026-07-09 |

---

## Aprendizajes de Esta Sesión

### Iteración 9 — Lecciones Aprendidas

1. **Migración quirúrgica funciona mejor**: Ícono por ícono, validando type check entre cada cambio, es más seguro que migraciones masivas.

2. **Paleta de colores con semántica**: Asignar colores por rol (Ren = cian, Humano = ámbar, Razonamiento = púrpura) crea una identidad visual coherente.

3. **Variables CSS desde el inicio**: Definir colores como variables en `index.css` desde el primer cambio evita tener que buscar/reemplazar hardcoded values después.

4. **Verificar disponibilidad de dependencias**: No asumir que un ícono existe en la versión instalada de una librería. Siempre verificar versión antes de importar.

5. **Documentación precisa**: Documentar con variables CSS reales (`var(--rencode-color-ren)`) en lugar de valores hex (`#19aae6`) en tablas de mapeo, para reflejar el código actual.
