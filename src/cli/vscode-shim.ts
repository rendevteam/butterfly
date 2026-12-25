/**
 * vscode-shim — RENCLI (C14)
 *
 * Finge ser el módulo "vscode" para que el motor agentic (Task + tools +
 * prompts + providers), escrito para correr dentro de VS Code, pueda ejecutarse
 * en Node.js puro (CLI).
 *
 * Estrategia:
 *  - APIs de **configuración / path / idioma** → implementación real en Node
 *    (lee ~/.rencli/settings.json, process.cwd(), process.env).
 *  - APIs de **UI** (dialogs, status bar, editors, tabs, decorations) → no-ops
 *    seguros que no lanzan (el motor las llama de forma defensiva).
 *  - **Enums / clases** (Uri, DiagnosticSeverity, CancellationTokenSource, …) →
 *    valores de uso en tiempo de ejecución (module-load safety).
 *
 * Se registra vía alias de esbuild:  alias: { "vscode": "<this file>" }
 * Cero cambios en el código del motor.
 */

import * as nodeFs from "node:fs"
import * as nodeFsPromises from "node:fs/promises"
import * as path from "node:path"
import { pathToFileURL } from "node:url"
import process from "node:process"

import { PRODUCT_NAME, resolveStorageDir } from "./product"

let CWD = process.cwd()

/** Ruta de almacenamiento del CLI (~/.rencli; la beta, ~/.rencli-beta). */
export const CLI_STORAGE_PATH =
	process.env.RENCLI_STORAGE_DIR || resolveStorageDir()

/**
 * Lee ~/.rencli/settings.json (una vez). Devuelve {} si no existe.
 * Las keys son el nombre plano del setting (sin namespace de VS Code).
 */
function loadSettings(): Record<string, unknown> {
	try {
		const file = path.join(CLI_STORAGE_PATH, "settings.json")
		return JSON.parse(nodeFs.readFileSync(file, "utf8")) as Record<string, unknown>
	} catch {
		return {}
	}
}

/**
 * Escritura (fire-and-forget) de un setting a ~/.rencli/settings.json.
 * Falla silenciosamente: el valor siempre queda disponible in-memory.
 */
function persistSetting(key: string, value: unknown): void {
	try {
		const file = path.join(CLI_STORAGE_PATH, "settings.json")
		let current: Record<string, unknown> = {}
		try {
			current = JSON.parse(nodeFs.readFileSync(file, "utf8"))
		} catch {
			/* file doesn't exist yet */
		}
		current[key] = value
		nodeFs.mkdirSync(CLI_STORAGE_PATH, { recursive: true })
		nodeFs.writeFileSync(file, JSON.stringify(current, null, 2))
	} catch {
		/* best-effort */
	}
}

const settingsCache: Record<string, unknown> = { ...loadSettings() }

// ──────────────────────────────────────────────────────────────────────────────
// Uri
// ──────────────────────────────────────────────────────────────────────────────

export class Uri {
	scheme: string
	authority: string
	path: string
	query: string
	fragment: string

	[Symbol.toStringTag]: string = "Uri"

	private _fsPath: string

	constructor(scheme: string, pathOrFsPath: string, fsPath?: string) {
		this.scheme = scheme
		this.authority = ""
		this.path = pathOrFsPath
		this.query = ""
		this.fragment = ""
		this._fsPath = fsPath ?? pathOrFsPath
	}

	get fsPath(): string {
		return this._fsPath
	}

	static file(filePath: string): Uri {
		return new Uri("file", filePath, filePath)
	}

	static parse(value: string): Uri {
		let scheme = "file"
		let fsPath = value
		try {
			const parsed = new URL(value)
			scheme = parsed.protocol.replace(/:$/, "")
			if (parsed.protocol === "file:") {
				fsPath = decodeURIComponent(parsed.pathname)
			} else {
				fsPath = value
			}
		} catch {
			fsPath = value
		}
		const u = new Uri(scheme, value, fsPath)
		// Preserve original string for round-trip fidelity.
		;(u as { _raw?: string })._raw = value
		const origToString = u.toString.bind(u)
		u.toString = () => (value.startsWith("file") ? origToString() : value)
		return u
	}

