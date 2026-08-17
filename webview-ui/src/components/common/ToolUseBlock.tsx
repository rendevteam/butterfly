import { cn } from "@/lib/utils"

export const ToolUseBlock = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
	<div
		/* C8.04f (2026-08-17): padding reducido (p-1.5) + radius sutil (rounded-sm) para apilamiento limpio */
		className={cn("overflow-hidden rounded-sm p-1.5 cursor-pointer bg-vscode-editor-background", className)}
		{...props}
	/>
)

export const ToolUseBlockHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
	<div
		className={cn("flex font-mono items-center select-none text-sm text-vscode-descriptionForeground", className)}
		{...props}
	/>
)
