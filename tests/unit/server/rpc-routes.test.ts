import { beforeEach, describe, expect, test } from "bun:test"

import {
    createMockCookies,
    mockCreatePreUploadMediaEntry,
    mockFs,
    mockPrisma,
    resetAllMocks
} from "./_mocks"

const { createCredential } = await import(
    "../../../_frontend/src/lib/server/routes/credentials"
)
const { renameGroup } = await import(
    "../../../_frontend/src/lib/server/routes/groups"
)
const {
    areThereUpdateMediaMetadataFromFileJobs,
    createJob,
    removeAllCompletedJobs,
    removeAllFailedJobs,
    setJobStatus
} = await import("../../../_frontend/src/lib/server/routes/jobs")
const {
    getScheduledJob,
    updateScheduledJob,
    updateSettingsKeyValuePair
} = await import("../../../_frontend/src/lib/server/routes/settings")
const { getStoryContent } = await import(
    "../../../_frontend/src/lib/server/routes/stories"
)
const {
    SmartTagDelete,
    SmartTagUpdate,
    TagCreate,
    TagDelete,
    TagUpdateDescription,
    TagUpdateName,
    changeClustersOfTag,
    createTagToTagReference,
    tag_update_icon,
    tags_query_from_database
} = await import("../../../_frontend/src/lib/server/routes/tags")
const {
    addTagsToMedias,
    createSymlinkFromTorrentsToMedia,
    markMediaAsDeleted,
    permanentlyDeleteMedia,
    removeTagsFromMedias,
    renameNameOfMedia,
    urlCreatePreUploadMediaEntry
} = await import("../../../_frontend/src/lib/server/routes/media")
const { media_query_from_database } = await import(
    "../../../_frontend/src/lib/server/routes/media-query"
)

describe("routes/credentials", () => {
    beforeEach(resetAllMocks)

    test("createCredential creates a credential with random numeric id", async () => {
        const res = await createCredential({
            username: "admin",
            hash: "h",
            salt: "s"
        })

        expect(mockPrisma.credentials.create).toHaveBeenCalledTimes(1)
        expect(res.username).toBe("admin")
        expect(res.hash).toBe("h")
        expect(res.salt).toBe("s")
        expect(typeof res.id).toBe("number")
    })
})

describe("routes/groups", () => {
    beforeEach(resetAllMocks)

    test("renameGroup looks up group and updates its name", async () => {
        mockPrisma.groupedIntoNames.findUniqueOrThrow.mockImplementationOnce(
            async () => ({ id: 5, name: "old-name" })
        )

        await renameGroup({ groupId: 5, newGroupName: "new-name" })

        expect(
            mockPrisma.groupedIntoNames.findUniqueOrThrow
        ).toHaveBeenCalledWith({ where: { id: 5 } })
        expect(mockPrisma.groupedIntoNames.update).toHaveBeenCalledWith({
            where: { id: 5 },
            data: { name: "new-name" }
        })
    })
})

describe("routes/jobs", () => {
    beforeEach(resetAllMocks)

    test("setJobStatus updates job status by id", async () => {
        await setJobStatus({ id: 10, status: "completed" as any })
        expect(mockPrisma.job.update).toHaveBeenCalledWith({
            where: { id: 10 },
            data: { status: "completed" }
        })
    })

    test("createJob inserts job with optional priority", async () => {
        await createJob({ name: "thumb", data: "abc", priority: 2 })
        expect(mockPrisma.job.create).toHaveBeenCalledWith({
            data: { name: "thumb", data: "abc", priority: 2 }
        })
    })

    test("areThereUpdateMediaMetadataFromFileJobs returns boolean based on match", async () => {
        mockPrisma.job.findFirst.mockImplementationOnce(async () => null)
        expect(await areThereUpdateMediaMetadataFromFileJobs({})).toBe(false)

        mockPrisma.job.findFirst.mockImplementationOnce(async () => ({ id: 1 }))
        expect(await areThereUpdateMediaMetadataFromFileJobs({})).toBe(true)
    })

    test("removeAllCompletedJobs and removeAllFailedJobs delete by status", async () => {
        await removeAllCompletedJobs({})
        expect(mockPrisma.job.deleteMany).toHaveBeenCalledWith({
            where: { status: "completed" }
        })

        await removeAllFailedJobs({})
        expect(mockPrisma.job.deleteMany).toHaveBeenCalledWith({
            where: { status: "failed" }
        })
    })
})

