import { afterEach, beforeEach, describe, expect, it, vi } from "vitest
import * as vscode from "vscode

import {
	clearRENCODEToken,
	clearRENCODEUserInfo,
	disconnectRENCODE,
	getCachedRENCODEToken,
	getCachedRENCODEUserInfo,
	getRENCODEBaseUrl,
	handleAuthCallback,
	initRENCODEAuth,
	resolveRencodeGatewaySessionToken,
	setRENCODEToken,
	setRENCODEUserInfo,
	verifyRENCODEToken,
} from "../rencode-auth

vi.mock("vscode", () => ({
	workspace: {
		getConfiguration: vi.fn(() => ({
			get: vi.fn((key: string, defaultValue?: string) => defaultValue),
		})),
	},
	window: {
		showErrorMessage: vi.fn(),
		showInformationMessage: vi.fn(),
	},
}))

vi.mock("../i18n", () => ({
	t: vi.fn((key: string) => key),
}))

const mockFetch = vi.fn()
global.fetch = mockFetch as any

describe("rencode-auth", () => {
	let mockSecrets: any
	let mockContext: any

	beforeEach(() => {
		vi.clearAllMocks()
		mockFetch.mockReset()

		const secretStore: Record<string, string> = {}
		mockSecrets = {
			get: vi.fn(async (key: string) => secretStore[key]),
			store: vi.fn(async (key: string, value: string) => {
				secretStore[key] = value
			}),
			delete: vi.fn(async (key: string) => {
				delete secretStore[key]
			}),
			onDidChange: vi.fn(() => ({ dispose: vi.fn() })),
		}

		mockContext = {
			secrets: mockSecrets,
		}
	})

	afterEach(async () => {
		await clearRENCODEToken()
		await clearRENCODEUserInfo()
		vi.restoreAllMocks()
	})

	describe("getCachedRENCODEToken", () => {
		it("returns an empty string when no token is set", async () => {
			await clearRENCODEToken()

			expect(getCachedRENCODEToken()).toBe("")
		})

		it("preloads the cached token during initialization", async () => {
			await mockSecrets.store("rencode-session-token", "zoo_ext_cached_token")
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: async () => ({ valid: true }),
			})

			await initRENCODEAuth(mockContext)
			await Promise.resolve()

			expect(getCachedRENCODEToken()).toBe("zoo_ext_cached_token")
		})
	})

	describe("initRENCODEAuth", () => {
		it("clears stored user info and token when the cached token is invalid", async () => {
			await mockSecrets.store("rencode-session-token", "zoo_ext_stale_token")
			await mockSecrets.store("rencode-user-name", "Jane Doe")
			await mockSecrets.store("rencode-user-email", "jane@example.com")
			await mockSecrets.store("rencode-user-image", "https://example.com/avatar.png")
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: async () => ({ valid: false }),
			})

			await initRENCODEAuth(mockContext)

			// Both token and user info should be cleared on a definitive invalid response
			expect(getCachedRENCODEToken()).toBe("")
			expect(getCachedRENCODEUserInfo()).toEqual({
				name: undefined,
				email: undefined,
				image: undefined,
			})
		})

		it("clears stored user info and token when backend returns HTTP error (invalid token)", async () => {
			await mockSecrets.store("rencode-session-token", "zoo_ext_stale_token")
			await mockSecrets.store("rencode-user-name", "Jane Doe")
			await mockSecrets.store("rencode-user-email", "jane@example.com")
			mockFetch.mockResolvedValueOnce({
				ok: false,
				status: 401,
				statusText: "Unauthorized",
			})

			await initRENCODEAuth(mockContext)

			expect(getCachedRENCODEToken()).toBe("")
			expect(getCachedRENCODEUserInfo()).toEqual({
				name: undefined,
				email: undefined,
				image: undefined,
			})
		})

		it("preserves token and user info when the backend is temporarily unreachable", async () => {
			await mockSecrets.store("rencode-session-token", "zoo_ext_valid_token")
			await mockSecrets.store("rencode-user-name", "Jane Doe")
			await mockSecrets.store("rencode-user-email", "jane@example.com")
			// Simulate a network error during verification
			mockFetch.mockRejectedValueOnce(new Error("Network error"))

			await initRENCODEAuth(mockContext)

			expect(getCachedRENCODEToken()).toBe("zoo_ext_valid_token")
			expect(getCachedRENCODEUserInfo().name).toBe("Jane Doe")
		})

		it("preserves token and user info when verify returns 5xx (transient backend error)", async () => {
			await mockSecrets.store("rencode-session-token", "zoo_ext_valid_token")
			await mockSecrets.store("rencode-user-name", "Jane Doe")
			await mockSecrets.store("rencode-user-email", "jane@example.com")
			mockFetch.mockResolvedValueOnce({
				ok: false,
				status: 503,
				statusText: "Service Unavailable",
			})

			await initRENCODEAuth(mockContext)

			expect(getCachedRENCODEToken()).toBe("zoo_ext_valid_token")
			expect(getCachedRENCODEUserInfo().name).toBe("Jane Doe")
		})
	})

	describe("clearRENCODEToken", () => {
		it("clears the cached token", async () => {
			await initRENCODEAuth(mockContext)
			await setRENCODEToken("zoo_ext_test_token")

			await clearRENCODEToken()

			expect(getCachedRENCODEToken()).toBe("")
		})
	})

	describe("getRENCODEBaseUrl", () => {
		it("returns the default URL when ZOO_CODE_BASE_URL is not set", () => {
			const originalEnv = process.env.ZOO_CODE_BASE_URL
			delete process.env.ZOO_CODE_BASE_URL

			expect(getRENCODEBaseUrl()).toBe("https://www.rencode.dev")

			if (originalEnv) {
				process.env.ZOO_CODE_BASE_URL = originalEnv
			}
		})

		it("respects ZOO_CODE_BASE_URL", () => {
			const originalEnv = process.env.ZOO_CODE_BASE_URL
			process.env.ZOO_CODE_BASE_URL = "https://staging.rencode.dev

			expect(getRENCODEBaseUrl()).toBe("https://staging.rencode.dev")

			if (originalEnv) {
				process.env.ZOO_CODE_BASE_URL = originalEnv
			} else {
				delete process.env.ZOO_CODE_BASE_URL
			}
		})
	})

	describe("handleAuthCallback", () => {
		it("does not persist a token when backend verification fails", async () => {
			await initRENCODEAuth(mockContext)
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: async () => ({ valid: false }),
			})

			const success = await handleAuthCallback("zoo_ext_fake_token")

			expect(success).toBe(false)
			expect(getCachedRENCODEToken()).toBe("")
			expect(mockSecrets.store).not.toHaveBeenCalledWith("rencode-session-token", "zoo_ext_fake_token")
		})

		it("persists a token only after backend verification succeeds", async () => {
			await initRENCODEAuth(mockContext)
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: async () => ({ valid: true }),
			})

			const success = await handleAuthCallback("zoo_ext_real_token")

			expect(success).toBe(true)
			expect(getCachedRENCODEToken()).toBe("zoo_ext_real_token")
			expect(mockSecrets.store).toHaveBeenCalledWith("rencode-session-token", "zoo_ext_real_token")
		})
	})

	describe("verifyRENCODEToken", () => {
		it("returns 'valid' when the backend confirms the token", async () => {
			await initRENCODEAuth(mockContext)
			await setRENCODEToken("zoo_ext_valid_token")
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: async () => ({ valid: true }),
			})

			expect(await verifyRENCODEToken()).toBe("valid")
			// Token should NOT be cleared — no side effects
			expect(getCachedRENCODEToken()).toBe("zoo_ext_valid_token")
		})

		it("returns 'invalid' when the backend reports valid: false", async () => {
			await initRENCODEAuth(mockContext)
			await setRENCODEToken("zoo_ext_invalid_token")
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: async () => ({ valid: false }),
			})

			expect(await verifyRENCODEToken()).toBe("invalid")
			// No side effects — caller decides what to do
			expect(getCachedRENCODEToken()).toBe("zoo_ext_invalid_token")
		})

		it("returns 'invalid' when the backend returns 4xx", async () => {
			await initRENCODEAuth(mockContext)
			await setRENCODEToken("zoo_ext_invalid_token")
			mockFetch.mockResolvedValueOnce({
				ok: false,
				status: 401,
				statusText: "Unauthorized",
			})

			expect(await verifyRENCODEToken()).toBe("invalid")
		})

		it("returns 'unreachable' when the backend returns 5xx (transient)", async () => {
			await initRENCODEAuth(mockContext)
			await setRENCODEToken("zoo_ext_token")
			mockFetch.mockResolvedValueOnce({
				ok: false,
				status: 503,
				statusText: "Service Unavailable",
			})

			expect(await verifyRENCODEToken()).toBe("unreachable")
			expect(getCachedRENCODEToken()).toBe("zoo_ext_token")
		})

		it("returns 'unreachable' when a network error occurs", async () => {
			await initRENCODEAuth(mockContext)
			await setRENCODEToken("zoo_ext_token")
			mockFetch.mockRejectedValueOnce(new Error("Network error"))

			expect(await verifyRENCODEToken()).toBe("unreachable")
			// Token must NOT be cleared on network error
			expect(getCachedRENCODEToken()).toBe("zoo_ext_token")
		})

		it("returns 'invalid' when no token is stored", async () => {
			await initRENCODEAuth(mockContext)

			expect(await verifyRENCODEToken()).toBe("invalid")
		})
	})

	describe("setRENCODEUserInfo", () => {
		it("clears email when passed null", async () => {
			await initRENCODEAuth(mockContext)
			await setRENCODEUserInfo({
				name: "Jane Doe",
				email: "jane@example.com",
				image: "https://example.com/avatar.png",
			})

			// Verify email is set
			expect(getCachedRENCODEUserInfo().email).toBe("jane@example.com")

			// Clear email with null
			await setRENCODEUserInfo({ email: null })

			// Email should be cleared, but other fields should remain
			const info = getCachedRENCODEUserInfo()
			expect(info.email).toBeUndefined()
			expect(info.name).toBe("Jane Doe")
			expect(info.image).toBe("https://example.com/avatar.png")
		})

		it("does not clear email when passed undefined", async () => {
			await initRENCODEAuth(mockContext)
			await setRENCODEUserInfo({
				name: "Jane Doe",
				email: "jane@example.com",
				image: "https://example.com/avatar.png",
			})

			// Pass undefined for email - should preserve existing value
			await setRENCODEUserInfo({ name: "John Doe", email: undefined })

			const info = getCachedRENCODEUserInfo()
			expect(info.email).toBe("jane@example.com")
			expect(info.name).toBe("John Doe")
		})
	})

	describe("resolveRencodeGatewaySessionToken", () => {
		it("prefers the cached token over a profile token", async () => {
			await initRENCODEAuth(mockContext)
			await setRENCODEToken("zoo_ext_cached")

			expect(resolveRencodeGatewaySessionToken("zoo_ext_profile")).toBe("zoo_ext_cached")
		})

		it("ignores profile tokens after an explicit sign-out clear", async () => {
			await initRENCODEAuth(mockContext)
			await setRENCODEToken("zoo_ext_cached")
			await clearRENCODEToken()

			expect(resolveRencodeGatewaySessionToken("zoo_ext_stale_profile")).toBeUndefined()
		})

		it("falls back to the profile token when the cache is empty and not cleared", async () => {
			await initRENCODEAuth(mockContext)

			expect(resolveRencodeGatewaySessionToken("zoo_ext_profile")).toBe("zoo_ext_profile")
		})
	})

	describe("disconnectRENCODE", () => {
		it("revokes the current token and clears cached auth state", async () => {
			await initRENCODEAuth(mockContext)
			await setRENCODEToken("zoo_ext_real_token")
			await setRENCODEUserInfo({
				name: "Jane Doe",
				email: "jane@example.com",
				image: "https://example.com/avatar.png",
			})
			mockFetch.mockResolvedValueOnce({ ok: true })

			await disconnectRENCODE()

			expect(mockFetch).toHaveBeenCalledWith(
				expect.stringContaining("/api/extension/auth/revoke"),
				expect.objectContaining({
					method: "POST",
					headers: { Authorization: "Bearer zoo_ext_real_token" },
				}),
			)
			expect(getCachedRENCODEToken()).toBe("")
			expect(getCachedRENCODEUserInfo()).toEqual({
				name: undefined,
				email: undefined,
				image: undefined,
			})
		})
	})
})
