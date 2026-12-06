import { afterEach, describe, expect, test } from "bun:test"
import query from "../../../_frontend/src/lib/client/call"

const originalFetch = globalThis.fetch

afterEach(() => {
    globalThis.fetch = originalFetch
})

describe("RPC client query()", () => {
    test("sends POST /api/rpc with endpoint and payload and parses JSON response", async () => {
        let capturedUrl: any
        let capturedInit: any

        globalThis.fetch = (async (url: any, init: any) => {
            capturedUrl = url
            capturedInit = init
            return new Response(JSON.stringify({ ok: true, count: 3 }), {
                status: 200
            })
        }) as any

        const result = await query("tags" as any, { clusterId: 1 } as any)

        expect(capturedUrl).toBe("/api/rpc")
        expect(capturedInit.method).toBe("POST")
        expect(JSON.parse(capturedInit.body)).toEqual({
            endpoint: "tags",
            d: { clusterId: 1 }
        })
        expect(result).toEqual({ ok: true, count: 3 })
    })

    test("returns null when response body is empty", async () => {
        globalThis.fetch = (async () => new Response("", { status: 200 })) as any

        const result = await query("tags" as any, {} as any)

        expect(result).toBeNull()
    })

    test("throws when response is not ok", async () => {
        globalThis.fetch = (async () =>
            new Response("Internal Server Error", { status: 500 })) as any

        await expect(query("tags" as any, {} as any)).rejects.toThrow(
            "Failed to fetch"
        )
    })
})
