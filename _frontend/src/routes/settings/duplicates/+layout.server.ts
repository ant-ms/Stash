import prisma from "$lib/server/prisma"

import type { LayoutServerLoad } from "./$types"

export const load: LayoutServerLoad = async () => {
    const [rawDuplicates, totalResult] = await Promise.all([
        prisma.$queryRaw`
            SELECT
                content_hash,
                ARRAY_AGG(id) AS media_ids
            FROM
                "Media"
            WHERE
                content_hash != 'IGNORED'
                AND content_hash != 'ERROR'
                AND content_hash IS NOT NULL
                AND "clustersId" != 3
            GROUP BY
                content_hash
            HAVING
                COUNT(*) > 1
            LIMIT 10
        ` as Promise<{ content_hash: string; media_ids: string[] }[]>,
        prisma.$queryRaw`
            SELECT COUNT(*)::int AS count FROM (
                SELECT content_hash
                FROM "Media"
                WHERE
                    content_hash != 'IGNORED'
                    AND content_hash != 'ERROR'
                    AND content_hash IS NOT NULL
                    AND "clustersId" != 3
                GROUP BY content_hash
                HAVING COUNT(*) > 1
            ) sub
        ` as Promise<{ count: number }[]>
    ])

    const hashes = rawDuplicates.map(d => d.content_hash)

    const allMedia =
        hashes.length > 0
            ? await prisma.media.findMany({
                  where: {
                      content_hash: { in: hashes }
                  },
                  include: {
                      tags: true,
                      cluster: {
                          select: {
                              id: true,
                              name: true,
                              icon: true
                          }
                      }
                  }
              })
            : []

    const mediaByHash = new Map<string, typeof allMedia>()
    for (const item of allMedia) {
        if (!item.content_hash) continue
        const list = mediaByHash.get(item.content_hash) ?? []
        list.push(item)
        mediaByHash.set(item.content_hash, list)
    }

    const duplicates = rawDuplicates.map(d => ({
        ...d,
        media: mediaByHash.get(d.content_hash) ?? []
    }))

    return {
        duplicates,
        totalDuplicates: totalResult[0]?.count ?? duplicates.length
    }
}
