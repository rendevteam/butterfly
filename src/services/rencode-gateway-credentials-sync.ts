import type { ExtensionMessage } from "@ren-code/types"

/** Notifies the webview that Zoo Gateway credentials are available for model discovery. */
export function postZooGatewayCredentialsReady(postMessage: (message: ExtensionMessage) => void): void {
	postMessage({ type: "zooGatewayCredentialsReady" })
}
