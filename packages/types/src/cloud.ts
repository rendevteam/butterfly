import { z } from "zod"

/**
 * Organization allow-list configuration.
 * Without cloud, this is always ORGANIZATION_ALLOW_ALL (all providers permitted).
 */
export const organizationAllowListSchema = z.object({
	allowAll: z.boolean().default(true),
	providers: z.record(
		z.string(),
		z.object({ allowAll: z.boolean().default(true), models: z.array(z.string()).optional() }),
	),
})

export type OrganizationAllowList = z.infer<typeof organizationAllowListSchema>

export const ORGANIZATION_ALLOW_ALL: OrganizationAllowList = {
	allowAll: true,
	providers: {},
}

/**
 * Cloud user info (C11.02: cloud removed).
 * Kept as a minimal optional type so the webview can render org context labels
 * without the cloud service. Always null/undefined in non-cloud builds.
 */
export interface CloudUserInfo {
	name?: string
	email?: string
	image?: string
	organizationName?: string
	organizationId?: string
}

/**
 * Minimal organization membership type (cloud removed in C11.02).
 * Always empty in non-cloud builds.
 */
export interface CloudOrganizationMembership {
	id: string
	name: string
	role: string
}
