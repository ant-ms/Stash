import { describe, expect, spyOn, test } from "bun:test"
import assembleTagHierarchyMap from "../../../_frontend/src/lib/helpers/assembleTagHierarchyMap"

type TagInput = {
    id: number
    tag: string
    icon: string | null
    parentId: number | null
    clusterId: number
    mediaCount: number
}

function makeTag(overrides: Partial<TagInput> & { id: number }): TagInput {
    return {
        tag: `tag-${overrides.id}`,
        icon: null,
        parentId: null,
        clusterId: 1,
        mediaCount: 0,
        ...overrides
    }
}

describe("assembleTagHierarchyMap", () => {
    test("returns an empty map for empty input", () => {
        expect(assembleTagHierarchyMap([])).toEqual({})
    })

    test("initializes flat root tags with default extended fields", () => {
        const input = [
            makeTag({ id: 1, tag: "nature", icon: "mdiTree", mediaCount: 5 }),
            makeTag({ id: 2, tag: "city", icon: null, mediaCount: 3 })
        ]

        const map = assembleTagHierarchyMap(input as any)

        expect(Object.keys(map)).toEqual(["1", "2"])
        expect(map[1]).toEqual({
            ...input[0],
            children: [],
            indirectCount: 0,
            indirectIcon: null
        })
        expect(map[2]).toEqual({
            ...input[1],
            children: [],
            indirectCount: 0,
            indirectIcon: null
        })
    })

    test("builds multi-level parent-child hierarchy regardless of input order", () => {
        // Child and grandchild appear before parent in the input array
        const input = [
            makeTag({ id: 3, tag: "oak", parentId: 2 }),
            makeTag({ id: 2, tag: "trees", parentId: 1 }),
            makeTag({ id: 4, tag: "flowers", parentId: 1 }),
            makeTag({ id: 1, tag: "nature", parentId: null })
        ]

        const map = assembleTagHierarchyMap(input as any)

        expect(map[1].children.map(c => c.id)).toEqual([2, 4])
        expect(map[2].children.map(c => c.id)).toEqual([3])
        expect(map[3].children).toEqual([])
        expect(map[4].children).toEqual([])
        // Children are references to the same objects in tagMap
        expect(map[1].children[0]).toBe(map[2])
        expect(map[2].children[0]).toBe(map[3])
    })

    test("propagates indirectIcon down through descendants", () => {
        const input = [
            makeTag({ id: 1, tag: "root", icon: "mdiStar", parentId: null }),
            makeTag({ id: 2, tag: "mid", icon: null, parentId: 1 }),
            makeTag({ id: 3, tag: "leaf", icon: null, parentId: 2 })
        ]

        const map = assembleTagHierarchyMap(input as any)

        expect(map[1].indirectIcon).toBeNull()
        expect(map[2].indirectIcon).toBe("mdiStar")
        expect(map[3].indirectIcon).toBe("mdiStar")
    })

    test("child own icon overrides ancestor icon for deeper descendants", () => {
        const input = [
            makeTag({ id: 1, tag: "root", icon: "mdiStar", parentId: null }),
            makeTag({ id: 2, tag: "mid", icon: "mdiHeart", parentId: 1 }),
            makeTag({ id: 3, tag: "leaf", icon: null, parentId: 2 })
        ]

        const map = assembleTagHierarchyMap(input as any)

        expect(map[1].indirectIcon).toBeNull()
        expect(map[2].indirectIcon).toBe("mdiStar")
        expect(map[3].indirectIcon).toBe("mdiHeart")
    })

    test("leaves indirectIcon null when no ancestor has an icon", () => {
        const input = [
            makeTag({ id: 1, tag: "root", icon: null, parentId: null }),
            makeTag({ id: 2, tag: "child", icon: null, parentId: 1 })
        ]

        const map = assembleTagHierarchyMap(input as any)

        expect(map[1].indirectIcon).toBeNull()
        expect(map[2].indirectIcon).toBeNull()
    })

    test("handles missing parentId gracefully and logs an error", () => {
        const errorSpy = spyOn(console, "error").mockImplementation(() => {})
        try {
            const input = [
                makeTag({ id: 10, tag: "orphan", parentId: 999 })
            ]

            const map = assembleTagHierarchyMap(input as any)

            expect(map[10]).toBeDefined()
            expect(map[10].children).toEqual([])
            expect(errorSpy).toHaveBeenCalledTimes(1)
            expect(errorSpy).toHaveBeenCalledWith(
                "Tag with ID",
                10,
                "does not exist"
            )
        } finally {
            errorSpy.mockRestore()
        }
    })

    test("does not mutate input objects", () => {
        const original = makeTag({ id: 1, icon: "mdiTag" })
        const snapshot = { ...original }

        assembleTagHierarchyMap([original] as any)

        expect(original).toEqual(snapshot)
        expect("children" in original).toBe(false)
    })
})
