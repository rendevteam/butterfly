/**
 * esbuild config para el RenCode CLI (RENCLI, C14)
 *
 * Produce un único bundle ESM autocontenido (con shebang) que reutiliza el
 * motor de la extensión + una TUI en `ink`.
 *
 * Claves de formato (cambio C14: de CJS a ESM):
 *   - format=esm   → `ink`/`yoga-layout` usan top-level await (incompatible con CJS)
 *   - alias vscode → vscode-shim.ts (el motor corre sin el IDE)
 *   - alias react-devtools-core → stub (ink lo importa solo si DEV=true)
 *   - banner createRequire → los deps CJS (signal-exit…) requieren builtins de node
 *   - banner shebang   → `#!/usr/bin/env node` para ejecutar directo
 *
 * Uso:  node src/cli/esbuild.mjs [--production]
 */

import { inkPlugin } from "./ink-plugin.mjs"
import * as esbuild from "esbuild"
import * as path from "node:path"
import * as fs from "node:fs"
import { fileURLToPath } from "node:url"
import process from "node:process"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const srcDir = path.resolve(__dirname, "..") // src/
// Dir propio para el CLI: el build de la extensión limpia src/dist.
const distDir = path.join(srcDir, "dist-cli")

const production = process.argv.includes("--production")
const minify = production

const bannerJs = [
	"#!/usr/bin/env node",
	// Silenciar warnings de deprecation (punycode en Node 20, etc.)
	"process.noDeprecation = true;",
	// C33.04 (2026-12-23): src/i18n/setup.ts anuncia los idiomas con console.log al
	// cargarse; en la TUI ensucia la primera línea. Se filtra SOLO ese mensaje.
	'{ const __log = console.log; console.log = (...a) => { if (typeof a[0] === "string" && a[0].startsWith("Loaded translations for languages")) return; __log(...a); }; }',
	// Los módulos CJS que esbuild inlinea (signal-exit, etc.) hacen
	// require("<builtin>"). En ESM no existe `require` → se crea uno.
	'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);',
	// El motor (i18n/setup, tiktoken, …) usa __dirname/__filename, que en ESM
	// no existen. Se derivan del URL del bundle. Definirlos también evita
	// ERR_AMBIGUOUS_MODULE_SYNTAX (Node no distingue formato con __dirname
	// indefinido + top-level await).
	'import { fileURLToPath as __f2p } from "node:url";',
	'import { dirname as __dirn } from "node:path";',
	'const __filename = __f2p(import.meta.url);',
	'const __dirname = __dirn(__filename);',
].join("\n")

const buildOptions = {
	bundle: true,
	minify,
	sourcemap: production ? false : "external",
	logLevel: "warning",
	format: "esm",
	sourcesContent: false,
	platform: "node",
	target: "node20",
	// Esbuild infiere .tsx → JSX automáticamente; no hace falta `loader`.
	alias: {
		vscode: path.join(__dirname, "vscode-shim.ts"),
		"react-devtools-core": path.join(__dirname, "devtools-stub.ts"),
	},
	banner: { js: bannerJs },
	plugins: [inkPlugin],
	// global-agent parchea http/https dinámicamente → no debe bundlear.
	// @vscode/ripgrep trae binarios → external (se resuelve en runtime).
	external: ["global-agent", "@vscode/ripgrep"],
	define: {
		"process.env.PKG_NAME": JSON.stringify("rencode-cli"),
		"process.env.PKG_VERSION": JSON.stringify("0.0.37"),
		"process.env.PKG_RELEASE_CHANNEL": JSON.stringify("cli"),
		"process.env.POSTHOG_API_KEY": JSON.stringify(""),
		// ink: no conectar con React DevTools en el CLI.
		DEV: JSON.stringify(false),
	},
	entryPoints: [path.join(__dirname, "index.ts")],
	outfile: path.join(distDir, "cli.mjs"),
}

/**
 * Copia src/i18n/locales → <distDir>/i18n/locales (el bundle los carga desde
 * __dirname en runtime). Hace el binario autocontenido.
 */
function copyCliLocales() {
	const srcLocales = path.join(srcDir, "i18n", "locales")
	const destLocales = path.join(distDir, "i18n", "locales")
	fs.mkdirSync(path.dirname(destLocales), { recursive: true })
	fs.cpSync(srcLocales, destLocales, { recursive: true })
}

/**
 * Emite el worker de conteo de tokens como un archivo CJS aparte en
 * dist-cli/workers/countTokens.js. El motor lo carga vía
 * workerpool.pool(__dirname + "/workers/countTokens.js") (ruta fija, CJS) →
 * debe existir con ese nombre exacto. workerpool lo lanza como script node
 * independiente → se bundlea solo (con CJS).
 */
async function buildTokensWorker() {
	const workerEntry = path.join(srcDir, "workers", "countTokens.ts")
	if (!fs.existsSync(workerEntry)) return
	const outWorker = path.join(distDir, "workers", "countTokens.js")
	fs.mkdirSync(path.dirname(outWorker), { recursive: true })
	await esbuild.build({
		entryPoints: [workerEntry],
		bundle: true,
		minify: false,
		sourcemap: false,
		logLevel: "silent",
		format: "cjs",
		platform: "node",
		target: "node20",
		external: ["global-agent", "@vscode/ripgrep"],
		outfile: outWorker,
	})
}

/**
 * Copia el .wasm de tiktoken (lite) junto al bundle. tiktoken/lite lo carga en
 * runtime vía require("./tiktoken_bg.cjs") + readFileSync("./tiktoken_bg.wasm")
 * desde su __dirname → en el bundle eso es dist-cli/.
 */
/**
 * Localiza tiktoken/lite/tiktoken_bg.wasm dentro del store de pnpm
 * (node_modules/.pnpm/tiktoken@X/node_modules/tiktoken/lite/...).
 */
function findTiktokenWasm() {
	// repo root = 2 niveles arriba de src/cli
	const repoRoot = path.dirname(path.dirname(__dirname))
	const pnpmDir = path.join(repoRoot, "node_modules", ".pnpm")
	let entries
	try {
		entries = fs.readdirSync(pnpmDir)
	} catch {
		return null
	}
	for (const name of entries) {
		if (!/^tiktoken@/.test(name)) continue
		const target = path.join(pnpmDir, name, "node_modules", "tiktoken", "lite", "tiktoken_bg.wasm")
		if (fs.existsSync(target)) return target
	}
	return null
}

function copyTiktokenWasm() {
	const wasmPath = findTiktokenWasm()
	if (wasmPath) {
		fs.copyFileSync(wasmPath, path.join(distDir, "tiktoken_bg.wasm"))
	}
}

async function main() {
	fs.mkdirSync(distDir, { recursive: true })
	const [result] = await Promise.all([esbuild.build(buildOptions), buildTokensWorker()])
	if (result.errors.length > 0) {
		process.exit(1)
	}
	copyCliLocales()
	copyTiktokenWasm()
	const out = buildOptions.outfile
	const size = fs.statSync(out).size
	console.log(`[rencli] build OK → ${out} (${(size / 1024 / 1024).toFixed(2)} MB)`)
}

main().catch((e) => {
	console.error(e)
	process.exit(1)
})
