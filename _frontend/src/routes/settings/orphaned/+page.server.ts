import fs from "fs/promises"

import prisma from "$lib/server/prisma"

import type { PageServerLoad } from "./$types"

export const load: PageServerLoad = async () => {
    // Start reading the directory and querying the database in parallel
    const [filesInMedia, mediaRecords] = await Promise.all([
        fs.readdir("./media/", { withFileTypes: true }),
        prisma.media.findMany({
            select: { id: true }
        })
    ])

    // Convert media IDs to a Set for faster lookup
    const mediaIdSet = new Set(mediaRecords.map(record => record.id))

    const unimported = filesInMedia
        .filter(file => file.isFile())
        .map(file => ({
            rawName: file.name,
            baseName: file.name.split(".")[0]
        }))
        .filter(file => !mediaIdSet.has(file.baseName))

    const withMtime = await Promise.all(
        unimported.map(async file => {
            const stat = await fs.stat(`./media/${file.rawName}`)
            return { baseName: file.baseName, mtimeMs: stat.mtimeMs }
        })
    )

    return {
        // Filter files that are not in the mediaIdSet, newest first
        unimportedFiles: withMtime
            .sort((a, b) => b.mtimeMs - a.mtimeMs)
            .map(file => file.baseName)
            .slice(0, 10)
    }
}
