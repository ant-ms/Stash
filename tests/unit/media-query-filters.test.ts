import { describe, expect, test } from "bun:test"
import {
    assembleCountOfTagsFilter,
    assembleDurationFilter,
    assembleFavouritesOnlyFilter,
    assembleMinResolutionFilter,
    assembleOrientationFilter,
    assembleSpecialFilterAttributeFilter,
    generateTagsFilterParts
} from "../../_frontend/src/lib/server/routes/media-query-filters"

describe("assembleDurationFilter", () => {
    test("returns empty string for full range (0 to 60)", () => {
        expect(assembleDurationFilter(0, 60)).toBe("")
    })

    test("returns images-only filter for (0, 0)", () => {
        const sql = assembleDurationFilter(0, 0)
        expect(sql).toContain(`"Media"."type" LIKE 'image%'`)
        expect(sql).not.toContain(`"Media"."type" LIKE 'video%'`)
    })

    test("includes images and videos up to max when min is 0", () => {
        const sql = assembleDurationFilter(0, 7)
        expect(sql).toContain(`"Media"."type" LIKE 'image%'`)
        expect(sql).toContain(`"Media"."type" LIKE 'video%'`)
        expect(sql).toContain(`"Media"."duration" <= 420`)
    })

    test("filters videos >= min when max is 60", () => {
        const sql = assembleDurationFilter(3, 60)
        expect(sql).not.toContain(`"Media"."type" LIKE 'image%'`)
        expect(sql).toContain(`"Media"."type" LIKE 'video%'`)
        expect(sql).toContain(`"Media"."duration" >= 180`)
        expect(sql).not.toContain(`"Media"."duration" <=`)
    })

    test("filters videos within [min, max] when both bounds are interior", () => {
        const sql = assembleDurationFilter(1, 15)
        expect(sql).toContain(`"Media"."type" LIKE 'video%'`)
        expect(sql).toContain(`"Media"."duration" >= 60`)
        expect(sql).toContain(`"Media"."duration" <= 900`)
    })

    test("filters videos >= 3600s when (60, 60)", () => {
        const sql = assembleDurationFilter(60, 60)
        expect(sql).toContain(`"Media"."type" LIKE 'video%'`)
        expect(sql).toContain(`"Media"."duration" >= 3600`)
    })

    test("returns AND FALSE when min > max", () => {
        expect(assembleDurationFilter(15, 7)).toContain("AND FALSE")
    })

    test("handles non-finite inputs safely", () => {
        expect(assembleDurationFilter(NaN, NaN)).toBe("")
    })
})

describe("assembleMinResolutionFilter", () => {
    test("returns empty string for null or 0", () => {
        expect(assembleMinResolutionFilter(null)).toBe("")
        expect(assembleMinResolutionFilter(0)).toBe("")
    })

    test("requires both width and height to meet minResolution", () => {
        const sql = assembleMinResolutionFilter(1080)
        expect(sql).toContain(`"Media"."width" >= 1080`)
        expect(sql).toContain(`"Media"."height" >= 1080`)
        expect(sql).toContain("AND")
    })
})

describe("assembleFavouritesOnlyFilter", () => {
    test("returns empty string when false", () => {
        expect(assembleFavouritesOnlyFilter(false)).toBe("")
    })

    test("filters favourited = true when true", () => {
        expect(assembleFavouritesOnlyFilter(true)).toContain(
            `"Media"."favourited" = true`
        )
    })
})

describe("assembleSpecialFilterAttributeFilter", () => {
    test("returns empty string for null", () => {
        expect(assembleSpecialFilterAttributeFilter(null)).toBe("")
    })

    test("checks IS NULL for show_unknown", () => {
        expect(assembleSpecialFilterAttributeFilter("show_unknown")).toContain(
            `"Media"."specialFilterAttribute" IS NULL`
        )
    })

    test("matches exact attribute and escapes quotes", () => {
        expect(assembleSpecialFilterAttributeFilter("solo")).toContain(
            `"Media"."specialFilterAttribute" = 'solo'`
        )
        expect(assembleSpecialFilterAttributeFilter("o'reilly")).toContain(
            `'o''reilly'`
        )
    })
})

describe("assembleOrientationFilter", () => {
    test("returns empty string for both", () => {
        expect(assembleOrientationFilter("both")).toBe("")
    })

    test("checks height >= width for vertical", () => {
        expect(assembleOrientationFilter("vertical")).toContain(
            `"Media"."height" >= "Media"."width"`
        )
    })

    test("checks width >= height for horizontal", () => {
        expect(assembleOrientationFilter("horizontal")).toContain(
            `"Media"."width" >= "Media"."height"`
        )
    })
})

describe("assembleCountOfTagsFilter", () => {
    test("returns empty string for negative values", () => {
        expect(assembleCountOfTagsFilter(-1)).toBe("")
    })

    test("returns HAVING COUNT clause for >= 0", () => {
        expect(assembleCountOfTagsFilter(0)).toContain(
            `HAVING COUNT("Tags"."id") = 0`
        )
        expect(assembleCountOfTagsFilter(2)).toContain(
            `HAVING COUNT("Tags"."id") = 2`
        )
    })
})

describe("generateTagsFilterParts", () => {
    test("returns empty parts when tags is empty", () => {
        expect(generateTagsFilterParts([], false, false)).toEqual({
            cte: "",
            whereClause: ""
        })
    })

    test("builds simple IN clause without traverse or includeTaggedTags", () => {
        const parts = generateTagsFilterParts([10, 20], false, false)
        expect(parts.cte).toBe("")
        expect(parts.whereClause).toContain(`"_MediaToTags"."B" IN (10,20)`)
        expect(parts.whereClause).not.toContain("_TagToTag")
    })

    test("builds recursive CTE when traverse is true", () => {
        const parts = generateTagsFilterParts([10], true, false)
        expect(parts.cte).toContain("WITH RECURSIVE tag_tree(id)")
        expect(parts.whereClause).toContain(
            `"_MediaToTags"."B" IN (SELECT id FROM tag_tree)`
        )
    })

    test("includes _TagToTag subquery when includeTaggedTags is true", () => {
        const parts = generateTagsFilterParts([10], false, true)
        expect(parts.whereClause).toContain(`FROM "_TagToTag"`)
        expect(parts.whereClause).toContain(`WHERE "_TagToTag"."B" IN (10)`)
    })
})
