import fs from "fs"
import os from "os"
import path from "path"
import nock from "nock"

import "./utils/path" // Import to enable String.prototype.toPosix().

// Disable network requests by default for all tests.
nock.disableNetConnect()

export function allowNetConnect(host?: string | RegExp) {
	if (host) {
		nock.enableNetConnect(host)
	} else {
		nock.enableNetConnect()
	}
}

// Global mocks that many tests expect.
global.structuredClone = global.structuredClone || ((obj: any) => JSON.parse(JSON.stringify(obj)))

// C34.01 (2026-12-23): las pruebas nunca usan la carpeta real de Butterfly CLI (~/.rencli*).
process.env.RENCLI_STORAGE_DIR = path.join(os.tmpdir(), "rencli-vitest")

// C39.01 (2026-12-26): ni la carpeta personal: activar la extensión copia ~/.rencode a ~/.butterfly.
const testHome = path.join(os.tmpdir(), "butterfly-vitest-home")
fs.mkdirSync(testHome, { recursive: true })
process.env.HOME = testHome
process.env.USERPROFILE = testHome