	static joinPath(base: Uri | string, ...segments: string[]): Uri {
		const baseFs = typeof base === "string" ? base : base.fsPath
		const joined = path.join(baseFs, ...segments)
		return Uri.file(joined)
	}

	toString(skipEncoding?: boolean): string {
		if (this.scheme === "file") {
			return pathToFileURL(this._fsPath).toString()
		}
		return `${this.scheme}://${this.path}`
	}

	with(change: { path?: string; scheme?: string; query?: string; fragment?: string }): Uri {
		const u = new Uri(change.scheme ?? this.scheme, change.path ?? this.path, change.path ?? this._fsPath)
		u.query = change.query ?? this.query
		u.fragment = change.fragment ?? this.fragment
		return u
	}
}

// ──────────────────────────────────────────────────────────────────────────────
// Disposable
// ──────────────────────────────────────────────────────────────────────────────

export class Disposable {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	constructor(private fn: (() => void) | undefined) {}
	dispose(): void {
		if (this.fn) this.fn()
	}
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static from(...disposables: Array<{ dispose(): any }>): Disposable {
		return new Disposable(() => disposables.forEach((d) => d.dispose?.()))
	}
}

function disposable(): Disposable {
	return new Disposable(undefined)
}

// ──────────────────────────────────────────────────────────────────────────────
// RelativePattern
// ──────────────────────────────────────────────────────────────────────────────

export class RelativePattern {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	constructor(public base: any, public pattern: string) {}
}

// ──────────────────────────────────────────────────────────────────────────────
// CancellationTokenSource
// ──────────────────────────────────────────────────────────────────────────────

export class CancellationTokenSource {
	token = {
		isCancellationRequested: false,
		onCancellationRequested: () => disposable(),
	}
	cancel(): void {
		this.token.isCancellationRequested = true
	}
	dispose(): void {}
}

// ──────────────────────────────────────────────────────────────────────────────
// Position / Range / MarkdownString
// ──────────────────────────────────────────────────────────────────────────────

export class Position {
	constructor(public line: number, public character: number) {}
}

export class Range {
	constructor(
		public startLine: number,
		public startChar: number,
		public endLine?: number,
		public endChar?: number,
	) {
		if (endLine === undefined) endLine = startLine
		if (endChar === undefined) endChar = startChar
	}
}

export class MarkdownString {
	value: string
	constructor(value?: string) {
		this.value = value ?? ""
	}
	appendText(text: string): this {
		this.value += text
		return this
	}
	appendMarkdown(text: string): this {
		this.value += text
		return this
	}
}

// ──────────────────────────────────────────────────────────────────────────────
// Enums (valores numéricos canónicos de la API de VS Code)
// ──────────────────────────────────────────────────────────────────────────────

export const DiagnosticSeverity = {
	Error: 0,
	Warning: 1,
	Information: 2,
	Hint: 3,
} as const

export const FileType = {
	Unknown: 0,
	File: 1,
	Directory: 2,
	SymbolicLink: 64,
} as const

export const ViewColumn = {
	Active: -1,
	Beside: -2,
	One: 1,
	Two: 2,
	Three: 3,
} as const

export const TextEditorRevealType = {
	Default: 0,
	InCenter: 1,
	InCenterIfOutsideViewport: 2,
	AtTop: 3,
} as const

export const TextEditorSelectionChangeKind = {
	Leap: 0,
	Logically: 1,
	Professionally: 2,
} as const

export const ExtensionMode = {
	None: 0,
	Production: 1,
	Development: 2,
	Test: 3,
} as const

export const ConfigurationTarget = {
	Global: 1,
	Workspace: 2,
	WorkspaceFolder: 3,
} as const

export const StatusBarAlignment = {
	Left: 1,
	Right: 2,
} as const

export const ProgressLocation = {
	SourceControl: 1,
	Window: 10,
	Notification: 15,
} as const

