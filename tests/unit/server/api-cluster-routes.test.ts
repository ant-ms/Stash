import { beforeEach, describe, expect, test } from "bun:test"

import {
    createJsonRequest,
    mockCreatePostUploadJobs,
    mockCreatePreUploadMediaEntry,
    mockFs,
    mockPrisma,
    resetAllMocks
} from "./_mocks"

const { GET: clusterGET } = await import(
    "../../../_frontend/src/routes/api/cluster/+server"
)
const { GET: clusterAllGET } = await import(
    "../../../_frontend/src/routes/api/cluster/all/+server"
)
const { GET: importGET, POST: importPOST } = await import(
    "../../../_frontend/src/routes/api/cluster/[cluster]/import/+server"
)
const { GET: indexGET } = await import(
    "../../../_frontend/src/routes/api/cluster/[cluster]/index/+server"
)
const { POST: mediaPOST } = await import(
    "../../../_frontend/src/routes/api/cluster/[cluster]/media/+server"
)
const { GET: storiesGET, POST: storiesPOST } = await import(
    "../../../_frontend/src/routes/api/cluster/[cluster]/stories/+server"
)
const { POST: tagsPOST } = await import(
    "../../../_frontend/src/routes/api/cluster/[cluster]/tags/+server"
)
const {
    GET: collapsedGET,
    POST: collapsedPOST,
    DELETE: collapsedDELETE
} = await import(
    "../../../_frontend/src/routes/api/cluster/[cluster]/tags/collapsed/+server"
)
const { POST: renameTagPOST } = await import(
    "../../../_frontend/src/routes/api/cluster/[cluster]/tags/rename/+server"
)

