import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { execSync } from "child_process"
import { randomUUID } from "crypto"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "../../_worker/src/generated/prisma/client"
import {
    assembleCountOfTagsFilter,
    assembleDurationFilter,
    assembleFavouritesOnlyFilter,
    assembleMinResolutionFilter,
    assembleOrientationFilter,
    assembleSpecialFilterAttributeFilter,
    generateTagsFilterParts
} from "../../_frontend/src/lib/server/routes/media-query-filters"

const BASE_DB_URL =
    process.env.TEST_DB_URL ??
    "postgresql://postgres:postgres@localhost:5433/postgres"
const TEST_DB_NAME = `filter_test_${Date.now()}`
const TEST_DB_URL = `${BASE_DB_URL.replace(/\/[^/]*$/, "")}/${TEST_DB_NAME}`

let prisma: PrismaClient
let clusterName = "filter-test-cluster"
let parentTagId: number
let childTagId: number
let taggedTagId: number

type QueryOpts = {
    tags?: number[]
    favouritesOnly?: boolean
    specialFilterAttribute?: string | null
    countOfTags?: number
    minResolution?: number | null
    durationMin?: number
    durationMax?: number
    traverse?: boolean
    includeTaggedTags?: boolean
    orientation?: string
}

async function runMediaQuery(opts: QueryOpts = {}): Promise<string[]> {
    const d = {
        tags: opts.tags ?? [],
        favouritesOnly: opts.favouritesOnly ?? false,
        specialFilterAttribute: opts.specialFilterAttribute ?? null,
        countOfTags: opts.countOfTags ?? -1,
        minResolution: opts.minResolution ?? null,
        durationMin: opts.durationMin ?? 0,
        durationMax: opts.durationMax ?? 60,
        traverse: opts.traverse ?? false,
        includeTaggedTags: opts.includeTaggedTags ?? true,
        orientation: opts.orientation ?? "both"
    }

    const tagsFilterParts = generateTagsFilterParts(
        d.tags,
        d.traverse,
        d.includeTaggedTags
    )

    const rows = (await prisma.$queryRawUnsafe(/*sql*/ `
        ${tagsFilterParts.cte}
        SELECT "Media"."name"
        FROM "Media"
        LEFT JOIN "_MediaToTags" ON "_MediaToTags"."A" = "Media"."id"
        LEFT JOIN "Tags" ON "_MediaToTags"."B" = "Tags"."id"
        WHERE
            "Media"."clustersId" = (SELECT id FROM "Clusters" WHERE "Clusters".name = '${clusterName}')
            AND "Media"."deleted" = false
            ${tagsFilterParts.whereClause}
            ${assembleFavouritesOnlyFilter(d.favouritesOnly)}
            ${assembleSpecialFilterAttributeFilter(d.specialFilterAttribute)}
            ${assembleMinResolutionFilter(d.minResolution)}
            ${assembleDurationFilter(d.durationMin, d.durationMax)}
            ${assembleOrientationFilter(d.orientation)}
        GROUP BY "Media"."id"
        ${assembleCountOfTagsFilter(d.countOfTags)}
        ORDER BY "Media"."name" ASC
    `)) as Array<{ name: string }>

    return rows.map(r => r.name)
}

async function runTagsCountQuery(opts: {
    durationMin?: number
    durationMax?: number
    favouritesOnly?: boolean
}): Promise<Record<string, number>> {
    const durationFilter = assembleDurationFilter(
        opts.durationMin ?? 0,
        opts.durationMax ?? 60
    )
    const favouriteFilter = assembleFavouritesOnlyFilter(
        opts.favouritesOnly ?? false
    )

    const rows = (await prisma.$queryRawUnsafe(/*sql*/ `
        SELECT
            "Tags"."tag" AS tag,
            COUNT(DISTINCT "Media"."id")::INTEGER AS count
        FROM "Tags"
        LEFT JOIN "_MediaToTags" ON "_MediaToTags"."B" = "Tags"."id"
        LEFT JOIN "Media" ON "_MediaToTags"."A" = "Media"."id"
            AND "Media"."deleted" = false
            AND "Media"."clustersId" = (SELECT id FROM "Clusters" WHERE "Clusters"."name" = '${clusterName}')
            ${durationFilter}
            ${favouriteFilter}
        GROUP BY "Tags"."id"
    `)) as Array<{ tag: string; count: number }>

    return Object.fromEntries(rows.map(r => [r.tag, r.count]))
}