export const TreeItemCollapsibleState = {
	None: 0,
	Collapsed: 1,
	Expanded: 2,
} as const

export const LanguageModelChatMessageRole = {
	User: 1,
	Assistant: 2,
} as const

export const LanguageModelChatMessage = {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	User: (content: any) => ({ role: 1, content }),
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	Assistant: (content: any) => ({ role: 2, content }),
}

// ──────────────────────────────────────────────────────────────────────────────
// TextoDocument in-memory (para saveDirectly / rutas que abren documentos)
// ──────────────────────────────────────────────────────────────────────────────

function makeInMemoryDocument(uri: Uri) {
	let content = ""
	try {
		content = nodeFs.readFileSync(uri.fsPath, "utf8")
	} catch {
		content = ""
	}
	const lines = content.split(/\r?\n/)
	return {
		uri,
		isDirty: false,
		lineCount: Math.max(lines.length, 1),
		getText: () => content,
		languageId: "plaintext",
		save: async () => {},
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		onSave: () => disposable(),
	}
}

// ──────────────────────────────────────────────────────────────────────────────
// workspace
// ──────────────────────────────────────────────────────────────────────────────

const workspaceFolder = {
	uri: Uri.file(CWD),
	name: path.basename(CWD),
	index: 0,
}

/** C33.10 (2026-12-23): una tarea del historial se abre en su carpeta, como en la extensión. */
export function setWorkspaceDir(dir: string): void {
	process.chdir(dir)
	CWD = dir
	workspaceFolder.uri = Uri.file(dir)
	workspaceFolder.name = path.basename(dir)
}

function configSection(section?: string) {
	return {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		get<T>(key: string, defaultValue?: T): T {
			// Settings son planos por key; el section (namespace) se ignora.
			const value = settingsCache[key]
			return (value !== undefined ? value : defaultValue) as T
		},
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		has(key: string): boolean {
			return key in settingsCache
		},
		update(key: string, value: unknown): Promise<void> {
			settingsCache[key] = value
			persistSetting(key, value)
			return Promise.resolve()
		},
		inspect(): undefined {
			return undefined
		},
	}
}

export const workspace = {
	workspaceFolders: [workspaceFolder],
	asRelativePath(target: string | Uri, resolveToRelative = false): string {
		const p = typeof target === "string" ? target : target.fsPath
		const rel = path.relative(CWD, p)
		return resolveToRelative ? rel : rel.startsWith("..") ? p : rel
	},
	getConfiguration(section?: string) {
		return configSection(section)
	},
	getWorkspaceFolder(uriOrDoc: { uri: Uri } | Uri): typeof workspaceFolder | undefined {
		const uri = "uri" in uriOrDoc ? uriOrDoc.uri : uriOrDoc
		if (uri.fsPath && (uri.fsPath === CWD || uri.fsPath.startsWith(CWD))) {
			return workspaceFolder
		}
		return workspaceFolder
	},
	textDocuments: [] as unknown[],
	onDidChangeConfiguration: () => disposable(),
	onDidSaveTextDocument: () => disposable(),
	onDidOpenTextDocument: () => disposable(),
	// Abre un documento in-memory (isDirty:false) para que rutas como
	// DiffViewProvider.saveDirectly (doc.isDirty / doc.save) funcionen en CLI.
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	openTextDocument: async (opts?: any) => {
		const uri =
			opts instanceof Uri
				? opts
				: opts?.uri instanceof Uri
					? opts.uri
					: typeof opts === "string"
						? Uri.file(opts)
						: Uri.file(CWD)
		return makeInMemoryDocument(uri)
	},
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	applyEdit: async (_edit: any) => true,
	createFileSystemWatcher: () => ({
		onDidCreate: () => disposable(),
		onDidChange: () => disposable(),
		onDidDelete: () => disposable(),
		dispose: () => {},
	}),
	fs: {
		async readFile(uri: Uri): Promise<Uint8Array> {
			return nodeFsPromises.readFile(uri.fsPath)
		},
		async writeFile(uri: Uri, content: Uint8Array): Promise<void> {
			nodeFs.mkdirSync(path.dirname(uri.fsPath), { recursive: true })
			await nodeFsPromises.writeFile(uri.fsPath, content)
		},
		async fileExists(uri: Uri): Promise<boolean> {
			try {
				await nodeFsPromises.access(uri.fsPath)
				return true
			} catch {
				return false
			}
		},
		async stat(uri: Uri): Promise<{ type: number; ctime: number; mtime: number; size: number }> {
			const s = await nodeFsPromises.stat(uri.fsPath)
			return {
				type: s.isDirectory() ? FileType.Directory : FileType.File,
				ctime: s.ctimeMs,
				mtime: s.mtimeMs,
				size: s.size,
			}
		},
		async readDirectory(uri: Uri): Promise<[string, number][]> {
			const entries = await nodeFsPromises.readdir(uri.fsPath, { withFileTypes: true })
			return entries.map((e) => [
				e.name,
				e.isDirectory() ? FileType.Directory : FileType.File,
			])
		},
		async createDirectory(uri: Uri): Promise<void> {
			nodeFs.mkdirSync(uri.fsPath, { recursive: true })
		},
		async delete(uri: Uri, options?: { recursive?: boolean; useTrash?: boolean }): Promise<void> {
			// C33.03 (2026-12-23): el CLI no tiene papelera de VS Code. Nunca degradar
			// en silencio un "mover a la papelera" a borrado definitivo.
			if (options?.useTrash) {
				throw new Error("La papelera de VS Code no está disponible en el CLI")
			}
			await nodeFsPromises.rm(uri.fsPath, { recursive: options?.recursive ?? false, force: true })
		},
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		async rename(_source: Uri, _target: Uri, _opts?: any): Promise<void> {},
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		async copy(_source: Uri, _target: Uri, _opts?: any): Promise<void> {},
	},
}

