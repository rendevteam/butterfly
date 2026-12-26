import React, { useCallback, useEffect, useRef, useState } from "react"
import { X, Square, ArrowUp, Loader2 } from "lucide-react"
import { useAppTranslation } from "@src/i18n/TranslationContext"
import { cn } from "@src/lib/utils"
import { StandardTooltip } from "@src/components/ui"
import { AnimatedEllipsis } from "./AnimatedEllipsis"

/**
 * Voz (2026-10-11): Barra de entrada por voz.
 *
 * Reemplaza visualmente el textarea mientras graba audio del micrófono.
 * Muestra una visualización de waveform en tiempo real (AnalyserNode) y
 * permite cancelar o enviar la grabación al endpoint Whisper.
 *
 * Diseño: barra horizontal oscura (pill), con:
 *   - Izquierda: botón X (cancelar)
 *   - Centro: waveform animado (barras verticales)
 *   - Derecha: botón stop (cuadrado) + botón send (círculo azul con flecha)
 */

// Voz (2026-10-11): número de barras para la waveform
const WAVEFORM_BARS = 48

interface VoiceInputBarProps {
	whisperUrl: string
	onComplete: (text: string) => void
	onCancel: () => void
}

type VoiceState = "recording" | "paused" | "transcribing" | "error"