describe("routes/settings", () => {
    beforeEach(resetAllMocks)

    test("updateSettingsKeyValuePair upserts key/value", async () => {
        await updateSettingsKeyValuePair({ key: "THEME", value: "dark" })
        expect(mockPrisma.settingsKeyValuePairs.upsert).toHaveBeenCalledWith({
            where: { key: "THEME" },
            update: { value: "dark" },
            create: { key: "THEME", value: "dark" }
        })
    })

    test("getScheduledJob queries by unique name", async () => {
        mockPrisma.scheduledJob.findUnique.mockImplementationOnce(async () => ({
            name: "cleanup",
            enabled: true
        }))
        const res = await getScheduledJob({ name: "cleanup" })
        expect(res).toEqual({ name: "cleanup", enabled: true })
        expect(mockPrisma.scheduledJob.findUnique).toHaveBeenCalledWith({
            where: { name: "cleanup" }
        })
    })

    test("updateScheduledJob upserts with defaults and partial updates", async () => {
        await updateScheduledJob({ name: "sync", enabled: true })
        expect(mockPrisma.scheduledJob.upsert).toHaveBeenCalledWith({
            where: { name: "sync" },
            update: { enabled: true },
            create: {
                name: "sync",
                enabled: true,
                cronExpression: "0 * * * *"
            }
        })

        await updateScheduledJob({
            name: "sync",
            cronExpression: "*/5 * * * *"
        })
        expect(mockPrisma.scheduledJob.upsert).toHaveBeenLastCalledWith({
            where: { name: "sync" },
            update: { cronExpression: "*/5 * * * *" },
            create: {
                name: "sync",
                enabled: false,
                cronExpression: "*/5 * * * *"
            }
        })
    })
})

describe("routes/stories", () => {
    beforeEach(resetAllMocks)

    test("getStoryContent returns content when found", async () => {
        mockPrisma.story.findUnique.mockImplementationOnce(async () => ({
            id: "s1",
            content: "Once upon a time"
        }))
        expect(await getStoryContent({ id: "s1" })).toBe("Once upon a time")
    })

    test("getStoryContent throws when story is missing", async () => {
        mockPrisma.story.findUnique.mockImplementationOnce(async () => null)
        await expect(getStoryContent({ id: "missing" })).rejects.toThrow(
            "Failed to find story"
        )
    })
})

