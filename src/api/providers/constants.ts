import { Package } from "../../shared/package"

export const DEFAULT_HEADERS = {
	"HTTP-Referer": "https://github.com/rendevteam/butterfly",
	"X-Title": "Butterfly",
	"User-Agent": `Butterfly/${Package.version}`,
}
