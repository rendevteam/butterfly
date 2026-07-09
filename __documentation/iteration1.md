# Iteración 1: Rebranding ZooCode → RENCODE

## Fecha
2026-07-09

## Estado
✅ COMPLETADA - Build exitoso, VSIX generado

## Resumen
Renombramiento completo de la extensión de "Zoo Code" a "RENCODE", actualizando todas las referencias internas, visuales, de marca y de infraestructura.

## Mapeo de Nombres

| Contexto | Antes | Después |
|----------|-------|---------|
| Interno (IDs, comandos, configs) | `zoo-code` | `rencode` |
| Visual (UI, displayName) | `Zoo Code` | `RENCODE` |
| Publisher VS Code | `ZooCodeOrganization` | `rendevteam` |
| GitHub Repository | `Zoo-Code-Org/Zoo-Code` | `rendevteam/rencode` |
| GitHub URL | `https://github.com/Zoo-Code-Org/Zoo-Code` | `https://github.com/rendevteam/rencode` |
| Dominio | `zoocode.dev` | `rencode.dev` |
| Auth Service | `zoo-code-auth` | `rencode-auth` |
| Gateway Credentials | `zoo-gateway-credentials-sync` | `rencode-gateway-credentials-sync` |
| Cloud | `Zoo Code Cloud` | `RENCODE Cloud` |
| Gateway UI | `Zoo Gateway` | `RENCODE Gateway` |

## Cambios Realizados

### 1. Git Remote
- Actualizado origin → `https://github.com/rendevteam/rencode`

### 2. Manifest Principal (`src/package.json`)
- `name`: `zoo-code` → `rencode`
- `publisher`: `ZooCodeOrganization` → `rendevteam`
- `author.name`: `Zoo Code` → `RENCODE`
- `repository.url`: GitHub actualizado
- `homepage`: `zoocode.dev` → `rencode.dev`
- `keywords`: `zoo code`, `zoocode` → `rencode`
- `viewsContainers`: `zoo-code-ActivityBar` → `rencode-ActivityBar`
- `views`: `zoo-code.SidebarProvider` → `rencode.SidebarProvider`
- Todos los `command`: `zoo-code.*` → `rencode.*`
- Todos los `when` clauses: `zoo-code.*` → `rencode.*`
- Todos los `configuration.properties`: `zoo-code.*` → `rencode.*`
- Submenus: `zoo-code.contextMenu` → `rencode.contextMenu`
- Scripts: VSIX paths actualizados

### 3. Localización (18 archivos `package.nls*.json`)
- displayName, views, configuration → "RENCODE"
- Descripciones actualizadas en todos los idiomas

### 4. Extension Entry Point (`src/extension.ts`)
- `initZooCodeAuth` → `initRencodeAuth`
- Import paths actualizados
- Comandos `zoo-code.*` → `rencode.*`

### 5. Servicios de Auth (renombrados)
- `src/services/zoo-code-auth.ts` → `src/services/rencode-auth.ts`
- `src/services/zoo-gateway-credentials-sync.ts` → `src/services/rencode-gateway-credentials-sync.ts`
- Todos los imports actualizados en archivos dependientes

### 6. i18n Locales (18 idiomas × 3 archivos)
- `common.json`, `tools.json`, `mcp.json` en todos los locales de `src/i18n/locales/`
- Webview i18n locales actualizados

### 7. Integraciones de Terminal
- `Terminal.ts`: name → "RENCODE"
- `TerminalProcess.ts`, `BaseTerminalProcess.ts`: comentarios actualizados

### 8. API Providers
- `constants.ts`: HTTP-Referer, X-Title actualizados
- `image-generation.ts`: headers actualizados
- `openai-codex/oauth.ts`: originator actualizado
- Todos los tests de providers actualizados

### 9. Webview UI
- `externalLinks.ts`: GitHub URLs actualizados
- `MarketplaceViewStateManager.ts`: comentarios actualizados
- `docLinks.ts`: URLs actualizados

### 10. Packages
- `types/`: descriptions actualizados
- `cloud/`: comments, URLs actualizados
- `build/`: test fixtures actualizados
- `telemetry/`: comments actualizados

### 11. Utils y Shared
- `path.ts`: setting references actualizados
- `autoImportSettings.ts`: comentarios actualizados
- `networkProxy.ts`: comentarios actualizados

### 12. Scripts
- `code-server.js`: VSIX path, mensajes actualizados
- `install-vsix.js`: mensajes actualizados

### 13. Tests
- Mocks, fixtures, assertions actualizados
- Tests de providers actualizados

### 14. Apps
- `vscode-e2e`: extension ID references actualizados

### 15. Schemas y Configs
- `schemas/roomodes.json`: $id, title, description actualizados
- `.github/`: templates, workflows actualizados
- Documentos root: README, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, PRIVACY

### 16. Webview i18n
- Todos los locales en `webview-ui/src/i18n/locales/` actualizados

## Archivos Renombrados
| Original | Nuevo |
|----------|-------|
| `src/services/zoo-code-auth.ts` | `src/services/rencode-auth.ts` |
| `src/services/zoo-gateway-credentials-sync.ts` | `src/services/rencode-gateway-credentials-sync.ts` |

## Lo que NO se cambió (intencionalmente)
- Paquetes internos `@roo-code/*` (se mantuvieron sin cambios)
- Root `package.json` (name: `roo-code` mantenido)
- `pnpm-lock.yaml` (se regenera en `pnpm install`)
- Archivos binarios (`dist/`, `build/`) (se regeneran en el build)
- Archivos de componentes webview que contienen "Zoo" en el nombre (ZooCodeAuthBadge.tsx, ZooGateway.tsx, useZooGatewayRouterModelsSync.ts) - se mantuvieron con nombre original para evitar corrupción de strings

## Resultado del Build
```
DONE  Packaged: ../bin/rencode-3.66.0.vsix (1931 files, 32.57 MB)
Tasks:    5 successful, 5 total
Time:     17.794s
```

## Validación Requerida
1. Instalar VSIX en VS Code: `bin/rencode-3.66.0.vsix`
2. Verificar que la extensión aparece como "RENCODE"
3. Verificar comandos funcionan correctamente
4. Verificar settings aparecen bajo "rencode.*"
5. Probar funcionalidad básica (crear tarea, chat, terminal)

## Notas Técnicas
- Se usó Python para manipulación segura del JSON en `package.json` para evitar corrupción de sintaxis
- Se evitó renombrar archivos de componentes webview (.tsx) para prevenir corrupción de string literals causada por sed
- Los imports de los archivos renombrados (auth, gateway-credentials) fueron actualizados manualmente en los archivos dependientes
