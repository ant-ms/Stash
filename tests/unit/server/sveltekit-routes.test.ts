import { beforeEach, describe, expect, mock, test } from "bun:test"

import {
    createJsonRequest,
    createMockCookies,
    mockBcrypt,
    mockCreatePostUploadJobs,
    mockFs,
    mockPrisma,
    resetAllMocks
} from "./_mocks"

const mockRpcHandler = mock(async (d: any, cookies: any) => ({
    ok: true,
    echo: d,
    session: cookies?.get("session") ?? null
}))

mock.module("$lib/server/routes/_index", () => ({
    default: {
        ping: mockRpcHandler
    }
}))

const { POST: signinPOST } = await import(
    "../../../_frontend/src/routes/signin/+server"
)
const { POST: rpcPOST } = await import(
    "../../../_frontend/src/routes/api/rpc/+server"
)
const { DELETE: orphanedDELETE, POST: orphanedPOST } = await import(
    "../../../_frontend/src/routes/settings/orphaned/[filename]/+server"
)
const { GET: logoutGET } = await import(
    "../../../_frontend/src/routes/settings/credentials/logout/+server"
)

describe("signin/+server.ts", () => {
    beforeEach(() => {
        resetAllMocks()
        mockPrisma.credentials.findFirst.mockImplementation(async () => null)
    })

    test("returns 401 when user does not exist", async () => {
        const { cookies } = createMockCookies()
        const response = await signinPOST({
            request: createJsonRequest({ username: "nobody", password: "pw" }),
            cookies
        } as any)

        expect(response.status).toBe(401)
        expect(await response.text()).toBe("Invalid username or password")
        expect(mockPrisma.session.create).not.toHaveBeenCalled()
    })

    test("returns 401 when password hash does not match", async () => {
        mockPrisma.credentials.findFirst.mockImplementationOnce(async () => ({
            id: 7,
            username: "alice",
            salt: "salt-1",
            hash: "bcrypt:correct-password:salt-1"
        }))

        const { cookies } = createMockCookies()
        const response = await signinPOST({
            request: createJsonRequest({
                username: "alice",
                password: "wrong-password"
            }),
            cookies
        } as any)

        expect(response.status).toBe(401)
        expect(await response.text()).toBe("Invalid username or password")
        expect(mockBcrypt).toHaveBeenCalledWith({
            costFactor: 10,
            password: "wrong-password",
            salt: "salt-1"
        })
        expect(mockPrisma.session.create).not.toHaveBeenCalled()
    })

    test("creates session, rotates cookie, and returns 200 on valid credentials", async () => {
        mockPrisma.credentials.findFirst.mockImplementationOnce(async () => ({
            id: 9,
            username: "bob",
            salt: "salt-2",
            hash: "bcrypt:secret:salt-2"
        }))

        const mockC = createMockCookies({ session: "old-token" })

        const response = await signinPOST({
            request: createJsonRequest({ username: "bob", password: "secret" }),
            cookies: mockC.cookies
        } as any)

        expect(response.status).toBe(200)
        expect(mockPrisma.session.create).toHaveBeenCalledTimes(1)
        const createArgs = mockPrisma.session.create.mock.calls[0][0]
        expect(createArgs.data.credential).toEqual({ connect: { id: 9 } })
        expect(typeof createArgs.data.token).toBe("string")
        expect(createArgs.data.token.length).toBeGreaterThan(0)
        expect(mockC.delete).toHaveBeenCalledWith("session", { path: "/" })
        expect(mockC.set).toHaveBeenCalledWith(
            "session",
            createArgs.data.token,
            expect.objectContaining({ path: "/" })
        )
    })
})

