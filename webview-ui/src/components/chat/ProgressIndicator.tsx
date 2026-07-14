import { VSCodeProgressRing } from "@vscode/webview-ui-toolkit/react"

// Iteración 21 (2026-07-14): Animación sutil de entrada para el indicador de progreso
export const ProgressIndicator = () => (
	<div
		className="ren-animate-fade-in"
		style={{
			width: "16px",
			height: "16px",
			display: "flex",
			alignItems: "center",
			justifyContent: "center",
		}}>
		<div style={{ transform: "scale(0.55)", transformOrigin: "center" }}>
			<VSCodeProgressRing />
		</div>
	</div>
)