export const VoiceInputBar: React.FC<VoiceInputBarProps> = ({ whisperUrl, onComplete, onCancel }) => {
	const { t } = useAppTranslation()

	const [state, setState] = useState<VoiceState>("recording")
	const [elapsed, setElapsed] = useState(0)
	const [errorMsg, setErrorMsg] = useState<string>("")

	const mediaRecorderRef = useRef<MediaRecorder | null>(null)
	const audioChunksRef = useRef<Blob[]>([])
	const streamRef = useRef<MediaStream | null>(null)
	const audioContextRef = useRef<AudioContext | null>(null)
	const analyserRef = useRef<AnalyserNode | null>(null)
	const animFrameRef = useRef<number>(0)
	const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

	// Refs para el canvas de waveform
	const canvasRef = useRef<HTMLCanvasElement | null>(null)
	const frequencyDataRef = useRef<Uint8Array | null>(null)

	/**
	 * Inicia la grabación de audio desde el micrófono.
	 */
	const startRecording = useCallback(async () => {
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
			streamRef.current = stream

			// Setup Web Audio API para la waveform
			const audioContext = new AudioContext()
			audioContextRef.current = audioContext

			const source = audioContext.createMediaStreamSource(stream)
			const analyser = audioContext.createAnalyser()
			analyser.fftSize = 256
			analyser.smoothingTimeConstant = 0.75
			source.connect(analyser)
			analyserRef.current = analyser
			frequencyDataRef.current = new Uint8Array(analyser.frequencyBinCount)

			// MediaRecorder para capturar el audio
			const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/ogg"
			const recorder = new MediaRecorder(stream, { mimeType })
			mediaRecorderRef.current = recorder
			audioChunksRef.current = []

			recorder.ondataavailable = (event) => {
				if (event.data.size > 0) {
					audioChunksRef.current.push(event.data)
				}
			}

			recorder.start(100) // capture every 100ms
			setState("recording")

			// Timer para mostrar el tiempo transcurrido
			setElapsed(0)
			timerRef.current = setInterval(() => {
				setElapsed((prev) => prev + 1)
			}, 1000)
		} catch (err) {
			console.error("Voz: error al acceder al micrófono", err)
			// C13.02 (2026-10-11): mostrar error en la barra en vez de cancelar silenciosamente
			const message = err instanceof DOMException && err.name === "NotAllowedError"
				? t("chat:voice.micPermission")
				: t("chat:voice.micError")
			setErrorMsg(message)
			setState("error")
		}
	}, [onCancel, t])

	/**
	 * Dibuja la waveform en el canvas usando los datos de frecuencia.
	 */
	const drawWaveform = useCallback(() => {
		const canvas = canvasRef.current
		const analyser = analyserRef.current
		const freqData = frequencyDataRef.current
		if (!canvas || !analyser || !freqData) return

		const ctx = canvas.getContext("2d")
		if (!ctx) return

		const rect = canvas.getBoundingClientRect()
		const width = rect.width
		const height = rect.height
		ctx.clearRect(0, 0, width, height)

		analyser.getByteFrequencyData(freqData as Uint8Array<ArrayBuffer>)

		const barWidth = width / WAVEFORM_BARS
		const gap = 2
		const usableHeight = height - 4

		for (let i = 0; i < WAVEFORM_BARS; i++) {
			// Mapear la barra i a un índice del spectrum (centrado)
			const centerOffset = WAVEFORM_BARS / 2
			const distFromCenter = Math.abs(i - centerOffset) / centerOffset
			const freqIndex = Math.floor((1 - distFromCenter) * (freqData.length / 2))
			const value = freqData[freqIndex] / 255

			const barHeight = Math.max(3, value * usableHeight)
			const x = i * barWidth + gap / 2
			const y = (height - barHeight) / 2
			const w = barWidth - gap

			// Color: usa el acento RENCODE con opacidad dinámica
			const alpha = 0.3 + value * 0.7
			ctx.fillStyle = `rgba(125, 151, 245, ${alpha})`

			// Redondear las puntas
			const radius = Math.min(w / 2, 2)
			ctx.beginPath()
			ctx.roundRect(x, y, w, barHeight, radius)
			ctx.fill()
		}

		animFrameRef.current = requestAnimationFrame(drawWaveform)
	}, [])

	/**
	 * Configura el tamaño del canvas y el bucle de animación.
	 */
	useEffect(() => {
		if (state !== "recording") return

		// Configurar dimensiones del canvas según el espacio disponible
		const canvas = canvasRef.current
		if (canvas) {
			const rect = canvas.getBoundingClientRect()
			const dpr = window.devicePixelRatio || 1
			canvas.width = rect.width * dpr
			canvas.height = rect.height * dpr
			const ctx = canvas.getContext("2d")
			if (ctx) ctx.scale(dpr, dpr)
		}

		animFrameRef.current = requestAnimationFrame(drawWaveform)

		return () => {
			if (animFrameRef.current) {
				cancelAnimationFrame(animFrameRef.current)
			}
		}
	}, [state, drawWaveform])

	/**
	 * Limpia recursos al desmontar.
	 */
	useEffect(() => {
		return () => {
			if (timerRef.current) clearInterval(timerRef.current)
			if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
			if (streamRef.current) {
				streamRef.current.getTracks().forEach((track) => track.stop())
			}
			if (audioContextRef.current) {
				audioContextRef.current.close()
			}
		}
	}, [])

	/**
	 * Inicia la grabación al montar.
	 */
	useEffect(() => {
		startRecording()
	}, [startRecording])

	/**
	 * Detiene la grabación y prepara el blob de audio.
	 */
	const stopRecording = useCallback(() => {
		const recorder = mediaRecorderRef.current
		if (recorder && recorder.state !== "inactive") {
			recorder.stop()
		}
		if (timerRef.current) {
			clearInterval(timerRef.current)
			timerRef.current = null
		}
		if (state === "recording") {
			setState("paused")
		}
	}, [state])

	/**
	 * Cancela la grabación y limpia todo.
	 */
	const handleCancel = useCallback(() => {
		stopRecording()
		if (streamRef.current) {
			streamRef.current.getTracks().forEach((track) => track.stop())
		}
		if (audioContextRef.current) {
			audioContextRef.current.close()
		}
		onCancel()
	}, [stopRecording, onCancel])

	/**
	 * Envía la grabación al endpoint Whisper y devuelve el texto.
	 */
	const handleSend = useCallback(async () => {
		const recorder = mediaRecorderRef.current
		if (!recorder) return

		// Si está grabando, detener primero
		if (recorder.state === "recording") {
			recorder.stop()
		}

		setState("transcribing")

		// Esperar a que se genere el último chunk
		const onStop = () => {
			const blob = new Blob(audioChunksRef.current, {
				type: recorder.mimeType || "audio/webm",
			})

			if (blob.size < 1000) {
				// Demasiado corto — probablemente sin audio
				onCancel()
				return
			}

			const formData = new FormData()
			formData.append("file", blob, "recording.webm")
			formData.append("model", "whisper-1")
			formData.append("language", "es")

			fetch(whisperUrl, {
				method: "POST",
				body: formData,
			})
				.then((res) => {
					if (!res.ok) {
						throw new Error(`Whisper API error: ${res.status}`)
					}
					return res.json()
				})
				.then((data) => {
					const text = data?.text?.trim()
					if (text) {
						onComplete(text)
					} else {
						onCancel()
					}
				})
				.catch((err) => {
					console.error("Voz: error en transcripción", err)
					onCancel()
				})
				.finally(() => {
					if (streamRef.current) {
						streamRef.current.getTracks().forEach((track) => track.stop())
					}
					if (audioContextRef.current) {
						audioContextRef.current.close()
					}
				})
		}

		recorder.onstop = onStop
	}, [whisperUrl, onComplete, onCancel])

	/**
	 * Formatea el tiempo transcurrido como MM:SS.
	 */
	const formatTime = (seconds: number): string => {
		const m = Math.floor(seconds / 60)
		const s = seconds % 60
		return `${m.toString().padStart(1, "0")}:${s.toString().padStart(2, "0")}`
	}

	const isTranscribing = state === "transcribing"

	return (
		<div className="flex items-center gap-2 w-full px-3 py-2 rounded-xl bg-[color-mix(in_srgb,var(--vscode-input-background)_88%,var(--vscode-foreground))]">
			{/* X — Cancelar */}
			<StandardTooltip content={t("chat:voice.cancel")}>
				<button
					aria-label={t("chat:voice.cancel")}
					onClick={handleCancel}
					disabled={isTranscribing}
					className={cn(
						"relative inline-flex items-center justify-center shrink-0",
						"bg-transparent border-none p-1",
						"rounded-md min-w-[28px] min-h-[28px]",
						"text-vscode-descriptionForeground hover:text-vscode-foreground",
						"transition-all duration-150",
						"hover:bg-[rgba(255,255,255,0.06)]",
						"focus:outline-none focus-visible:ring-1 focus-visible:ring-vscode-focusBorder",
						"active:bg-[rgba(255,255,255,0.1)]",
						"cursor-pointer",
						isTranscribing && "opacity-40 cursor-not-allowed pointer-events-none",
					)}>
					<X className="w-4 h-4" />
				</button>
			</StandardTooltip>

			{/* Waveform — canvas animado */}
			<div className="flex-1 h-10 flex items-center justify-center min-w-0 relative">
				{isTranscribing ? (
					<div className="flex items-center gap-2 text-vscode-descriptionForeground text-sm">
						<Loader2 className="w-4 h-4 animate-spin" />
						<AnimatedEllipsis text={t("chat:voice.transcribing")} className="truncate" />
					</div>
				) : state === "error" ? (
					<div className="flex items-center gap-2 text-vscode-errorForeground text-sm truncate">
						<span className="truncate">{errorMsg}</span>
					</div>
				) : (
					<React.Fragment>
						<canvas
							ref={canvasRef}
							className="w-full h-full"
							style={{ minWidth: 0 }}
						/>
						<span className="absolute top-0 right-0 text-vscode-descriptionForeground text-xs font-mono tabular-nums select-none">
							{formatTime(elapsed)}
						</span>
					</React.Fragment>
				)}
			</div>

			{/* Stop — Detener grabación */}
			{state === "recording" && (
				<StandardTooltip content={t("chat:voice.stop")}>
					<button
						aria-label={t("chat:voice.stop")}
						onClick={stopRecording}
						className={cn(
							"relative inline-flex items-center justify-center shrink-0",
							"bg-transparent border-none p-1",
							"rounded-md min-w-[28px] min-h-[28px]",
							"text-vscode-descriptionForeground hover:text-vscode-foreground",
							"transition-all duration-150",
							"hover:bg-[rgba(255,255,255,0.06)]",
							"focus:outline-none focus-visible:ring-1 focus-visible:ring-vscode-focusBorder",
							"active:bg-[rgba(255,255,255,0.1)]",
							"cursor-pointer",
						)}>
						<Square className="w-3.5 h-3.5 fill-current" />
					</button>
				</StandardTooltip>
			)}

			{/* Send — Enviar al Whisper (oculto en estado de error) */}
			{state !== "error" && (
			<StandardTooltip content={t("chat:voice.send")}>
				<button
					aria-label={t("chat:voice.send")}
					onClick={handleSend}
					disabled={isTranscribing}
					className={cn(
						"relative inline-flex items-center justify-center shrink-0",
						"bg-[var(--rencode-btn-primary-bg)] border-none",
						"rounded-full min-w-[32px] min-h-[32px] w-8 h-8",
						"text-[var(--rencode-btn-primary-fg)]",
						"transition-all duration-150",
						"hover:bg-[var(--rencode-btn-primary-hover)]",
						"focus:outline-none focus-visible:ring-2 focus-visible:ring-vscode-focusBorder",
						"active:bg-[var(--rencode-btn-primary-active)]",
						"cursor-pointer",
						isTranscribing && "opacity-50 cursor-not-allowed pointer-events-none",
					)}>
					<ArrowUp className="w-4 h-4" />
				</button>
			</StandardTooltip>
			)}
		</div>
	)
}
