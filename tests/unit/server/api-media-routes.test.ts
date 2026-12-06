import { beforeEach, describe, expect, test } from "bun:test"

import { createJsonRequest, mockFs, mockPrisma, resetAllMocks } from "./_mocks"

const { GET: downloadGET } = await import(
    "../../../_frontend/src/routes/api/media/[media]/download/+server"
)
const { PUT: favouritedPUT } = await import(
    "../../../_frontend/src/routes/api/media/[media]/favourited/+server"
)
const { GET: metadataReloadGET } = await import(
    "../../../_frontend/src/routes/api/media/[media]/metadata/reload/+server"
)
const { PUT: replacePUT } = await import(
    "../../../_frontend/src/routes/api/media/[media]/replace/+server"
)
const { PUT: specialFilterPUT } = await import(
    "../../../_frontend/src/routes/api/media/[media]/specialFilterAttribute/+server"
)
const { PUT: tagPUT, DELETE: tagDELETE } = await import(
    "../../../_frontend/src/routes/api/media/[media]/tag/[id]/+server"
)
const { GET: thumbnailGET, POST: thumbnailPOST } = await import(
    "../../../_frontend/src/routes/api/media/[media]/thumbnail/+server"
)
const { GET: thumbnailResetGET } = await import(
    "../../../_frontend/src/routes/api/media/[media]/thumbnail/reset/+server"
)

