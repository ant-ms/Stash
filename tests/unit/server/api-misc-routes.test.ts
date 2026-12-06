import { beforeEach, describe, expect, mock, test } from "bun:test"

import { createJsonRequest, mockPrisma, resetAllMocks } from "./_mocks"

const mockEnv: Record<string, string | undefined> = {
    OPENROUTER_API_KEY: "test-key",
    RENAME_AI_MODEL: "openai/gpt-4o-mini"
}

const mockChat = mock((model: string) => ({ provider: "openrouter", model }))
const mockCreateOpenRouter = mock(() => ({ chat: mockChat }))
const mockGenerateText = mock(async () => ({ text: "Suggested Name" }))

mock.module("$env/dynamic/private", () => ({
    env: mockEnv
}))

mock.module("@openrouter/ai-sdk-provider", () => ({
    createOpenRouter: mockCreateOpenRouter,
    openrouter: mock((model: string) => ({ provider: "openrouter", model }))
}))

mock.module("ai", () => ({
    generateText: mockGenerateText,
    generateObject: mock()
}))

const { PATCH: tagPATCH } = await import(
    "../../../_frontend/src/routes/api/tags/[id]/+server"
)
const { GET: iconsGET, POST: iconsPOST } = await import(
    "../../../_frontend/src/routes/api/icons/+server"
)
const { PATCH: iconPATCH, DELETE: iconDELETE } = await import(
    "../../../_frontend/src/routes/api/icons/[id]/+server"
)
const { POST: groupTogetherPOST } = await import(
    "../../../_frontend/src/routes/api/group-together/+server"
)
const { GET: groupTogetherIdGET, PUT: groupTogetherIdPUT } = await import(
    "../../../_frontend/src/routes/api/group-together/[id]/+server"
)
const { POST: aiPromptPOST } = await import(
    "../../../_frontend/src/routes/api/ai/prompt/+server"
)

