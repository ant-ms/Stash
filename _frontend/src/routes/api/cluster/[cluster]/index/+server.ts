import { json } from "@sveltejs/kit"

import prisma from "$lib/server/prisma"

import type { RequestHandler } from "./$types"

type CollectionIndexRow = {
    tagid: number
    tag: string
    mediaid: string | null
    directCount: number
    hasChildren: boolean
}

export const GET: RequestHandler = async ({ params, url }) => {
    const clusterId = Number(params.cluster)
    if (!Number.isInteger(clusterId) || clusterId <= 0) {
        return json({ error: "Invalid cluster id" }, { status: 400 })
    }

    const parentIdParam = url?.searchParams?.get("parentId")
    let parentId: number | null = null
    if (parentIdParam !== null && parentIdParam !== undefined && parentIdParam !== "") {
        const parsed = Number(parentIdParam)
        if (!Number.isInteger(parsed) || parsed <= 0) {
            return json({ error: "Invalid parentId" }, { status: 400 })
        }
        parentId = parsed
    }

    const rows =
        parentId === null
            ? await prisma.$queryRaw<CollectionIndexRow[]>`
                WITH RECURSIVE tag_tree AS (
                    SELECT t."id" AS root_id, t."id" AS descendant_id
                    FROM "Tags" t
                    JOIN "_ClustersToTags" ct ON ct."B" = t."id"
                    WHERE ct."A" = ${clusterId}
                      AND t."parentId" IS NULL
                    UNION ALL
                    SELECT tt.root_id, child."id" AS descendant_id
                    FROM tag_tree tt
                    JOIN "Tags" child ON child."parentId" = tt.descendant_id
                )
                SELECT
                    t."id" AS tagid,
                    t."tag" AS tag,
                    COALESCE(direct_media."id", descendant_media."id") AS mediaid,
                    COALESCE(direct_counts.cnt, 0)::int AS "directCount",
                    EXISTS (
                        SELECT 1
                        FROM "Tags" c
                        JOIN "_ClustersToTags" cct ON cct."B" = c."id"
                        WHERE c."parentId" = t."id"
                          AND cct."A" = ${clusterId}
                    ) AS "hasChildren"
                FROM "Tags" t
                JOIN "_ClustersToTags" ct ON ct."B" = t."id"
                LEFT JOIN LATERAL (
                    SELECT m."id"
                    FROM "_MediaToTags" mt
                    JOIN "Media" m ON m."id" = mt."A"
                    WHERE mt."B" = t."id"
                      AND m."deleted" = FALSE
                      AND m."clustersId" = ${clusterId}
                    ORDER BY m."date" DESC
                    LIMIT 1
                ) AS direct_media ON TRUE
                LEFT JOIN LATERAL (
                    SELECT m."id"
                    FROM tag_tree tt
                    JOIN "_MediaToTags" mt ON mt."B" = tt.descendant_id
                    JOIN "Media" m ON m."id" = mt."A"
                    WHERE tt.root_id = t."id"
                      AND tt.descendant_id <> t."id"
                      AND m."deleted" = FALSE
                      AND m."clustersId" = ${clusterId}
                    ORDER BY m."date" DESC
                    LIMIT 1
                ) AS descendant_media ON direct_media."id" IS NULL
                LEFT JOIN LATERAL (
                    SELECT COUNT(DISTINCT m."id")::int AS cnt
                    FROM "_MediaToTags" mt
                    JOIN "Media" m ON m."id" = mt."A"
                    WHERE mt."B" = t."id"
                      AND m."deleted" = FALSE
                      AND m."clustersId" = ${clusterId}
                ) AS direct_counts ON TRUE
                WHERE ct."A" = ${clusterId}
                  AND t."parentId" IS NULL
                ORDER BY t."tag" ASC
            `
            : await prisma.$queryRaw<CollectionIndexRow[]>`
                WITH RECURSIVE tag_tree AS (
                    SELECT t."id" AS root_id, t."id" AS descendant_id
                    FROM "Tags" t
                    JOIN "_ClustersToTags" ct ON ct."B" = t."id"
                    WHERE ct."A" = ${clusterId}
                      AND t."parentId" = ${parentId}
                    UNION ALL
                    SELECT tt.root_id, child."id" AS descendant_id
                    FROM tag_tree tt
                    JOIN "Tags" child ON child."parentId" = tt.descendant_id
                )
                SELECT
                    t."id" AS tagid,
                    t."tag" AS tag,
                    COALESCE(direct_media."id", descendant_media."id") AS mediaid,
                    COALESCE(direct_counts.cnt, 0)::int AS "directCount",
                    EXISTS (
                        SELECT 1
                        FROM "Tags" c
                        JOIN "_ClustersToTags" cct ON cct."B" = c."id"
                        WHERE c."parentId" = t."id"
                          AND cct."A" = ${clusterId}
                    ) AS "hasChildren"
                FROM "Tags" t
                JOIN "_ClustersToTags" ct ON ct."B" = t."id"
                LEFT JOIN LATERAL (
                    SELECT m."id"
                    FROM "_MediaToTags" mt
                    JOIN "Media" m ON m."id" = mt."A"
                    WHERE mt."B" = t."id"
                      AND m."deleted" = FALSE
                      AND m."clustersId" = ${clusterId}
                    ORDER BY m."date" DESC
                    LIMIT 1
                ) AS direct_media ON TRUE
                LEFT JOIN LATERAL (
                    SELECT m."id"
                    FROM tag_tree tt
                    JOIN "_MediaToTags" mt ON mt."B" = tt.descendant_id
                    JOIN "Media" m ON m."id" = mt."A"
                    WHERE tt.root_id = t."id"
                      AND tt.descendant_id <> t."id"
                      AND m."deleted" = FALSE
                      AND m."clustersId" = ${clusterId}
                    ORDER BY m."date" DESC
                    LIMIT 1
                ) AS descendant_media ON direct_media."id" IS NULL
                LEFT JOIN LATERAL (
                    SELECT COUNT(DISTINCT m."id")::int AS cnt
                    FROM "_MediaToTags" mt
                    JOIN "Media" m ON m."id" = mt."A"
                    WHERE mt."B" = t."id"
                      AND m."deleted" = FALSE
                      AND m."clustersId" = ${clusterId}
                ) AS direct_counts ON TRUE
                WHERE ct."A" = ${clusterId}
                  AND t."parentId" = ${parentId}
                ORDER BY t."tag" ASC
            `

    return json(rows)
}