describe("api/media/[media]/*", () => {
    beforeEach(() => {
        resetAllMocks()
    })

    describe("download/+server.ts", () => {
        test("reads media file and returns attachment response with headers", async () => {
            mockPrisma.media.findUniqueOrThrow.mockResolvedValueOnce({
                id: "m1",
                name: "clip.mp4",
                type: "video/mp4"
            })
            mockFs.readFile.mockResolvedValueOnce(Buffer.from("video-bytes"))

            const res = await downloadGET({ params: { media: "m1" } } as any)

            expect(res.status).toBe(200)
            expect(res.headers.get("Content-Type")).toBe("video/mp4")
            expect(res.headers.get("Content-Disposition")).toBe(
                'attachment; filename="clip.mp4"'
            )
            expect(await res.text()).toBe("video-bytes")
            expect(mockFs.readFile).toHaveBeenCalledWith("./media/m1")
        })
    })

    describe("favourited/+server.ts", () => {
        test("updates favourited flag on media", async () => {
            const res = await favouritedPUT({
                params: { media: "m1" },
                request: createJsonRequest({ favourited: true })
            } as any)

            expect(res.status).toBe(200)
            expect(mockPrisma.media.update).toHaveBeenCalledWith({
                where: { id: "m1" },
                data: { favourited: true }
            })
        })
    })

    describe("metadata/reload/+server.ts", () => {
        test("returns 400 when media param is missing", async () => {
            const res = await metadataReloadGET({ params: { media: "" } } as any)
            expect(res.status).toBe(400)
            expect(mockPrisma.job.create).not.toHaveBeenCalled()
        })

        test("creates updateMediaMetadataFromFile job", async () => {
            const res = await metadataReloadGET({
                params: { media: "m2" }
            } as any)

            expect(res.status).toBe(200)
            expect(mockPrisma.job.create).toHaveBeenCalledWith({
                data: {
                    name: "updateMediaMetadataFromFile",
                    data: JSON.stringify({ id: "m2" })
                }
            })
        })
    })

    describe("replace/+server.ts", () => {
        test("renames old file and writes replacement file", async () => {
            const formData = new FormData()
            formData.set(
                "file",
                new File(["new-content"], "new.png", { type: "image/png" })
            )
            const req = new Request("http://localhost/api/media/m3/replace", {
                method: "PUT",
                body: formData
            })

            const res = await replacePUT({
                params: { media: "m3" },
                request: req
            } as any)

            expect(res.status).toBe(200)
            expect(mockFs.rename).toHaveBeenCalledTimes(1)
            expect(mockFs.rename.mock.calls[0][0]).toBe("./media/m3")
            expect(mockFs.writeFile).toHaveBeenCalledWith(
                "./media/m3",
                Buffer.from("new-content")
            )
        })
    })

    describe("specialFilterAttribute/+server.ts", () => {
        test("updates specialFilterAttribute on media", async () => {
            const res = await specialFilterPUT({
                params: { media: "m4" },
                request: createJsonRequest({ specialFilterAttribute: "solo" })
            } as any)

            expect(res.status).toBe(200)
            expect(mockPrisma.media.update).toHaveBeenCalledWith({
                where: { id: "m4" },
                data: { specialFilterAttribute: "solo" }
            })
        })
    })

    describe("tag/[id]/+server.ts", () => {
        test("PUT validates tag id and connects tag to media", async () => {
            const missingErr: any = await tagPUT({
                params: { media: "m5", id: "" }
            } as any)
            expect(missingErr.status).toBe(400)

            const invalidErr: any = await tagPUT({
                params: { media: "m5", id: "abc" }
            } as any)
            expect(invalidErr.status).toBe(400)

            const res = await tagPUT({
                params: { media: "m5", id: "42" }
            } as any)
            expect(res.status).toBe(200)
            expect(mockPrisma.media.update).toHaveBeenCalledWith({
                where: { id: "m5" },
                data: { tags: { connect: { id: 42 } } }
            })
        })

        test("DELETE validates tag id and disconnects tag from media", async () => {
            const invalidErr: any = await tagDELETE({
                params: { media: "m5", id: "nope" }
            } as any)
            expect(invalidErr.status).toBe(400)

            const res = await tagDELETE({
                params: { media: "m5", id: "42" }
            } as any)
            expect(res.status).toBe(200)
            expect(mockPrisma.media.update).toHaveBeenCalledWith({
                where: { id: "m5" },
                data: { tags: { disconnect: { id: 42 } } }
            })
        })
    })

    describe("thumbnail/+server.ts", () => {
        test("GET returns thumbnail bytes when file exists", async () => {
            mockFs.readFile.mockResolvedValueOnce(Buffer.from("webp-data"))

            const res = await thumbnailGET({ params: { media: "m6" } } as any)

            expect(res.status).toBe(200)
            expect(await res.text()).toBe("webp-data")
            expect(mockFs.readFile).toHaveBeenCalledWith("./thumbnails/m6.webp")
        })

        test("GET queues createMediaThumbnail job and returns 500 when missing", async () => {
            mockFs.readFile.mockRejectedValueOnce(new Error("ENOENT"))

            const res = await thumbnailGET({ params: { media: "m7" } } as any)

            expect(res.status).toBe(500)
            expect(mockPrisma.job.create).toHaveBeenCalledWith({
                data: {
                    name: "createMediaThumbnail",
                    data: JSON.stringify({ id: "m7" }),
                    priority: 10
                }
            })
        })

        test("POST backs up original thumbnail and writes new one", async () => {
            const formData = new FormData()
            formData.set(
                "file",
                new File(["thumb-bytes"], "thumb.webp", { type: "image/webp" })
            )
            const req = new Request("http://localhost/api/media/m8/thumbnail", {
                method: "POST",
                body: formData
            })

            const res = await thumbnailPOST({
                params: { media: "m8" },
                request: req
            } as any)

            expect(res.status).toBe(200)
            expect(mockFs.rename).toHaveBeenCalledWith(
                "./thumbnails/m8.webp",
                "./thumbnails/m8.original.webp"
            )
            expect(mockFs.writeFile).toHaveBeenCalledWith(
                "./thumbnails/m8.webp",
                Buffer.from("thumb-bytes")
            )
        })
    })

    describe("thumbnail/reset/+server.ts", () => {
        test("removes existing thumbnail and queues regeneration job", async () => {
            const res = await thumbnailResetGET({
                params: { media: "m9" }
            } as any)

            expect(res.status).toBe(200)
            expect(mockFs.rm).toHaveBeenCalledWith("./thumbnails/m9.webp", {
                force: true
            })
            expect(mockPrisma.job.create).toHaveBeenCalledWith({
                data: {
                    name: "createMediaThumbnail",
                    data: JSON.stringify({ id: "m9" }),
                    priority: 10
                }
            })
        })
    })
})
