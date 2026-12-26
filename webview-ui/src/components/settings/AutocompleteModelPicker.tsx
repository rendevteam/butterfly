import { useCallback, useEffect, useRef, useState } from "react"
import { useDebounce } from "react-use"
import { Trans } from "react-i18next"
import { VSCodeLink } from "@vscode/webview-ui-toolkit/react"
import { Check, ChevronsUpDown, X } from "lucide-react"

import { useAppTranslation } from "@/i18n/TranslationContext"
import { useEscapeKey } from "@src/hooks/useEscapeKey"
import { vscode } from "@src/utils/vscode"
import { cn } from "@src/lib/utils"
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	Popover,
	PopoverContent,
	PopoverTrigger,
	Button,
} from "@src/components/ui"
import { AnimatedEllipsis } from "@src/components/chat/AnimatedEllipsis"

type AutocompleteModelPickerProps = {
	/** Modelo actualmente guardado. */
	modelId: string
	/** Se llama al usuario elegir (o escribir) un modelo. */
	onModelChange: (modelId: string) => void
	/** Base URL configurada (se consulta `{baseUrl}/models`). */
	baseUrl: string
	/** Clave API configurada. */
	apiKey: string
	/**
	 * Endpoint de listado de modelos explícito. Si se omite, se consulta
	 * `{baseUrl}/models`. (C12.01: ej. Ollama usa `{baseUrl}/api/tags`.)
	 */
	modelsUrl?: string
	/** Label del campo. Default: "Model". */
	label?: string
	/** Key i18n del hint inferior. Default: el hint del autocompletado. */
	hintKey?: string
}

/**
 * C7.01 (2026-08-16): Autocompletado — selector de modelo "inteligente".
 *
 * Al igual que la vista de Proveedores, no exige escribir el nombre a mano: al
 * abrir el desplegable (o cambiar URL/clave) pide a la extensión que liste los
 * modelos disponibles en `{baseUrl}/models` y los muestra buscables. Si el
 * endpoint no expone la lista (o no hay conexión) se permite entrada manual.
 */