// ──────────────────────────────────────────────────────────────────────────────
// window
// ──────────────────────────────────────────────────────────────────────────────

function noopDisposable(): Disposable {
	return new Disposable(undefined)
}

export const window = {
	activeTextEditor: null,
	visibleTextEditors: [] as unknown[],
	textDocuments: [] as unknown[],
	terminals: [] as unknown[],
	tabGroups: { all: [] as unknown[], activeTabGroup: { activeTab: undefined } },

	// Dialogs → no-op (no hay UI). Devuelven promesas que resuelven a undefined/null.
	showErrorMessage: (msg: string) => {
		process.stderr.write(`[error] ${msg}\n`)
		return Promise.resolve(undefined)
	},
	showWarningMessage: (msg: string) => {
		process.stderr.write(`[warn] ${msg}\n`)
		return Promise.resolve(undefined)
	},
	showInformationMessage: (msg: string) => {
		process.stderr.write(`[info] ${msg}\n`)
		return Promise.resolve(undefined)
	},
	showOpenDialog: () => Promise.resolve(undefined),
	showSaveDialog: () => Promise.resolve(undefined),
	showInputBox: () => Promise.resolve(undefined),

	// Editor → no-op.
	showTextDocument: async () => null,
	openTextDocument: async () => null,
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	setStatusBarMessage: () => noopDisposable(),
	createStatusBarItem: (_alignment?: number, _priority?: number) => ({
		text: "",
		tooltip: "",
		command: undefined,
		show() {},
		hide() {},
		dispose() {},
	}),
	createTerminal: () => {
		throw new Error("window.createTerminal no está disponible en el CLI")
	},
	createTextEditorDecorationType: () => ({ dispose() {} }),

	// Eventos → no-op.
	onDidChangeActiveTextEditor: () => noopDisposable(),
	onDidChangeVisibleTextEditors: () => noopDisposable(),
	onDidChangeTextEditorSelection: () => noopDisposable(),
	onDidChangeTextEditorVisibleRanges: () => noopDisposable(),
	onDidStartTerminalShellExecution: () => noopDisposable(),
	onDidEndTerminalShellExecution: () => noopDisposable(),
	onDidCloseTerminal: () => noopDisposable(),
}

