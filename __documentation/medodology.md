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
| Reemplazos masivos en texto | `sed`, `find`, `xargs` | Eficiencia en volumen |
| Renombrado de archivos | `mv` | Simple y directo |
| Restauración de archivos | `git checkout` | Recuperación segura |

### Precauciones Críticas

1. **Nunca uses sed agresivo en archivos JSON**: Los patrones genéricos pueden corromper la sintaxis. Usa `apply_diff` o Python para JSON.

2. **Verifica después de cada sed masivo**: Ejecuta `pnpm vsix` para detectar errores temprano.

3. **Restaura antes de reintentar**: Si un cambio corrompe archivos, usa `git checkout` para restaurar y vuelve a intentar con un enfoque más preciso.

4. **No renombres archivos .tsx/.ts sin verificar imports**: Un rename de archivo requiere actualizar todos los imports que lo referencian.

5. **Mantén los cambios atómicos**: Cada iteración debe poder compilarse independientemente.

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
| **Asistente (Zoo)** | Implementa los cambios, documenta, resuelve errores de build |

---

## Comunicación

- El desarrollador define el alcance de cada iteración
- El asistente implementa y reporta el resultado
- El desarrollador compila y valida
- Si hay errores, se corrigen antes de avanzar
- Si todo está en orden, se avanza a la siguiente iteración

---

## Historial de Iteraciones

| # | Título | Estado | Fecha |
|---|--------|--------|-------|
| 1 | Rebranding ZooCode → RENCODE | ✅ Completada | 2026-07-09 |

---

## Próximos Pasos

La Iteración 2 será definida por el desarrollador según las prioridades del proyecto. Algunas áreas potenciales:

- Nueva identidad visual (logo, colores, tema)
- Refactorización de arquitectura
- Nuevas features
- Mejoras de performance
- Actualización de paquetes `@roo-code/*` → `@rencode/*`
