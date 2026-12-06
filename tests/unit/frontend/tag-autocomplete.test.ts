import { describe, expect, test } from "bun:test"
import {
    resolveAutocompleteKey,
    searchTags,
    type AutocompleteTag
} from "../../../_frontend/src/components/Tags/tagAutocomplete"

const sampleTags: AutocompleteTag[] = [
    { id: 1, tag: "Animals", count: 10 },
    { id: 2, tag: "Cats", count: 5 },
    { id: 3, tag: "Dogs", count: 4 },
    { id: 4, tag: "Caterpillar", count: 1 },
    { id: 5, tag: "Vacation", count: 2 }
]

describe("tagAutocomplete > searchTags", () => {
    test("returns empty array for empty or whitespace query", () => {
        expect(searchTags(sampleTags, "")).toEqual([])
        expect(searchTags(sampleTags, "   ")).toEqual([])
    })

    test("matches tags case-insensitively and sorts by relevance", () => {
        const matches = searchTags(sampleTags, "cat")
        expect(matches.map(t => t.tag)).toEqual(["Cats", "Caterpillar", "Vacation"])
    })

    test("respects limit parameter", () => {
        const matches = searchTags(sampleTags, "a", 2)
        expect(matches).toHaveLength(2)
    })
})

describe("tagAutocomplete > resolveAutocompleteKey", () => {
    const results = sampleTags.slice(0, 3)

    test("Enter selects first result when selectionIndex is -1 or 0", () => {
        expect(resolveAutocompleteKey("Enter", results, -1)).toEqual({
            type: "select",
            tag: results[0],
            preventDefault: true
        })
        expect(resolveAutocompleteKey("Enter", results, 0)).toEqual({
            type: "select",
            tag: results[0],
            preventDefault: true
        })
    })

    test("Enter and Tab select currently highlighted item", () => {
        expect(resolveAutocompleteKey("Enter", results, 2)).toEqual({
            type: "select",
            tag: results[2],
            preventDefault: true
        })
        expect(resolveAutocompleteKey("Tab", results, 1)).toEqual({
            type: "select",
            tag: results[1],
            preventDefault: true
        })
    })

    test("Enter and Tab are no-ops when results are empty", () => {
        expect(resolveAutocompleteKey("Enter", [], 0)).toEqual({ type: "noop" })
        expect(resolveAutocompleteKey("Tab", [], 0)).toEqual({ type: "noop" })
    })

    test("ArrowDown clamps to last result instead of overflowing", () => {
        expect(resolveAutocompleteKey("ArrowDown", results, -1)).toEqual({
            type: "move",
            nextIndex: 0,
            preventDefault: true
        })
        expect(resolveAutocompleteKey("ArrowDown", results, 1)).toEqual({
            type: "move",
            nextIndex: 2,
            preventDefault: true
        })
        expect(resolveAutocompleteKey("ArrowDown", results, 2)).toEqual({
            type: "move",
            nextIndex: 2,
            preventDefault: true
        })
    })

    test("ArrowUp clamps to 0", () => {
        expect(resolveAutocompleteKey("ArrowUp", results, 2)).toEqual({
            type: "move",
            nextIndex: 1,
            preventDefault: true
        })
        expect(resolveAutocompleteKey("ArrowUp", results, 0)).toEqual({
            type: "move",
            nextIndex: 0,
            preventDefault: true
        })
    })

    test("Escape closes dropdown and typing resets selection", () => {
        expect(resolveAutocompleteKey("Escape", results, 1)).toEqual({
            type: "close",
            preventDefault: true
        })
        expect(resolveAutocompleteKey("a", results, 2)).toEqual({
            type: "reset"
        })
    })
})
