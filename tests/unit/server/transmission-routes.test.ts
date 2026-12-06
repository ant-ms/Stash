import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test"

import {
    mockCreatePostUploadJobs,
    mockCreatePreUploadMediaEntry,
    mockPrisma,
    resetAllMocks
} from "./_mocks"

const {
    createPostMoveJobs,
    getAllCompletedTorrents,
    getAllSeedingTorrents,
    moveTorrentPath,
    moveTorrentPathToStashTorrentFolder,
    renameTorrentPath,
    setFilesWantedForTorrent,
    transmissionCreatePreUploadMediaEntry
} = await import("../../../_frontend/src/lib/server/routes/transmission")

const originalFetch = globalThis.fetch

const SETTINGS: Record<string, string> = {
    TRANSMISSION_ENDPOINT: "http://transmission.local/rpc",
    TRANSMISSION_STASH_DATA_LOCATION: "/stash/data",
    TRANSMISSION_STASH_TORRENT_LOCATION: "/stash/torrents"
}

describe("routes/transmission", () => {
    beforeEach(() => {
        resetAllMocks()
        mockPrisma.settingsKeyValuePairs.findUniqueOrThrow.mockImplementation(
            async ({ where }: any) => ({
                key: where.key,
                value: SETTINGS[where.key]
            })
        )
    })

    afterEach(() => {
        globalThis.fetch = originalFetch
    })

    test("getAllCompletedTorrents handles 409 session negotiation, filters, and sorts by addedDate", async () => {
        let calls = 0
        globalThis.fetch = mock(async (_url: any, init: any) => {
            calls++
            if (calls === 1) {
                return new Response("", {
                    status: 409,
                    headers: { "X-Transmission-Session-Id": "sess-xyz" }
                })
            }
            expect(init.headers["X-Transmission-Session-Id"]).toBe("sess-xyz")
            return new Response(
                JSON.stringify({
                    result: "success",
                    arguments: {
                        torrents: [
                            {
                                id: 1,
                                name: "newer",
                                status: 6,
                                downloadDir: "/downloads",
                                addedDate: 200,
                                files: []
                            },
                            {
                                id: 2,
                                name: "older",
                                status: 0,
                                downloadDir: "/downloads",
                                addedDate: 100,
                                files: []
                            },
                            {
                                id: 3,
                                name: "downloading",
                                status: 4,
                                downloadDir: "/downloads",
                                addedDate: 50,
                                files: []
                            },
                            {
                                id: 4,
                                name: "already-in-stash",
                                status: 6,
                                downloadDir: "/stash/data",
                                addedDate: 10,
                                files: []
                            }
                        ]
                    }
                }),
                { status: 200 }
            )
        }) as any

        const torrents = await getAllCompletedTorrents({})
        expect(calls).toBe(2)
        expect(torrents.map(t => t.id)).toEqual([2, 1])
    })

    test("getAllSeedingTorrents returns only torrents in stash data location", async () => {
        globalThis.fetch = mock(async () =>
            new Response(
                JSON.stringify({
                    result: "success",
                    arguments: {
                        torrents: [
                            { id: 1, downloadDir: "/stash/data" },
                            { id: 2, downloadDir: "/downloads" }
                        ]
                    }
                }),
                { status: 200 }
            )
        ) as any

        const seeding = await getAllSeedingTorrents({})
        expect(seeding).toEqual([{ id: 1, downloadDir: "/stash/data" }] as any)
    })

    test("throws on non-ok HTTP status or non-success RPC result", async () => {
        globalThis.fetch = mock(
            async () =>
                new Response("error", { status: 500, statusText: "Server Error" })
        ) as any
        await expect(getAllSeedingTorrents({})).rejects.toThrow(
            "Transmission API error: 500 Server Error"
        )

        globalThis.fetch = mock(
            async () =>
                new Response(JSON.stringify({ result: "invalid argument" }), {
                    status: 200
                })
        ) as any
        await expect(getAllSeedingTorrents({})).rejects.toThrow(
            "Transmission API error: invalid argument"
        )
    })

    test("renameTorrentPath, moveTorrentPath, and moveTorrentPathToStashTorrentFolder send expected RPC payloads", async () => {
        const sentBodies: any[] = []
        globalThis.fetch = mock(async (_url: any, init: any) => {
            sentBodies.push(JSON.parse(init.body))
            return new Response(JSON.stringify({ result: "success" }), {
                status: 200
            })
        }) as any

        await renameTorrentPath({
            id: 7,
            oldFileName: "a.mp4",
            newFileName: "b.mp4"
        })
        await moveTorrentPath({ id: 7 })
        await moveTorrentPathToStashTorrentFolder({ id: 7 })

        expect(sentBodies[0]).toEqual({
            method: "torrent-rename-path",
            arguments: { ids: [7], path: "a.mp4", name: "b.mp4" }
        })
        expect(sentBodies[1]).toEqual({
            method: "torrent-set-location",
            arguments: { ids: [7], location: "/stash/data", move: true }
        })
        expect(sentBodies[2]).toEqual({
            method: "torrent-set-location",
            arguments: { ids: [7], location: "/stash/torrents", move: true }
        })
    })

    test("setFilesWantedForTorrent computes files-unwanted complement", async () => {
        const sentBodies: any[] = []
        globalThis.fetch = mock(async (_url: any, init: any) => {
            const body = JSON.parse(init.body)
            sentBodies.push(body)
            if (body.method === "torrent-get") {
                return new Response(
                    JSON.stringify({
                        result: "success",
                        arguments: {
                            torrents: [{ files: [{}, {}, {}, {}] }]
                        }
                    }),
                    { status: 200 }
                )
            }
            return new Response(JSON.stringify({ result: "success" }), {
                status: 200
            })
        }) as any

        await setFilesWantedForTorrent({ torrentId: 3, fileIndicies: [1, 3] })

        expect(sentBodies[1]).toEqual({
            method: "torrent-set",
            arguments: {
                ids: [3],
                "files-wanted": [1, 3],
                "files-unwanted": [0, 2]
            }
        })
    })

    test("transmissionCreatePreUploadMediaEntry detects mime type and delegates", async () => {
        const res = await transmissionCreatePreUploadMediaEntry({
            name: "clip.mp4",
            clusterName: "videos",
            tagIds: [4],
            downloadDir: "/downloads/batch"
        })

        expect(res).toEqual({ id: "pre-upload-1" })
        expect(mockCreatePreUploadMediaEntry).toHaveBeenCalledWith({
            name: "clip.mp4",
            type: "video/mp4",
            clusterName: "videos",
            tagIds: [4]
        })
    })

    test("createPostMoveJobs looks up media type and schedules post-upload jobs", async () => {
        mockPrisma.media.findUniqueOrThrow.mockImplementationOnce(async () => ({
            id: "m10",
            type: "video/webm"
        }))

        await createPostMoveJobs({ mediaId: "m10" })

        expect(mockPrisma.media.findUniqueOrThrow).toHaveBeenCalledWith({
            where: { id: "m10" }
        })
        expect(mockCreatePostUploadJobs).toHaveBeenCalledWith(
            "m10",
            "video/webm"
        )
    })
})