describe("routes/tags", () => {
    beforeEach(resetAllMocks)

    test("tags_query_from_database calls protectEndpoint and builds SQL with cluster and filters", async () => {
        const { cookies } = createMockCookies({ session: "s-tok" })
        mockPrisma.$queryRawUnsafe.mockImplementationOnce(async () => [
            { id: 1, tag: "nature", count: 3, isAutomatic: false }
        ])

        const result = await tags_query_from_database(
            {
                cluster: "main",
                durationMin: 0,
                durationMax: 0,
                favouritesOnly: true
            },
            cookies
        )

        expect(mockPrisma.clusters.findFirst).toHaveBeenCalledTimes(1)
        expect(mockPrisma.$queryRawUnsafe).toHaveBeenCalledTimes(1)
        const sql = mockPrisma.$queryRawUnsafe.mock.calls[0][0] as string
        expect(sql).toContain(`"Clusters"."name" = 'main'`)
        expect(sql).toContain(`"Media"."favourited" = true`)
        expect(sql).toContain(`"Media"."type" LIKE 'image%'`)
        expect(result).toHaveLength(1)
    })

    test("tags_query_from_database omits cluster filter when cluster is null", async () => {
        const { cookies } = createMockCookies()
        await tags_query_from_database(
            {
                cluster: null,
                durationMin: 0,
                durationMax: 60,
                favouritesOnly: false
            },
            cookies
        )
        const sql = mockPrisma.$queryRawUnsafe.mock.calls[0][0] as string
        expect(sql).not.toContain(`"Clusters"."name" =`)
    })

    test("tag mutation helpers call prisma.tags with expected args", async () => {
        await tag_update_icon({ tagId: 1, newIcon: "mdiStar" })
        expect(mockPrisma.tags.update).toHaveBeenCalledWith({
            where: { id: 1 },
            data: { icon: "mdiStar" }
        })

        await TagUpdateDescription({ tagId: 2, description: "desc" })
        expect(mockPrisma.tags.update).toHaveBeenCalledWith({
            where: { id: 2 },
            data: { description: "desc" }
        })

        await TagUpdateName({ tagId: 3, newName: "renamed" })
        expect(mockPrisma.tags.update).toHaveBeenCalledWith({
            where: { id: 3 },
            data: { tag: "renamed" }
        })

        const created = await TagCreate({
            name: "new-tag",
            parentTagId: 1,
            clusterId: 5
        })
        expect(created).toEqual({ id: 42 })
        expect(mockPrisma.tags.create).toHaveBeenCalledWith({
            data: {
                tag: "new-tag",
                parentId: 1,
                clusters: { connect: { id: 5 } }
            },
            select: { id: true }
        })

        await TagDelete({ tagId: 4 })
        expect(mockPrisma.tags.delete).toHaveBeenCalledWith({
            where: { id: 4 }
        })

        await createTagToTagReference({ tagId: 1, tagToReferenceId: 9 })
        expect(mockPrisma.tags.update).toHaveBeenCalledWith({
            where: { id: 1 },
            data: { tagged: { connect: { id: 9 } } }
        })
    })

    test("changeClustersOfTag fetches clusters and sets them on tag", async () => {
        mockPrisma.clusters.findMany.mockImplementationOnce(async () => [
            { id: 1 },
            { id: 2 }
        ])

        await changeClustersOfTag({ tagId: 7, clusterIds: [1, 2] })

        expect(mockPrisma.clusters.findMany).toHaveBeenCalledWith({
            where: { id: { in: [1, 2] } }
        })
        expect(mockPrisma.tags.update).toHaveBeenCalledWith({
            where: { id: 7 },
            data: { clusters: { set: [{ id: 1 }, { id: 2 }] } }
        })
    })

    test("SmartTagUpdate and SmartTagDelete upsert/delete smartTag", async () => {
        await SmartTagUpdate({
            tagId: 11,
            mediaSourceId: 2,
            query: "cats",
            isPool: true
        })
        expect(mockPrisma.smartTag.upsert).toHaveBeenCalledWith({
            where: { tagId: 11 },
            update: { mediaSourceId: 2, query: "cats", isPool: true },
            create: { tagId: 11, mediaSourceId: 2, query: "cats", isPool: true }
        })

        await SmartTagDelete({ tagId: 11 })
        expect(mockPrisma.smartTag.delete).toHaveBeenCalledWith({
            where: { tagId: 11 }
        })
    })
})

describe("routes/media", () => {
    beforeEach(resetAllMocks)

    test("markMediaAsDeleted and renameNameOfMedia update media", async () => {
        await markMediaAsDeleted({ mediaId: "m1" })
        expect(mockPrisma.media.update).toHaveBeenCalledWith({
            where: { id: "m1" },
            data: { deleted: true }
        })

        await renameNameOfMedia({ mediaId: "m1", newName: "sunset.jpg" })
        expect(mockPrisma.media.update).toHaveBeenCalledWith({
            where: { id: "m1" },
            data: { name: "sunset.jpg" }
        })
    })

    test("permanentlyDeleteMedia removes thumbnails, media file, and DB record", async () => {
        await permanentlyDeleteMedia({ mediaId: "m99" })

        expect(mockFs.rm).toHaveBeenCalledTimes(3)
        expect(mockFs.rm).toHaveBeenCalledWith("./thumbnails/m99.webp", {
            force: true,
            recursive: false
        })
        expect(mockFs.rm).toHaveBeenCalledWith("./thumbnails/m99_seek.webm", {
            force: true,
            recursive: false
        })
        expect(mockFs.rm).toHaveBeenCalledWith("./media/m99", {
            force: true,
            recursive: false
        })
        expect(mockPrisma.media.delete).toHaveBeenCalledWith({
            where: { id: "m99" }
        })
    })

    test("addTagsToMedias and removeTagsFromMedias iterate over all tag/media pairs", async () => {
        await addTagsToMedias({ mediaIds: ["m1", "m2"], tagIds: [10, 20] })
        expect(mockPrisma.media.update).toHaveBeenCalledTimes(4)

        mockPrisma.media.update.mockClear()

        await removeTagsFromMedias({ mediaIds: ["m1"], tagIds: [10] })
        expect(mockPrisma.media.update).toHaveBeenCalledWith({
            where: { id: "m1" },
            data: { tags: { disconnect: { id: 10 } } }
        })
    })

    test("createSymlinkFromTorrentsToMedia symlinks torrent into media root", async () => {
        await createSymlinkFromTorrentsToMedia({
            torrentPath: "folder/video.mp4",
            mediaId: "m5"
        })
        expect(mockFs.symlink).toHaveBeenCalledWith(
            "/app/torrent/folder/video.mp4",
            "./media/m5"
        )
    })

    test("urlCreatePreUploadMediaEntry delegates to createPreUploadMediaEntry", async () => {
        const res = await urlCreatePreUploadMediaEntry({
            url: "https://example.com/pic.jpg",
            clusterName: "main",
            tagIds: [1, 2]
        })
        expect(res).toEqual({ id: "pre-upload-1" })
        expect(mockCreatePreUploadMediaEntry).toHaveBeenCalledWith({
            name: "https://example.com/pic.jpg",
            type: "Unknown",
            clusterName: "main",
            tagIds: [1, 2]
        })
    })
})

