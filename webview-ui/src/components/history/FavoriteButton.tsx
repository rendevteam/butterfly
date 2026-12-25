import { useCallback } from "react"

import { Heart } from "lucide-react"
import { Button, StandardTooltip } from "@/components/ui"
import { useAppTranslation } from "@/i18n/TranslationContext"
import { vscode } from "@/utils/vscode"

// Iteration 28 (2025-08-10): Favorite toggle button for task conversations
type FavoriteButtonProps = {
	itemId: string
	isFavorite: boolean
}

export const FavoriteButton = ({ itemId, isFavorite }: FavoriteButtonProps) => {
	const { t } = useAppTranslation()

	const handleToggle = useCallback(
		(e: React.MouseEvent) => {
			e.stopPropagation()
			vscode.postMessage({ type: "toggleFavorite", text: itemId })
		},
		[itemId],
	)

	return (
		<StandardTooltip content={isFavorite ? t("history:removeFromFavorites") : t("history:addToFavorites")}>
			<Button
				variant="ghost"
				size="icon"
				data-testid="favorite-button"
				onClick={handleToggle}
				className="group-hover:opacity-100 opacity-50 transition-opacity"
				style={isFavorite ? { color: "var(--rencode-color-favorite)" } : undefined}>
				<Heart
					className="scale-80"
					fill={isFavorite ? "currentColor" : "none"}
				/>
			</Button>
		</StandardTooltip>
	)
}
