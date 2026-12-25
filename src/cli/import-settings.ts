/**
 * import-settings.ts — "Importar configuración" del wizard (C33.06, 2026-12-23)
 *
 * Lee el JSON que exporta la extensión (Settings → Exportar Configuración):
 *   { providerProfiles: { currentApiConfigName, apiConfigs }, globalSettings }
 * y toma lo que el CLI usa: el perfil activo, la identidad del agente y el idioma.
 *
 * Mismo criterio que `importSettingsFromPath` de la extensión: si el perfil
 * activo no sirve, se usa el primero que sí, y se avisa. No escribe nada:
 * guardar es tarea de Root (igual que al terminar el wizard).
 */

import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

import { globalSettingsSchema, providerSettingsSchema, type ProviderSettings } from "@ren-code/types"

import type { CliAgentConfig } from "./config"
import { findProvider, isCompleteApi } from "./providers"

export const DEFAULT_IMPORT_PATH = "~/Downloads/rencode-settings.json"

export interface ImportedSettings {
	profileName: string
	apiConfiguration: ProviderSettings
	agent: Partial<CliAgentConfig>
	language?: string
	warnings: string[]
}

/** Acepta `~`, comillas (ruta arrastrada a la terminal) y rutas relativas. */
export function resolveImportPath(input: string): string {
	const p = input.trim().replace(/^(['"])(.*)\1$/, "$2")
	return path.resolve(p === "~" || p.startsWith("~/") ? path.join(os.homedir(), p.slice(1)) : p)
}

function readJson(file: string): any {
	let raw: string
	try {
		raw = fs.readFileSync(file, "utf8")
	} catch (err: any) {
		if (err?.code === "ENOENT") throw new Error(`no existe el archivo ${file}`)
		if (err?.code === "EISDIR") throw new Error(`${file} es una carpeta, no un archivo`)
		if (err?.code === "EACCES") throw new Error(`sin permiso para leer ${file}`)
		throw err
	}
	try {
		return JSON.parse(raw)
	} catch {
		// Sin el detalle del parser: podría citar un fragmento con la API key.
		throw new Error("el archivo no es un JSON válido")
	}
}

/** Lanza un Error con mensaje legible si no hay ningún perfil utilizable. */
export function importExtensionSettings(input: string): ImportedSettings {
	const data = readJson(resolveImportPath(input))
	const configs = data?.providerProfiles?.apiConfigs
	if (!configs || typeof configs !== "object" || Array.isArray(configs)) {
		throw new Error("no es una configuración exportada desde Butterfly para VS Code")
	}

	const current: unknown = data.providerProfiles.currentApiConfigName
	const names = Object.keys(configs)
	const ordered = names.filter((n) => n === current).concat(names.filter((n) => n !== current))

	const warnings: string[] = []
	for (const name of ordered) {
		const parsed = providerSettingsSchema.safeParse(configs[name])
		const provider = configs[name]?.apiProvider
		if (!parsed.success || !findProvider(parsed.data.apiProvider)) {
			warnings.push(`Perfil "${name}": el proveedor ${provider ?? "(sin definir)"} no está disponible en el CLI.`)
			continue
		}
		if (!isCompleteApi(parsed.data)) {
			warnings.push(`Perfil "${name}": configuración incompleta (falta la API key, la URL o el modelo).`)
			continue
		}
		return {
			profileName: name,
			apiConfiguration: parsed.data,
			...importGlobals(data.globalSettings),
			warnings,
		}
	}
	throw new Error(["ningún perfil se puede usar en el CLI.", ...warnings].join("\n"))
}

/** Identidad e idioma; cada valor inválido se ignora (como en la extensión). */
function importGlobals(raw: any): { agent: Partial<CliAgentConfig>; language?: string } {
	const shape = globalSettingsSchema.shape
	const pick = (key: "agentName" | "agentIcon" | "agentColor" | "language"): string | undefined => {
		const r = shape[key].safeParse(raw?.[key])
		return r.success && r.data ? String(r.data) : undefined
	}
	return {
		agent: { name: pick("agentName"), icon: pick("agentIcon"), color: pick("agentColor") },
		language: pick("language"),
	}
}
