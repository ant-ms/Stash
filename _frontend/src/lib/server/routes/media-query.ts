import type { Cookies } from "@sveltejs/kit"

import { PAGE_SIZE } from "$lib/constants"
import prisma from "$lib/server/prisma"

import { sortingMethods } from "../../../types"
import { protectEndpoint } from "../protect-endpoint"
import {
    assembleCountOfTagsFilter,
    assembleDurationFilter,
    assembleFavouritesOnlyFilter,
    assembleMinResolutionFilter,
    assembleOrientationFilter,
    assembleSpecialFilterAttributeFilter,
    generateTagsFilterParts
} from "./media-query-filters"

export const media_query_from_database = async (
    d: {
        cluster: string
        tags: number[]
        offset: number
        favouritesOnly: boolean
        specialFilterAttribute: string | null
        seed: number
        activeSortingMethod: number
        countOfTags: number
        minResolution: number | null
        durationMin: number
        durationMax: number
        traverse: boolean
        includeTaggedTags: boolean
        orientation: string
    },
    cookies: Cookies
) => {
    await protectEndpoint(d.cluster, cookies)

    const tagsFilterParts = generateTagsFilterParts(
        d.tags,
        d.traverse,
        d.includeTaggedTags
    )

    let isPool = false
    if (d.tags.length > 0) {
        const poolCheck = await prisma.smartTag.findFirst({
            where: {
                tagId: { in: d.tags },
                isPool: true
            }
        })
        if (poolCheck) isPool = true
    }

    return await prisma.$queryRawUnsafe(/*sql*/ `
        ${tagsFilterParts.cte}
        SELECT
            "Media"."id",
            "Media"."type",
            "Media"."name",
            "Media"."date",
            "Media"."createdDate",
            "Media"."height",
            "Media"."width",
            "Media"."source",
            "Media"."content_hash",
            "Media"."favourited",
            "Media"."groupedIntoNamesId",
            "Media"."specialFilterAttribute",
            "Media"."specialFilterAttributeGuess",
            "Media"."tagsGuess",
            "Media"."deleted",
            "Media"."sizeBytes"::text,
            "Media"."duration",
            STRING_AGG ("Tags"."id"::text, ',') as tags
        FROM
            "Media"
            LEFT JOIN "_MediaToTags" ON "_MediaToTags"."A" = "Media"."id"
            LEFT JOIN "Tags" ON "_MediaToTags"."B" = "Tags"."id"
        WHERE
            "Media"."clustersId" = (SELECT id FROM "Clusters" WHERE "Clusters".name = '${d.cluster}')
            AND "Media"."deleted" = false
            ${tagsFilterParts.whereClause}
            ${assembleFavouritesOnlyFilter(d.favouritesOnly)}
            ${assembleSpecialFilterAttributeFilter(d.specialFilterAttribute)}
            ${assembleMinResolutionFilter(d.minResolution)}
            ${assembleDurationFilter(d.durationMin, d.durationMax)}
            ${assembleOrientationFilter(d.orientation)}
        GROUP BY
            "Media"."id"
        ${assembleCountOfTagsFilter(d.countOfTags)}
        ${await assembleOrderBy(d, isPool)}
        LIMIT ${PAGE_SIZE}
        OFFSET ${d.offset}
    `)
}

const assembleOrderBy = async (
    d: {
        seed: number
        activeSortingMethod: number
    },
    isPool: boolean
) => {
    let method = d.activeSortingMethod
    if (isPool) {
        // Find the index for Date (ascending)
        const ascIndex = sortingMethods.findIndex(
            m => m.icon === "mdiSortCalendarAscending"
        )
        if (ascIndex !== -1) method = ascIndex
    }

    if (sortingMethods[method].icon === "mdiSort")
        await prisma.$executeRawUnsafe(/*sql*/ `
        SELECT setseed(${d.seed});
      `)
    return /*sql*/ `
      ORDER BY ${sortingMethods[method].orderBy}
    `
}
