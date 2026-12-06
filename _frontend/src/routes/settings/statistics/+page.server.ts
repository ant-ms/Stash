import prisma from "$lib/server/prisma"

import type { PageServerLoad } from "./$types"

export const load: PageServerLoad = async () => {
    const [
        totalMedia,
        deletedMedia,
        favouritesCount,
        imagesCount,
        videosCount,
        untaggedMedia,
        aggregates,
        totalTags,
        smartTagsCount,
        storiesCount,
        mediaSourcesCount,
        pendingJobs,
        failedJobs,
        clustersRaw,
        clusterSizesRaw,
        topTagsRaw
    ] = await Promise.all([
        prisma.media.count({ where: { deleted: false } }),
        prisma.media.count({ where: { deleted: true } }),
        prisma.media.count({ where: { deleted: false, favourited: true } }),
        prisma.media.count({
            where: { deleted: false, type: { startsWith: "image" } }
        }),
        prisma.media.count({
            where: { deleted: false, type: { startsWith: "video" } }
        }),
        prisma.media.count({
            where: { deleted: false, tags: { none: {} } }
        }),
        prisma.media.aggregate({
            where: { deleted: false },
            _sum: {
                sizeBytes: true,
                duration: true
            },
            _avg: {
                sizeBytes: true,
                duration: true
            }
        }),
        prisma.tags.count(),
        prisma.smartTag.count(),
        prisma.story.count(),
        prisma.mediaSource.count(),
        prisma.job.count({
            where: { status: { in: ["created", "running"] } }
        }),
        prisma.job.count({
            where: { status: "failed" }
        }),
        prisma.clusters.findMany({
            select: {
                id: true,
                name: true,
                type: true,
                _count: {
                    select: {
                        Media: { where: { deleted: false } }
                    }
                }
            },
            orderBy: { sortOrder: "asc" }
        }),
        prisma.media.groupBy({
            by: ["clustersId"],
            where: { deleted: false },
            _sum: { sizeBytes: true }
        }),
        prisma.tags.findMany({
            select: {
                id: true,
                tag: true,
                _count: {
                    select: {
                        media: { where: { deleted: false } }
                    }
                }
            },
            orderBy: {
                media: { _count: "desc" }
            },
            take: 10
        })
    ])

    const sizeByCluster = new Map<number, number>(
        clusterSizesRaw.map(row => [
            row.clustersId,
            Number(row._sum.sizeBytes ?? 0n)
        ])
    )

    const clusters = clustersRaw
        .map(c => ({
            id: c.id,
            name: c.name,
            type: c.type,
            mediaCount: c._count.Media,
            sizeBytes: sizeByCluster.get(c.id) ?? 0
        }))
        .sort((a, b) => b.mediaCount - a.mediaCount)

    const topTags = topTagsRaw
        .map(t => ({
            id: t.id,
            name: t.tag,
            count: t._count.media
        }))
        .filter(t => t.count > 0)

    const otherMedia = Math.max(0, totalMedia - imagesCount - videosCount)

    return {
        countOfMedia: totalMedia,
        deletedMedia,
        favouritesCount,
        imagesCount,
        videosCount,
        otherMedia,
        untaggedMedia,
        totalSizeBytes: Number(aggregates._sum.sizeBytes ?? 0n),
        avgSizeBytes: Number(aggregates._avg.sizeBytes ?? 0),
        totalDurationSeconds: aggregates._sum.duration ?? 0,
        avgDurationSeconds: Math.round(aggregates._avg.duration ?? 0),
        totalTags,
        smartTagsCount,
        storiesCount,
        mediaSourcesCount,
        pendingJobs,
        failedJobs,
        clusters,
        topTags
    }
}