describe("api/cluster/*", () => {
    beforeEach(() => {
        resetAllMocks()
        mockCreatePreUploadMediaEntry.mockImplementation(
            async () => "pre-upload-1" as any
        )
    })

    describe("cluster/+server.ts & cluster/all/+server.ts", () => {
        test("GET /api/cluster returns all clusters", async () => {
            mockPrisma.clusters.findMany.mockResolvedValueOnce([
                { id: 1, name: "Photos" }
            ])
            const res = await clusterGET({} as any)
            expect(res.status).toBe(200)
            expect(await res.json()).toEqual([{ id: 1, name: "Photos" }])
        })

        test("GET /api/cluster/all includes stories", async () => {
            mockPrisma.clusters.findMany.mockResolvedValueOnce([
                { id: 1, name: "Photos", stories: [] }
            ])
            const res = await clusterAllGET({} as any)
            expect(res.status).toBe(200)
            expect(await res.json()).toEqual([
                { id: 1, name: "Photos", stories: [] }
            ])
            expect(mockPrisma.clusters.findMany).toHaveBeenCalledWith({
                include: { stories: true }
            })
        })
    })

    describe("cluster/[cluster]/import/+server.ts", () => {
        test("GET lists non-hidden files in importables folder", async () => {
            mockFs.readdir.mockResolvedValueOnce([
                { name: ".DS_Store", isFile: () => true },
                { name: "subdir", isFile: () => false },
                { name: "clip.mp4", isFile: () => true }
            ])

            const res = await importGET({} as any)
            expect(res.status).toBe(200)
            expect(await res.json()).toEqual(["clip.mp4"])
        })

        test("POST imports file, copies to media, deletes source, and schedules jobs", async () => {
            const res = await importPOST({
                params: { cluster: "Clips" },
                request: createJsonRequest({
                    filename: "clip.mp4",
                    selectedTags: [1, 2]
                })
            } as any)

            expect(res.status).toBe(200)
            expect(mockCreatePreUploadMediaEntry).toHaveBeenCalledWith({
                name: "clip.mp4",
                type: "video/mp4",
                clusterName: "Clips",
                tagIds: [1, 2]
            })
            expect(mockFs.copyFile).toHaveBeenCalledWith(
                "./importables/clip.mp4",
                "./media/pre-upload-1"
            )
            expect(mockFs.rm).toHaveBeenCalledWith("./importables/clip.mp4")
            expect(mockCreatePostUploadJobs).toHaveBeenCalledWith(
                "pre-upload-1",
                "video/mp4"
            )
        })
    })

    describe("cluster/[cluster]/index/+server.ts", () => {
        test("GET executes raw query for top-level tags with parameterized cluster id", async () => {
            mockPrisma.$queryRaw.mockResolvedValueOnce([
                {
                    tagid: 1,
                    tag: "nature",
                    mediaid: "m1",
                    directCount: 5,
                    hasChildren: true
                }
            ])
            const res = await indexGET({
                params: { cluster: "7" },
                url: new URL("http://localhost/api/cluster/7/index")
            } as any)
            expect(res.status).toBe(200)
            expect(await res.json()).toEqual([
                {
                    tagid: 1,
                    tag: "nature",
                    mediaid: "m1",
                    directCount: 5,
                    hasChildren: true
                }
            ])
            expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1)
            const [strings, ...values] = mockPrisma.$queryRaw.mock
                .calls[0] as any[]
            expect(strings.join("?")).toContain(`"parentId" IS NULL`)
            expect(values).toContain(7)
            expect(values).not.toContain(3)
        })

        test("GET supports ?parentId=<id> to query direct child tags", async () => {
            mockPrisma.$queryRaw.mockResolvedValueOnce([
                {
                    tagid: 22,
                    tag: "artist_a",
                    mediaid: "m2",
                    directCount: 12,
                    hasChildren: false
                }
            ])
            const res = await indexGET({
                params: { cluster: "5" },
                url: new URL(
                    "http://localhost/api/cluster/5/index?parentId=10"
                )
            } as any)
            expect(res.status).toBe(200)
            expect(await res.json()).toEqual([
                {
                    tagid: 22,
                    tag: "artist_a",
                    mediaid: "m2",
                    directCount: 12,
                    hasChildren: false
                }
            ])
            expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1)
            const [strings, ...values] = mockPrisma.$queryRaw.mock
                .calls[0] as any[]
            expect(strings.join("?")).toContain(`"parentId" =`)
            expect(values).toContain(5)
            expect(values).toContain(10)
        })

        test("GET returns 400 for invalid cluster id or invalid parentId", async () => {
            const badCluster = await indexGET({
                params: { cluster: "not-a-number" },
                url: new URL("http://localhost/api/cluster/not-a-number/index")
            } as any)
            expect(badCluster.status).toBe(400)

            const badParent = await indexGET({
                params: { cluster: "5" },
                url: new URL(
                    "http://localhost/api/cluster/5/index?parentId=abc"
                )
            } as any)
            expect(badParent.status).toBe(400)
            expect(mockPrisma.$queryRaw).not.toHaveBeenCalled()
        })
    })

    describe("cluster/[cluster]/media/+server.ts", () => {
        test("POST writes uploaded file and schedules post-upload jobs", async () => {
            const formData = new FormData()
            formData.set(
                "file",
                new File(["img-bytes"], "photo.png", { type: "image/png" })
            )
            formData.set("selectedTags", JSON.stringify([5, 6]))
            const req = new Request("http://localhost/api/cluster/Photos/media", {
                method: "POST",
                body: formData
            })

            const res = await mediaPOST({
                params: { cluster: "Photos" },
                request: req
            } as any)

            expect(res.status).toBe(200)
            expect(mockCreatePreUploadMediaEntry).toHaveBeenCalledWith({
                name: "photo.png",
                type: "image/png",
                clusterName: "Photos",
                tagIds: [5, 6]
            })
            expect(mockFs.writeFile).toHaveBeenCalledWith(
                "./media/pre-upload-1",
                Buffer.from("img-bytes")
            )
            expect(mockCreatePostUploadJobs).toHaveBeenCalledWith(
                "pre-upload-1",
                "image/png"
            )
        })
    })

    describe("cluster/[cluster]/stories/+server.ts", () => {
        test("GET returns stories for cluster", async () => {
            mockPrisma.story.findMany.mockResolvedValueOnce([
                { id: 1, title: "Story A" }
            ])
            const res = await storiesGET({
                params: { cluster: "Stories" }
            } as any)
            expect(res.status).toBe(200)
            expect(await res.json()).toEqual([{ id: 1, title: "Story A" }])
        })

        test("POST creates story and returns id", async () => {
            mockPrisma.story.create.mockResolvedValueOnce({ id: 77 })
            const res = await storiesPOST({
                params: { cluster: "3" },
                request: createJsonRequest({
                    title: "My Story",
                    source: "web",
                    content: "Hello"
                })
            } as any)

            expect(res.status).toBe(200)
            expect(await res.json()).toEqual({ id: 77 })
            expect(mockPrisma.story.create).toHaveBeenCalledWith({
                data: {
                    title: "My Story",
                    source: "web",
                    content: "Hello",
                    clusterId: 3
                }
            })
        })
    })

    describe("cluster/[cluster]/tags/+server.ts", () => {
        test("POST throws 400 when name is missing", async () => {
            await expect(
                tagsPOST({
                    params: { cluster: "Photos" },
                    request: createJsonRequest({ name: "" })
                } as any)
            ).rejects.toThrow("Missing name")
        })

        test("POST creates tag connected to cluster", async () => {
            const res = await tagsPOST({
                params: { cluster: "Photos" },
                request: createJsonRequest({ name: "landscape", parentId: 10 })
            } as any)

            expect(res.status).toBe(200)
            expect(mockPrisma.tags.create).toHaveBeenCalledWith({
                data: {
                    tag: "landscape",
                    parentId: 10,
                    clusters: { connect: { name: "Photos" } }
                }
            })
        })
    })

    describe("cluster/[cluster]/tags/collapsed/+server.ts", () => {
        test("GET returns array of collapsed tag names", async () => {
            mockPrisma.collapsedTags.findMany.mockResolvedValueOnce([
                { tag: "a" },
                { tag: "b" }
            ])
            const res = await collapsedGET({
                params: { cluster: "Photos" }
            } as any)
            expect(res.status).toBe(200)
            expect(await res.json()).toEqual(["a", "b"])
        })

        test("POST validates tag and creates collapsedTag", async () => {
            const bad = await collapsedPOST({
                params: { cluster: "Photos" },
                request: createJsonRequest({})
            } as any)
            expect(bad.status).toBe(400)

            const ok = await collapsedPOST({
                params: { cluster: "Photos" },
                request: createJsonRequest({ tag: "archive" })
            } as any)
            expect(ok.status).toBe(201)
            expect(mockPrisma.collapsedTags.create).toHaveBeenCalledTimes(1)
        })

        test("DELETE validates tag and deletes collapsedTag", async () => {
            const bad = await collapsedDELETE({
                params: { cluster: "Photos" },
                request: createJsonRequest({})
            } as any)
            expect(bad.status).toBe(400)

            const ok = await collapsedDELETE({
                params: { cluster: "Photos" },
                request: createJsonRequest({ tag: "archive" })
            } as any)
            expect(ok.status).toBe(200)
            expect(mockPrisma.collapsedTags.delete).toHaveBeenCalledTimes(1)
        })
    })

    describe("cluster/[cluster]/tags/rename/+server.ts", () => {
        test("POST returns 400 when oldName or newName is missing", async () => {
            const res = await renameTagPOST({
                params: { cluster: "Photos" },
                request: createJsonRequest({ oldName: "a" })
            } as any)
            expect(res.status).toBe(400)
        })

        test("POST replaces old tag name with new tag name across matching media", async () => {
            mockPrisma.media.findMany.mockResolvedValueOnce([
                { id: "m1", tags: ["old", "keep"] }
            ])

            const res = await renameTagPOST({
                params: { cluster: "Photos" },
                request: createJsonRequest({ oldName: "Old", newName: "New" })
            } as any)

            expect(res.status).toBe(200)
            expect(mockPrisma.media.update).toHaveBeenCalledWith({
                where: { id: "m1" },
                data: { tags: ["keep", "new"] }
            })
        })
    })
})
