import { beforeEach, describe, expect, test } from "bun:test"

import { createMockCookies, mockPrisma, resetAllMocks } from "./_mocks"

const { protectEndpoint } = await import(
    "../../../_frontend/src/lib/server/protect-endpoint"
)

describe("protectEndpoint", () => {
    beforeEach(() => {
        resetAllMocks()
    })

    test("queries clusters with cluster name and session token from cookies", async () => {
        const { cookies, get } = createMockCookies({ session: "tok-123" })

        await protectEndpoint("photos", cookies)

        expect(get).toHaveBeenCalledWith("session")
        expect(mockPrisma.clusters.findFirst).toHaveBeenCalledTimes(1)
        expect(mockPrisma.clusters.findFirst).toHaveBeenCalledWith({
            where: {
                name: "photos",
                credentials: {
                    some: {
                        Session: {
                            some: {
                                token: "tok-123"
                            }
                        }
                    }
                }
            }
        })
    })

    test("falls back to empty string when session cookie is missing", async () => {
        const { cookies } = createMockCookies()

        await protectEndpoint("videos", cookies)

        expect(mockPrisma.clusters.findFirst).toHaveBeenCalledWith({
            where: {
                name: "videos",
                credentials: {
                    some: {
                        Session: {
                            some: {
                                token: ""
                            }
                        }
                    }
                }
            }
        })
    })

    test("handles undefined cookies safely", async () => {
        await protectEndpoint("archive", undefined as any)

        expect(mockPrisma.clusters.findFirst).toHaveBeenCalledWith({
            where: {
                name: "archive",
                credentials: {
                    some: {
                        Session: {
                            some: {
                                token: ""
                            }
                        }
                    }
                }
            }
        })
    })
})
