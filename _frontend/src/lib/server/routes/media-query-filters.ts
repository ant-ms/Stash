/**
 * Pure SQL filter builder helpers for media and tag queries.
 */

export const assembleMinResolutionFilter = (minResolution: number | null) => {
    if (!minResolution || !Number.isFinite(minResolution)) return ""
    return /*sql*/ `
    AND (
        "Media"."width" >= ${minResolution}
        AND
        "Media"."height" >= ${minResolution}
    )
  `
}

export const generateTagsFilterParts = (
    tags: number[],
    traverse: boolean,
    includeTaggedTags: boolean
): { cte: string; whereClause: string } => {
    if (tags.length === 0) return { cte: "", whereClause: "" }
    const baseList = tags.filter(t => Number.isFinite(t)).join(",")
    if (!baseList) return { cte: "", whereClause: "" }

    // 1) If traverse: build a recursive CTE to get all descendant tags
    let cte = ""
    let tagSource = `(${baseList})`
    if (traverse) {
        cte = `
    WITH RECURSIVE tag_tree(id) AS (
      SELECT id FROM "Tags" WHERE id IN (${baseList})
      UNION ALL
      SELECT c.id
      FROM "Tags" c
      JOIN tag_tree t ON c."parentId" = t.id
    )`
        tagSource = `(SELECT id FROM tag_tree)`
    }

    // 2) Build the pivot-table predicates:
    //    - B = tag.id in our set
    //    - if includeTaggedTags: tags that are tagged with our target tags
    const predicates = [`"_MediaToTags"."B" IN ${tagSource}`]
    if (includeTaggedTags) {
        predicates.push(`"_MediaToTags"."B" IN (
            SELECT "_TagToTag"."A"
            FROM "_TagToTag"
            WHERE "_TagToTag"."B" IN (${baseList})
        )`)
    }
    const pivotWhere = predicates.join(" OR ")

    // 3) Return components separately
    return {
        cte,
        whereClause: /*sql*/ `
    AND "Media"."id" IN (
      SELECT "_MediaToTags"."A"
      FROM "_MediaToTags"
      WHERE ${pivotWhere}
    )
    `
    }
}

export const assembleFavouritesOnlyFilter = (favouritesOnly: boolean) => {
    if (!favouritesOnly) return ""
    return /*sql*/ `
      AND "Media"."favourited" = true
    `
}

export const assembleSpecialFilterAttributeFilter = (
    specialFilterAttribute: string | null
) => {
    if (!specialFilterAttribute) return ""
    if (specialFilterAttribute === "show_unknown")
        return /*sql*/ `
        AND "Media"."specialFilterAttribute" IS NULL
      `
    const escaped = specialFilterAttribute.replace(/'/g, "''")
    return /*sql*/ `
      AND "Media"."specialFilterAttribute" = '${escaped}'
    `
}

export const assembleCountOfTagsFilter = (countOfTags: number) => {
    if (!Number.isFinite(countOfTags) || countOfTags < 0) return ""
    return /*sql*/ `
        HAVING COUNT("Tags"."id") = ${countOfTags}
    `
}

export const assembleDurationFilter = (
    durationMin: number,
    durationMax: number
) => {
    const min = Number.isFinite(durationMin) ? durationMin : 0
    const max = Number.isFinite(durationMax) ? durationMax : 60

    if (min <= 0 && max >= 60) return ""
    if (min > max) return /*sql*/ `AND FALSE`
    if (min <= 0 && max <= 0)
        return /*sql*/ `
        AND "Media"."type" LIKE 'image%'
    `
    if (min <= 0)
        return /*sql*/ `
        AND ("Media"."type" LIKE 'image%' OR ("Media"."type" LIKE 'video%' AND "Media"."duration" <= ${max * 60}))
    `
    if (max >= 60)
        return /*sql*/ `
        AND "Media"."type" LIKE 'video%' AND "Media"."duration" >= ${min * 60}
    `
    return /*sql*/ `
        AND "Media"."type" LIKE 'video%' AND "Media"."duration" >= ${min * 60} AND "Media"."duration" <= ${max * 60}
    `
}

export const assembleOrientationFilter = (orientation: string) => {
    if (orientation === "vertical")
        return /*sql*/ `
            AND "Media"."height" >= "Media"."width"
        `
    if (orientation === "horizontal")
        return /*sql*/ `
            AND "Media"."width" >= "Media"."height"
        `
    return ""
}