describe("api/tags, api/icons, api/group-together, api/ai/prompt", () => {
    beforeEach(() => {
        resetAllMocks()
        mockChat.mockClear()
        mockCreateOpenRouter.mockClear()
        mockGenerateText.mockReset()
        mockGenerateText.mockResolvedValue({ text: "Suggested Name" })
        mockEnv.OPENROUTER_API_KEY = "test-key"
        mockEnv.RENAME_AI_MODEL = "openai/gpt-4o-mini"
    })

    describe("tags/[id]/+server.ts", () => {
        test("throws 400 when no fields are provided", async () => {
            await expect(
                tagPATCH({
                    params: { id: "5" },
                    request: createJsonRequest({})
                } as any)
            ).rejects.toThrow("Invalid or missing field(s)")
        })

        test("validates boolean fields and updates icon, collapsed, hidden", async () => {
            await expect(
                tagPATCH({
                    params: { id: "5" },
                    request: createJsonRequest({ collapsed: "yes" })
                } as any)
            ).rejects.toThrow("Collapsed can only be true or false")

            await expect(
                tagPATCH({
                    params: { id: "5" },
                    request: createJsonRequest({ hidden: "no" })
                } as any)
            ).rejects.toThrow("Hidden can only be true or false")

            const res = await tagPATCH({
                params: { id: "5" },
                request: createJsonRequest({
                    icon: "star",
                    collapsed: true,
                    hidden: false
                })
            } as any)

            expect(res.status).toBe(200)
            expect(mockPrisma.tags.update).toHaveBeenCalledTimes(3)
        })
    })

    describe("icons/+server.ts & icons/[id]/+server.ts", () => {
        test("GET returns all custom icons", async () => {
            mockPrisma.customIcon.findMany.mockResolvedValueOnce([
                { id: 1, name: "star", svgData: "<svg/>" }
            ])
            const res = await iconsGET({} as any)
            expect(res.status).toBe(200)
            expect(await res.json()).toEqual([
                { id: 1, name: "star", svgData: "<svg/>" }
            ])
        })

        test("POST validates name/svgData and creates icon", async () => {
            const bad = await iconsPOST({
                request: createJsonRequest({ name: "star" })
            } as any)
            expect(bad.status).toBe(400)

            const ok = await iconsPOST({
                request: createJsonRequest({ name: "star", svgData: "<svg/>" })
            } as any)
            expect(ok.status).toBe(200)
            expect(await ok.json()).toEqual({
                id: 1,
                name: "star",
                svgData: "<svg/>"
            })
        })

        test("PATCH updates icon and DELETE removes icon with 204", async () => {
            const patched = await iconPATCH({
                params: { id: "7" },
                request: createJsonRequest({ name: "moon", svgData: "<svg/>" })
            } as any)
            expect(patched.status).toBe(200)
            expect(mockPrisma.customIcon.update).toHaveBeenCalledWith({
                where: { id: 7 },
                data: { name: "moon", svgData: "<svg/>" }
            })

            const deleted = await iconDELETE({ params: { id: "7" } } as any)
            expect(deleted.status).toBe(204)
            expect(mockPrisma.customIcon.delete).toHaveBeenCalledWith({
                where: { id: 7 }
            })
        })
    })

    describe("group-together/+server.ts & group-together/[id]/+server.ts", () => {
        test("POST creates groupedIntoNames connecting matching media", async () => {
            mockPrisma.media.findMany.mockResolvedValueOnce([
                { id: "m1" },
                { id: "m2" }
            ])
            const res = await groupTogetherPOST({
                request: createJsonRequest(["m1", "m2"])
            } as any)

            expect(res.status).toBe(200)
            expect(mockPrisma.groupedIntoNames.create).toHaveBeenCalledWith({
                data: {
                    name: "m1",
                    Media: { connect: [{ id: "m1" }, { id: "m2" }] }
                }
            })
        })

        test("GET returns group name or Unknown fallback, PUT updates name", async () => {
            mockPrisma.groupedIntoNames.findFirst.mockResolvedValueOnce(null)
            const unknownRes = await groupTogetherIdGET({
                params: { id: "9" }
            } as any)
            expect(await unknownRes.text()).toBe("Unknown")

            mockPrisma.groupedIntoNames.findFirst.mockResolvedValueOnce({
                id: 9,
                name: "Set A"
            })
            const foundRes = await groupTogetherIdGET({
                params: { id: "9" }
            } as any)
            expect(await foundRes.text()).toBe("Set A")

            const putRes = await groupTogetherIdPUT({
                params: { id: "9" },
                request: createJsonRequest({ name: "Set B" })
            } as any)
            expect(putRes.status).toBe(200)
            expect(mockPrisma.groupedIntoNames.update).toHaveBeenCalledWith({
                where: { id: 9 },
                data: { name: "Set B" }
            })
        })
    })

    describe("ai/prompt/+server.ts", () => {
        test("throws 400 when prompt is missing", async () => {
            await expect(
                aiPromptPOST({
                    request: createJsonRequest({})
                } as any)
            ).rejects.toThrow()
        })

        test("uses env default model or explicit model and returns generated text", async () => {
            const res = await aiPromptPOST({
                request: createJsonRequest({ prompt: "Name this clip" })
            } as any)

            expect(res.status).toBe(200)
            expect(await res.text()).toBe("Suggested Name")
            expect(mockCreateOpenRouter).toHaveBeenCalledWith({
                apiKey: "test-key"
            })
            expect(mockChat).toHaveBeenCalledWith("openai/gpt-4o-mini")

            await aiPromptPOST({
                request: createJsonRequest({
                    prompt: "Hi",
                    model: "anthropic/claude-3.5-sonnet"
                })
            } as any)
            expect(mockChat).toHaveBeenCalledWith("anthropic/claude-3.5-sonnet")
        })
    })
})