// ──────────────────────────────────────────────────────────────────────────────
// env
// ──────────────────────────────────────────────────────────────────────────────

export const env = {
	language: (process.env.LC_ALL || "es").split(".")[0],
	uriScheme: "rencode",
	appName: PRODUCT_NAME,
	appRoot: CWD,
	openExternal: (uri: Uri | string) => {
		process.stderr.write(`[open-external] ${typeof uri === "string" ? uri : uri.toString()}\n`)
		return Promise.resolve(true)
	},
	clipboard: {
		async readText(): Promise<string> {
			return ""
		},
		async writeText(_text: string): Promise<void> {},
	},
	machineId: "cli",
	sessionId: "cli",
}

// ──────────────────────────────────────────────────────────────────────────────
// commands
// ──────────────────────────────────────────────────────────────────────────────

export const commands = {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	registerCommand: (_id: string, _cb: any) => noopDisposable(),
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	executeCommand: async (_command: string, ..._args: any[]) => undefined,
}

// ──────────────────────────────────────────────────────────────────────────────
// languages
// ──────────────────────────────────────────────────────────────────────────────

export const languages = {
	getDiagnostics: () => [],
	createDiagnosticCollection: () => ({
		set() {},
		delete() {},
		clear() {},
		dispose() {},
		get() {
			return []
		},
	}),
}

// ──────────────────────────────────────────────────────────────────────────────
// extensions
// ──────────────────────────────────────────────────────────────────────────────

export const extensions = {
	all: [] as unknown[],
	getExtension: () => undefined,
}

// ──────────────────────────────────────────────────────────────────────────────
// lm (Language Model API — solo usado por el provider vscode-lm, no aplica CLI)
// ──────────────────────────────────────────────────────────────────────────────

export const lm = {
	selectChatModels: async () => [],
}

// ──────────────────────────────────────────────────────────────────────────────
// Clases adicionales referenciadas en tiempo de ejecución (stubs seguros)
// ──────────────────────────────────────────────────────────────────────────────

/** EventEmitter de VS Code (difiere del de Node: expone `.event` + `.fire()`). */
export class EventEmitter<T = unknown> {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	private listeners: Array<(value: T) => void> = []

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	get event(): any {
		return (listener: (value: T) => void) => {
			this.listeners.push(listener)
			return new Disposable(() => {
				const i = this.listeners.indexOf(listener)
				if (i >= 0) this.listeners.splice(i, 1)
			})
		}
	}

	fire(data: T): void {
		for (const l of this.listeners) {
			try {
				l(data)
			} catch {
				/* listener error no debe romper el emisor */
			}
		}
	}

	dispose(): void {
		this.listeners = []
	}
}

/** Selection (editor). */
export class Selection {
	constructor(
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		public anchor: any,
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		public active: any,
	) {}
}

/** WorkspaceEdit (editor). */
export class WorkspaceEdit {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	private edits: any[] = []
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	createEdit(_uri: any, _range: any, _content: string): void {}
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	set(_uri: any, _edits: any): void {}
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	delete(_uri: any): void {}
	size(): number {
		return this.edits.length
	}
}

/** ThemeIcon. */
export class ThemeIcon {
	constructor(
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		public id: string,
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		public color?: any,
	) {}
}

/** CancellationError. */
export class CancellationError extends Error {
	constructor() {
		super("Cancelled")
		this.name = "CancellationError"
	}
}

/** TabInputText / TabInputTextDiff (editor tabs). */
export class TabInputText {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	constructor(public uri: any) {}
}
export class TabInputTextDiff extends TabInputText {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	constructor(public input: any, public modified: any) {
		super(input)
	}
}

// Partes del Language Model API (provider vscode-lm — no aplica CLI, stubs por safety).
export class LanguageModelTextPart {
	constructor(public text: string) {}
}
export class LanguageModelToolCallPart {
	constructor(
		public name: string,
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		public input?: any,
	) {}
}
export class LanguageModelToolResultPart {
	constructor(
		public toolName: string,
		public result: unknown,
	) {}
}