export const AutocompleteModelPicker = ({
	modelId,
	onModelChange,
	baseUrl,
	apiKey,
	modelsUrl,
	label,
	hintKey,
}: AutocompleteModelPickerProps) => {
	const { t } = useAppTranslation()

	const [open, setOpen] = useState(false)
	const [models, setModels] = useState<string[]>([])
	const [loading, setLoading] = useState(false)
	const [searchValue, setSearchValue] = useState("")

	const searchInputRef = useRef<HTMLInputElement>(null)
	const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null)

	// Pide la lista de modelos a la extensión (que hace el fetch real).
	const requestModels = useCallback(() => {
		const trimmed = baseUrl.trim()
		if (!trimmed) {
			setModels([])
			return
		}
		setLoading(true)
		vscode.postMessage({
			type: "requestAutocompleteModels",
			values: { baseUrl: trimmed, apiKey, modelsUrl },
		})
	}, [baseUrl, apiKey, modelsUrl])

	// Recibe la lista respondida por la extensión.
	useEffect(() => {
		const onMessage = (event: MessageEvent) => {
			const message: any = event.data
			if (message?.type === "autocompleteModels") {
				setModels(message.autocompleteModels ?? [])
				setLoading(false)
			}
		}
		window.addEventListener("message", onMessage)
		return () => window.removeEventListener("message", onMessage)
	}, [])

	// Carga al abrir.
	useEffect(() => {
		if (open) {
			requestModels()
		}
	}, [open, requestModels])

	// Recarga (con debounce) cuando cambia la URL, la clave o el endpoint de listado.
	useDebounce(
		() => {
			if (open) {
				requestModels()
			}
		},
		400,
		[baseUrl, apiKey, modelsUrl, open],
	)

	const onSelect = useCallback(
		(selectedModelId: string) => {
			if (!selectedModelId) {
				return
			}
			setOpen(false)
			onModelChange(selectedModelId)
			if (closeTimeoutRef.current) {
				clearTimeout(closeTimeoutRef.current)
			}
			closeTimeoutRef.current = setTimeout(() => setSearchValue(""), 100)
		},
		[onModelChange],
	)

	const onOpenChange = useCallback((nextOpen: boolean) => {
		setOpen(nextOpen)
		if (!nextOpen) {
			if (closeTimeoutRef.current) {
				clearTimeout(closeTimeoutRef.current)
			}
			closeTimeoutRef.current = setTimeout(() => setSearchValue(""), 100)
		}
	}, [])

	const onClearSearch = useCallback(() => {
		setSearchValue("")
		searchInputRef.current?.focus()
	}, [])

	useEscapeKey(open, () => setOpen(false))

	// Modelo seleccionado no está en la lista (endpoint cambió / entrada manual)
	// → se incluye de todos modos para que el usuario vea qué tiene guardado.
	const displayModels = models.includes(modelId) ? models : modelId ? [modelId, ...models] : models

	const showCustomEntry = searchValue.trim().length > 0 && !displayModels.includes(searchValue.trim())

	return (
		<div>
			<label className="block font-medium mb-1">{label ?? t("settings:modelPicker.label")}</label>
			<Popover open={open} onOpenChange={onOpenChange}>
				<PopoverTrigger asChild>
					<Button
						variant="combobox"
						role="combobox"
						aria-expanded={open}
						className="w-full justify-between"
						data-testid="autocomplete-model-picker-button">
						<div className="truncate">{modelId || t("settings:common.select")}</div>
						<ChevronsUpDown className="opacity-50" />
					</Button>
				</PopoverTrigger>
				<PopoverContent className="p-0 w-[var(--radix-popover-trigger-width)]">
					<Command>
						<div className="relative">
							<CommandInput
								ref={searchInputRef}
								value={searchValue}
								onValueChange={setSearchValue}
								placeholder={t("settings:modelPicker.searchPlaceholder")}
								className="h-9 mr-4"
								data-testid="autocomplete-model-input"
							/>
							{searchValue.length > 0 && (
								<div className="absolute right-2 top-0 bottom-0 flex items-center justify-center">
									<X
										className="text-vscode-input-foreground opacity-50 hover:opacity-100 size-4 p-0.5 cursor-pointer"
										onClick={onClearSearch}
									/>
								</div>
							)}
						</div>
						<CommandList>
							<CommandEmpty>
								{searchValue ? (
									<div className="py-2 px-1 text-sm">
										{t("settings:modelPicker.noMatchFound")}
									</div>
								) : loading ? (
									<div className="py-2 px-1 text-sm text-vscode-descriptionForeground">
										<AnimatedEllipsis text={t("settings:autocomplete.model.loading")} />
									</div>
								) : (
									<div className="py-2 px-1 text-sm text-vscode-descriptionForeground">
										{t("settings:autocomplete.model.emptyList")}
									</div>
								)}
							</CommandEmpty>
							<CommandGroup>
								{displayModels.map((model) => (
									<CommandItem
										key={model}
										value={model}
										onSelect={onSelect}
										data-testid={`autocomplete-model-option-${model}`}>
										<span className="truncate" title={model}>
											{model}
										</span>
										<Check
											className={cn(
												"size-4 p-0.5 ml-auto",
												model === modelId ? "opacity-100" : "opacity-0",
											)}
										/>
									</CommandItem>
								))}
							</CommandGroup>
						</CommandList>
						{showCustomEntry && (
							<div className="p-1 border-t border-vscode-input-border">
								<CommandItem
									data-testid="autocomplete-use-custom-model"
									value={searchValue.trim()}
									onSelect={onSelect}>
									{t("settings:modelPicker.useCustomModel", { modelId: searchValue.trim() })}
								</CommandItem>
							</div>
						)}
					</Command>
				</PopoverContent>
			</Popover>
			<p className="text-xs text-vscode-descriptionForeground mt-1">
				<Trans
					i18nKey={hintKey ?? "settings:autocomplete.model.hint"}
					values={{ baseUrl }}
					components={{ baseUrl: <VSCodeLink href={baseUrl} className="text-xs" /> }}
				/>
			</p>
		</div>
	)
}