describe("routes/media-query", () => {
    beforeEach(resetAllMocks)

    const baseQuery = {
        cluster: "main",
        tags: [] as number[],
        offset: 0,
        favouritesOnly: false,
        specialFilterAttribute: null,
        seed: 0.5,
        activeSortingMethod: 0,
        countOfTags: -1,
        minResolution: null,
        durationMin: 0,
        durationMax: 60,
        traverse: false,
        includeTaggedTags: false,
        orientation: "both"
    }

    test("executes raw query with cluster, pagination, and without smartTag lookup when tags is empty", async () => {
        const { cookies } = createMockCookies({ session: "tok" })
        mockPrisma.$queryRawUnsafe.mockImplementationOnce(async () => [
            { id: "m1" }
        ])

        const rows = await media_query_from_database(baseQuery, cookies)

        expect(rows).toEqual([{ id: "m1" }])
        expect(mockPrisma.clusters.findFirst).toHaveBeenCalledTimes(1)
        expect(mockPrisma.smartTag.findFirst).not.toHaveBeenCalled()
        const sql = mockPrisma.$queryRawUnsafe.mock.calls[0][0] as string
        expect(sql).toContain(`"Clusters".name = 'main'`)
        expect(sql).toContain("LIMIT 200")
        expect(sql).toContain("OFFSET 0")
    })

    test("overrides sort order to ascending date when a selected tag is a pool smartTag", async () => {
        const { cookies } = createMockCookies()
        mockPrisma.smartTag.findFirst.mockImplementationOnce(async () => ({
            id: 1,
            tagId: 5,
            isPool: true
        }))

        await media_query_from_database(
            { ...baseQuery, tags: [5], activeSortingMethod: 0 },
            cookies
        )

        expect(mockPrisma.smartTag.findFirst).toHaveBeenCalledWith({
            where: { tagId: { in: [5] }, isPool: true }
        })
        const sql = mockPrisma.$queryRawUnsafe.mock.calls[0][0] as string
        expect(sql).toContain("ORDER BY")
        expect(sql).toContain("ASC")
    })

    test("calls setseed when random sorting method is active", async () => {
        const { cookies } = createMockCookies()
        const { sortingMethods } = await import("../../../_frontend/src/types")
        const randomIndex = sortingMethods.findIndex(m => m.icon === "mdiSort")
        expect(randomIndex).toBeGreaterThanOrEqual(0)

        await media_query_from_database(
            { ...baseQuery, activeSortingMethod: randomIndex, seed: 0.42 },
            cookies
        )

        expect(mockPrisma.$executeRawUnsafe).toHaveBeenCalledTimes(1)
        expect(mockPrisma.$executeRawUnsafe.mock.calls[0][0]).toContain(
            "SELECT setseed(0.42)"
        )
    })
})