beforeAll(async () => {
    execSync(`psql "${BASE_DB_URL}" -c "CREATE DATABASE \\"${TEST_DB_NAME}\\";"`, {
        stdio: "pipe"
    })
    execSync(
        `psql "${TEST_DB_URL}" -v ON_ERROR_STOP=1 -f prisma/migrations/0_init/migration.sql`,
        { stdio: "pipe" }
    )

    const adapter = new PrismaPg({ connectionString: TEST_DB_URL })
    prisma = new PrismaClient({ adapter } as any)

    const cluster = await prisma.clusters.create({
        data: { name: clusterName, icon: "mdiCat", type: "normal", sortOrder: 0 }
    })

    const parentTag = await prisma.tags.create({
        data: { tag: "Animals", clusters: { connect: { id: cluster.id } } }
    })
    parentTagId = parentTag.id

    const childTag = await prisma.tags.create({
        data: {
            tag: "Cats",
            parentId: parentTag.id,
            clusters: { connect: { id: cluster.id } }
        }
    })
    childTagId = childTag.id

    const taggedTag = await prisma.tags.create({
        data: {
            tag: "Tabby",
            clusters: { connect: { id: cluster.id } },
            tagged: { connect: { id: parentTag.id } }
        }
    })
    taggedTagId = taggedTag.id

    // Seed diverse media items covering all filter dimensions
    const items = [
        {
            name: "img-hd-horiz-fav-solo",
            type: "image/jpeg",
            width: 1920,
            height: 1080,
            duration: null,
            favourited: true,
            specialFilterAttribute: "solo",
            tags: [parentTagId]
        },
        {
            name: "img-sd-vert-two",
            type: "image/png",
            width: 480,
            height: 640,
            duration: null,
            favourited: false,
            specialFilterAttribute: "two",
            tags: [childTagId, taggedTagId]
        },
        {
            name: "vid-030s-720p-horiz",
            type: "video/mp4",
            width: 1280,
            height: 720,
            duration: 30,
            favourited: false,
            specialFilterAttribute: null,
            tags: [childTagId]
        },
        {
            name: "vid-120s-1080p-horiz-fav",
            type: "video/mp4",
            width: 1920,
            height: 1080,
            duration: 120,
            favourited: true,
            specialFilterAttribute: "solo",
            tags: []
        },
        {
            name: "vid-600s-4k-horiz",
            type: "video/mp4",
            width: 3840,
            height: 2160,
            duration: 600,
            favourited: false,
            specialFilterAttribute: "group",
            tags: [taggedTagId]
        },
        {
            name: "vid-2400s-1080p-vert",
            type: "video/mp4",
            width: 1080,
            height: 1920,
            duration: 2400,
            favourited: true,
            specialFilterAttribute: "three",
            tags: []
        },
        {
            name: "vid-4000s-1080p-horiz",
            type: "video/mp4",
            width: 1920,
            height: 1080,
            duration: 4000,
            favourited: false,
            specialFilterAttribute: null,
            tags: [parentTagId]
        },
        {
            name: "vid-null-dur",
            type: "video/mp4",
            width: 1920,
            height: 1080,
            duration: null,
            favourited: false,
            specialFilterAttribute: null,
            tags: []
        },
        {
            name: "deleted-item",
            type: "image/jpeg",
            width: 1920,
            height: 1080,
            duration: null,
            favourited: true,
            specialFilterAttribute: "solo",
            deleted: true,
            tags: [parentTagId]
        }
    ]

    for (const item of items) {
        await prisma.media.create({
            data: {
                id: randomUUID(),
                name: item.name,
                type: item.type,
                width: item.width,
                height: item.height,
                duration: item.duration,
                favourited: item.favourited,
                specialFilterAttribute: item.specialFilterAttribute,
                deleted: item.deleted ?? false,
                tags_old: [],
                cluster: { connect: { id: cluster.id } },
                tags:
                    item.tags.length > 0
                        ? { connect: item.tags.map(id => ({ id })) }
                        : undefined
            }
        })
    }
})

afterAll(async () => {
    if (prisma) await prisma.$disconnect()
    execSync(
        `psql "${BASE_DB_URL}" -c "DROP DATABASE IF EXISTS \\"${TEST_DB_NAME}\\" WITH (FORCE);"`,
        { stdio: "pipe" }
    )
})

describe("Media duration filter (integration)", () => {
    test("default (0, 60) returns all non-deleted images and videos", async () => {
        const names = await runMediaQuery({ durationMin: 0, durationMax: 60 })
        expect(names).toHaveLength(8)
        expect(names).not.toContain("deleted-item")
    })

    test("(0, 0) returns only images", async () => {
        const names = await runMediaQuery({ durationMin: 0, durationMax: 0 })
        expect(names).toEqual(["img-hd-horiz-fav-solo", "img-sd-vert-two"])
    })

    test("(0, 3) returns images and videos <= 180s", async () => {
        const names = await runMediaQuery({ durationMin: 0, durationMax: 3 })
        expect(names).toEqual([
            "img-hd-horiz-fav-solo",
            "img-sd-vert-two",
            "vid-030s-720p-horiz",
            "vid-120s-1080p-horiz-fav"
        ])
    })

    test("(1, 15) returns only videos between 60s and 900s", async () => {
        const names = await runMediaQuery({ durationMin: 1, durationMax: 15 })
        expect(names).toEqual([
            "vid-120s-1080p-horiz-fav",
            "vid-600s-4k-horiz"
        ])
    })

    test("(30, 60) returns videos >= 1800s (including 60+)", async () => {
        const names = await runMediaQuery({ durationMin: 30, durationMax: 60 })
        expect(names).toEqual([
            "vid-2400s-1080p-vert",
            "vid-4000s-1080p-horiz"
        ])
    })

    test("(60, 60) returns videos >= 3600s", async () => {
        const names = await runMediaQuery({ durationMin: 60, durationMax: 60 })
        expect(names).toEqual(["vid-4000s-1080p-horiz"])
    })
})

