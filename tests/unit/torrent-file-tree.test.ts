import { describe, expect, test } from "bun:test"

import {
    applyRangeSelection,
    buildTorrentFileTree,
    classifyMediaKind,
    collectFolderPaths,
    collectInitialExpandedPaths,
    collectTreeFilePaths,
    filterTorrentFileTree,
    flattenVisibleFiles,
    getFolderCheckState,
    type TorrentTreeFolderNode
} from "../../_frontend/src/components/Popups/ImportPopup/torrentFileTree"

const sampleFiles = [
    { name: "Pack/Set 10/clip2.mp4", length: 200 },
    { name: "Pack/Set 2/clip10.mp4", length: 500 },
    { name: "Pack/Set 2/clip2.mp4", length: 300 },
    { name: "Pack/Set 2/cover.jpg", length: 50 },
    { name: "Pack/readme.txt", length: 10 },
    { name: "loose.webm", length: 100 }
]

describe("classifyMediaKind", () => {
    test("classifies video, image, and non-media extensions", () => {
        expect(classifyMediaKind("Pack/video.MP4")).toBe("video")
        expect(classifyMediaKind("Pack/photo.webp")).toBe("image")
        expect(classifyMediaKind("Pack/readme.txt")).toBe("other")
        expect(classifyMediaKind("Pack/noext")).toBe("other")
        expect(classifyMediaKind("Pack/.hidden")).toBe("other")
    })
})

describe("buildTorrentFileTree", () => {
    test("builds nested folders, sorts folders first with natural ordering, and aggregates stats", () => {
        const tree = buildTorrentFileTree(sampleFiles)

        expect(tree.map(n => n.name)).toEqual(["Pack", "loose.webm"])

        const pack = tree[0] as TorrentTreeFolderNode
        expect(pack.kind).toBe("folder")
        expect(pack.fileCount).toBe(5)
        expect(pack.totalBytes).toBe(1060)
        expect(pack.children.map(c => c.name)).toEqual([
            "Set 2",
            "Set 10",
            "readme.txt"
        ])

        const set2 = pack.children[0] as TorrentTreeFolderNode
        expect(set2.children.map(c => c.name)).toEqual([
            "clip2.mp4",
            "clip10.mp4",
            "cover.jpg"
        ])
        expect(set2.filePaths).toEqual([
            "Pack/Set 2/clip2.mp4",
            "Pack/Set 2/clip10.mp4",
            "Pack/Set 2/cover.jpg"
        ])
    })
})

describe("filterTorrentFileTree", () => {
    test("filters out non-media files when mediaOnly is enabled", () => {
        const tree = buildTorrentFileTree(sampleFiles)
        const filtered = filterTorrentFileTree(tree, {
            query: "",
            mediaOnly: true
        })

        const paths = collectTreeFilePaths(filtered)
        expect(paths).not.toContain("Pack/readme.txt")
        expect(paths).toContain("Pack/Set 2/cover.jpg")
        expect(paths).toContain("loose.webm")

        const pack = filtered[0] as TorrentTreeFolderNode
        expect(pack.fileCount).toBe(4)
        expect(pack.totalBytes).toBe(1050)
    })

    test("keeps matching folder and all its descendants while recomputing counts", () => {
        const tree = buildTorrentFileTree(sampleFiles)
        const filtered = filterTorrentFileTree(tree, {
            query: "Set 2",
            mediaOnly: true
        })

        expect(filtered.map(n => n.name)).toEqual(["Pack"])
        const pack = filtered[0] as TorrentTreeFolderNode
        expect(pack.children.map(c => c.name)).toEqual(["Set 2"])
        expect(pack.filePaths).toEqual([
            "Pack/Set 2/clip2.mp4",
            "Pack/Set 2/clip10.mp4",
            "Pack/Set 2/cover.jpg"
        ])
    })
})

describe("folder expansion, visibility, and selection state", () => {
    test("collectInitialExpandedPaths walks single-folder wrapper chains", () => {
        const wrappedTree = buildTorrentFileTree([
            { name: "Root/Sub/a.mp4", length: 10 },
            { name: "Root/Sub/b.mp4", length: 20 }
        ])
        const expanded = collectInitialExpandedPaths(wrappedTree)
        expect(expanded.has("Root")).toBe(true)
        expect(expanded.has("Root/Sub")).toBe(true)
    })

    test("getFolderCheckState returns unchecked, indeterminate, and checked", () => {
        const tree = buildTorrentFileTree(sampleFiles)
        const pack = tree[0] as TorrentTreeFolderNode
        const set2 = pack.children[0] as TorrentTreeFolderNode

        expect(getFolderCheckState(set2, new Set())).toBe("unchecked")
        expect(
            getFolderCheckState(set2, new Set(["Pack/Set 2/clip2.mp4"]))
        ).toBe("indeterminate")
        expect(getFolderCheckState(set2, new Set(set2.filePaths))).toBe(
            "checked"
        )
    })

    test("flattenVisibleFiles respects expanded paths and applyRangeSelection toggles ranges", () => {
        const tree = buildTorrentFileTree(sampleFiles)
        const expanded = new Set(collectFolderPaths(tree))
        const visible = flattenVisibleFiles(tree, expanded)

        expect(visible).toEqual([
            "Pack/Set 2/clip2.mp4",
            "Pack/Set 2/clip10.mp4",
            "Pack/Set 2/cover.jpg",
            "Pack/Set 10/clip2.mp4",
            "Pack/readme.txt",
            "loose.webm"
        ])

        const rangeSelected = applyRangeSelection(
            new Set(["Pack/Set 2/clip2.mp4"]),
            visible,
            "Pack/Set 2/clip2.mp4",
            "Pack/Set 10/clip2.mp4"
        )
        expect(Array.from(rangeSelected)).toEqual([
            "Pack/Set 2/clip2.mp4",
            "Pack/Set 2/clip10.mp4",
            "Pack/Set 2/cover.jpg",
            "Pack/Set 10/clip2.mp4"
        ])
    })
})