describe("api/rpc/+server.ts", () => {
    beforeEach(() => {
        resetAllMocks()
        mockRpcHandler.mockClear()
    })

    test("dispatches matching endpoint and returns JSON result", async () => {
        const { cookies } = createMockCookies({ session: "abc" })
        const response = await rpcPOST({
            request: createJsonRequest({
                endpoint: "ping",
                d: { hello: "world" }
            }),
            cookies
        } as any)

        expect(response.status).toBe(200)
        expect(mockRpcHandler).toHaveBeenCalledWith({ hello: "world" }, cookies)
        expect(await response.json()).toEqual({
            ok: true,
            echo: { hello: "world" },
            session: "abc"
        })
    })

    test("returns 404 when endpoint is not found", async () => {
        const { cookies } = createMockCookies()
        const response = await rpcPOST({
            request: createJsonRequest({ endpoint: "doesNotExist", d: {} }),
            cookies
        } as any)

        expect(response.status).toBe(404)
        expect(await response.text()).toBe("Endpoint not found")
        expect(mockRpcHandler).not.toHaveBeenCalled()
    })
})

describe("settings/orphaned/[filename]/+server.ts", () => {
    beforeEach(() => {
        resetAllMocks()
        mockPrisma.media.findUnique.mockImplementation(async () => null)
    })

    test("POST returns 400 when filename or cluster is missing", async () => {
        const res1 = await orphanedPOST({
            params: { filename: "" },
            request: createJsonRequest({ cluster: 1 })
        } as any)
        expect(res1.status).toBe(400)
        expect(await res1.json()).toEqual({ error: "Missing parameters" })

        const res2 = await orphanedPOST({
            params: { filename: "photo.jpg" },
            request: createJsonRequest({ cluster: 0 })
        } as any)
        expect(res2.status).toBe(400)
        expect(mockPrisma.media.create).not.toHaveBeenCalled()
    })

    test("POST creates media entry and schedules post-upload jobs", async () => {
        const response = await orphanedPOST({
            params: { filename: "orphan.png" },
            request: createJsonRequest({ cluster: 3 })
        } as any)

        expect(response.status).toBe(200)
        expect(mockPrisma.media.create).toHaveBeenCalledTimes(1)
        const createArgs = mockPrisma.media.create.mock.calls[0][0]
        expect(createArgs.data.id).toBe("orphan.png")
        expect(createArgs.data.name).toBe("Unknown")
        expect(createArgs.data.type).toBe("image/png")
        expect(createArgs.data.cluster).toEqual({ connect: { id: 3 } })
        expect(mockCreatePostUploadJobs).toHaveBeenCalledWith(
            "orphan.png",
            "image/png"
        )
    })

    test("POST falls back to Unknown mime type for unrecognized extension", async () => {
        const response = await orphanedPOST({
            params: { filename: "mystery.unknownext123" },
            request: createJsonRequest({ cluster: 2 })
        } as any)

        expect(response.status).toBe(200)
        expect(mockCreatePostUploadJobs).toHaveBeenCalledWith(
            "mystery.unknownext123",
            "Unknown"
        )
    })

    test("DELETE returns 404 when media already exists in database", async () => {
        mockPrisma.media.findUnique.mockImplementationOnce(async () => ({
            id: "existing.jpg"
        }))

        const response = await orphanedDELETE({
            params: { filename: "existing.jpg" }
        } as any)

        expect(response.status).toBe(404)
        expect(await response.json()).toEqual({
            error: "Media found, won't delete"
        })
        expect(mockFs.rm).not.toHaveBeenCalled()
    })

    test("DELETE removes orphaned file and returns 204 when not in database", async () => {
        const response = await orphanedDELETE({
            params: { filename: "stale.mp4" }
        } as any)

        expect(response.status).toBe(204)
        expect(mockFs.rm).toHaveBeenCalledWith("./media/stale.mp4")
    })
})

describe("settings/credentials/logout/+server.ts", () => {
    test("deletes session cookie and redirects to login with 307", async () => {
        const { cookies, delete: del } = createMockCookies({
            session: "active-session"
        })

        const response = await logoutGET({ cookies } as any)

        expect(del).toHaveBeenCalledWith("session", { path: "/" })
        expect(response.status).toBe(307)
        expect(response.headers.get("location")).toBe(
            "/settings/credentials/login"
        )
    })
})