describe("Resolution, orientation, subject, favourites, tag count filters (integration)", () => {
    test("minResolution 1080 excludes 720p (1280x720) and 480p", async () => {
        const names = await runMediaQuery({ minResolution: 1080 })
        expect(names).not.toContain("vid-030s-720p-horiz")
        expect(names).not.toContain("img-sd-vert-two")
        expect(names).toContain("img-hd-horiz-fav-solo")
        expect(names).toContain("vid-2400s-1080p-vert")
    })

    test("minResolution 2160 returns only 4K media", async () => {
        const names = await runMediaQuery({ minResolution: 2160 })
        expect(names).toEqual(["vid-600s-4k-horiz"])
    })

    test("orientation filters vertical and horizontal accurately", async () => {
        const vertical = await runMediaQuery({ orientation: "vertical" })
        expect(vertical).toEqual(["img-sd-vert-two", "vid-2400s-1080p-vert"])

        const horizontal = await runMediaQuery({ orientation: "horizontal" })
        expect(horizontal).not.toContain("img-sd-vert-two")
        expect(horizontal).not.toContain("vid-2400s-1080p-vert")
        expect(horizontal).toHaveLength(6)
    })

    test("favouritesOnly filters favourited items", async () => {
        const favs = await runMediaQuery({ favouritesOnly: true })
        expect(favs).toEqual([
            "img-hd-horiz-fav-solo",
            "vid-120s-1080p-horiz-fav",
            "vid-2400s-1080p-vert"
        ])
    })

    test("specialFilterAttribute filters exact values and show_unknown", async () => {
        const solo = await runMediaQuery({ specialFilterAttribute: "solo" })
        expect(solo).toEqual([
            "img-hd-horiz-fav-solo",
            "vid-120s-1080p-horiz-fav"
        ])

        const unknown = await runMediaQuery({
            specialFilterAttribute: "show_unknown"
        })
        expect(unknown).toEqual([
            "vid-030s-720p-horiz",
            "vid-4000s-1080p-horiz",
            "vid-null-dur"
        ])
    })

    test("countOfTags filters by exact tag count", async () => {
        const zeroTags = await runMediaQuery({ countOfTags: 0 })
        expect(zeroTags).toEqual([
            "vid-120s-1080p-horiz-fav",
            "vid-2400s-1080p-vert",
            "vid-null-dur"
        ])

        const twoTags = await runMediaQuery({ countOfTags: 2 })
        expect(twoTags).toEqual(["img-sd-vert-two"])
    })

    test("tag filter with traverse and includeTaggedTags", async () => {
        const directOnly = await runMediaQuery({
            tags: [parentTagId],
            traverse: false,
            includeTaggedTags: false
        })
        expect(directOnly).toEqual([
            "img-hd-horiz-fav-solo",
            "vid-4000s-1080p-horiz"
        ])

        const withTraverse = await runMediaQuery({
            tags: [parentTagId],
            traverse: true,
            includeTaggedTags: false
        })
        expect(withTraverse).toEqual([
            "img-hd-horiz-fav-solo",
            "img-sd-vert-two",
            "vid-030s-720p-horiz",
            "vid-4000s-1080p-horiz"
        ])

        const withTaggedTags = await runMediaQuery({
            tags: [parentTagId],
            traverse: false,
            includeTaggedTags: true
        })
        expect(withTaggedTags).toEqual([
            "img-hd-horiz-fav-solo",
            "img-sd-vert-two",
            "vid-4000s-1080p-horiz",
            "vid-600s-4k-horiz"
        ])
    })

    test("combined filters compose correctly", async () => {
        const combined = await runMediaQuery({
            durationMin: 1,
            durationMax: 60,
            favouritesOnly: true,
            orientation: "horizontal",
            minResolution: 1080
        })
        expect(combined).toEqual(["vid-120s-1080p-horiz-fav"])
    })
})

describe("Tag counts respect duration and favourites filters (integration)", () => {
    test("tag counts reflect duration=0..0 (images only) and favouritesOnly", async () => {
        const allCounts = await runTagsCountQuery({})
        expect(allCounts["Animals"]).toBe(2)
        expect(allCounts["Cats"]).toBe(2)

        const imgCounts = await runTagsCountQuery({
            durationMin: 0,
            durationMax: 0
        })
        expect(imgCounts["Animals"]).toBe(1)
        expect(imgCounts["Cats"]).toBe(1)

        const favImgCounts = await runTagsCountQuery({
            durationMin: 0,
            durationMax: 0,
            favouritesOnly: true
        })
        expect(favImgCounts["Animals"]).toBe(1)
        expect(favImgCounts["Cats"]).toBe(0)
    })
})
