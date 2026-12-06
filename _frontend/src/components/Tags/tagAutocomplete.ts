import FuzzySearch from "fuzzy-search"

export interface AutocompleteTag {
    id: number
    tag: string
    icon?: string | null
    count?: number
}

export function searchTags<T extends AutocompleteTag>(
    tags: T[],
    query: string,
    limit = 10
): T[] {
    if (!query || !query.trim()) return []
    const searcher = new FuzzySearch(tags, ["tag"], {
        caseSensitive: false,
        sort: true
    })
    return searcher.search(query.trim()).slice(0, limit)
}

export type AutocompleteKeyAction<T> =
    | { type: "move"; nextIndex: number; preventDefault: true }
    | { type: "select"; tag: T; preventDefault: true }
    | { type: "close"; preventDefault: true }
    | { type: "reset" }
    | { type: "noop" }

export function resolveAutocompleteKey<T>(
    key: string,
    results: T[],
    selectionIndex: number
): AutocompleteKeyAction<T> {
    switch (key) {
        case "ArrowUp": {
            if (results.length === 0) return { type: "noop" }
            const nextIndex = selectionIndex <= 0 ? 0 : selectionIndex - 1
            return { type: "move", nextIndex, preventDefault: true }
        }
        case "ArrowDown": {
            if (results.length === 0) return { type: "noop" }
            const nextIndex =
                selectionIndex < 0
                    ? 0
                    : Math.min(selectionIndex + 1, results.length - 1)
            return { type: "move", nextIndex, preventDefault: true }
        }
        case "Enter":
        case "Tab": {
            if (results.length === 0) return { type: "noop" }
            const idx =
                selectionIndex >= 0 && selectionIndex < results.length
                    ? selectionIndex
                    : 0
            return { type: "select", tag: results[idx], preventDefault: true }
        }
        case "Escape":
            return { type: "close", preventDefault: true }
        default:
            return { type: "reset" }
    }
}
