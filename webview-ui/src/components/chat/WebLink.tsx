import React from "react"

import { cn } from "@/lib/utils"

interface WebLinkProps {
	url: string
	className?: string
	children?: React.ReactNode
}

/**
 * C36.03 (2026-12-25): address visited by the agent, opened in the browser on click.
 * The address is written by the model: anything other than https is shown as plain text.
 *
 * VS Code opens the links of a webview from a click listener on the document: never stop the
 * propagation of the click here or in a parent. Rows that react to clicks must ignore links.
 */
export const WebLink = ({ url, className, children }: WebLinkProps) => {
	if (!/^https:\/\/\S+$/i.test(url)) {
		return <span className={className}>{children ?? url}</span>
	}
	return (
		<a
			href={url}
			title={url}
			target="_blank"
			rel="noopener noreferrer"
			className={cn("cursor-pointer hover:underline focus-visible:underline", className)}>
			{children ?? url}
		</a>
	)
}
