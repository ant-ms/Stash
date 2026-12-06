import { describe, expect, test } from "bun:test"
import {
    MEDIA_ROOT,
    PAGE_SIZE,
    SUBJECT_TYPES,
    THUMBNAIL_ROOT,
    TORRENT_ROOT
} from "../../../_frontend/src/lib/constants"
import { setMethods, sortingMethods } from "../../../_frontend/src/types"

describe("frontend constants", () => {
    test("SUBJECT_TYPES contains expected options with unique values and icons", () => {
        expect(SUBJECT_TYPES.map(s => s.value)).toEqual([
            null,
            "solo",
            "two",
            "three",
            "group",
            "show_unknown"
        ])
        for (const entry of SUBJECT_TYPES) {
            expect(entry.icon).toStartWith("mdi")
        }
        const icons = new Set(SUBJECT_TYPES.map(s => s.icon))
        expect(icons.size).toBe(SUBJECT_TYPES.length)
    })

    test("pagination and root path constants", () => {
        expect(PAGE_SIZE).toBe(200)
        expect(MEDIA_ROOT).toBe("./media")
        expect(THUMBNAIL_ROOT).toBe("./thumbnails")
        expect(TORRENT_ROOT).toBe("/app/torrent")
    })
})

describe("frontend types constants", () => {
    test("sortingMethods defines valid SQL order clauses and unique titles", () => {
        expect(sortingMethods.length).toBeGreaterThanOrEqual(6)

        const titles = new Set(sortingMethods.map(m => m.title))
        expect(titles.size).toBe(sortingMethods.length)

        for (const method of sortingMethods) {
            expect(method.icon).toStartWith("mdi")
            expect(method.title.length).toBeGreaterThan(0)
            expect(method.orderBy).toBeTruthy()
        }

        const randomMethod = sortingMethods.find(m => m.id === "Random")
        expect(randomMethod).toBeDefined()
        expect(randomMethod?.orderBy).toBe("RANDOM()")
    })

    test("setMethods defines OR and AND modes", () => {
        expect(setMethods.map(m => m.title)).toEqual(["OR", "AND"])
        for (const method of setMethods) {
            expect(method.icon).toStartWith("mdi")
        }
    })
})
