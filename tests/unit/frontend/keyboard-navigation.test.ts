import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test"

mock.module("$app/navigation", () => ({
    goto: () => {}
}))

const {
    neighborByElementsFromPoint,
    navigateInDirection,
    ensureElementVisibleWithMargin
} = await import("../../../_frontend/src/lib/client/keyboard-navigation")

type Rect = {
    left: number
    right: number
    top: number
    bottom: number
    width: number
    height: number
}

function makeRect(left: number, top: number, width: number, height: number): Rect {
    return {
        left,
        top,
        right: left + width,
        bottom: top + height,
        width,
        height
    }
}

function makeFakeElement(opts: {
    id?: string
    rect?: Rect
    matchesSelectors?: string[]
    closestMap?: Record<string, any>
    parentElement?: any
    scrollHeight?: number
    clientHeight?: number
    scrollWidth?: number
    clientWidth?: number
    scrollLeft?: number
    scrollTop?: number
    attributes?: Record<string, string>
} = {}) {
    const attrs = new Map<string, string>(Object.entries(opts.attributes ?? {}))
    const scrollIntoViewCalls: any[] = []
    const scrollToCalls: any[] = []

    const el: any = {
        id: opts.id ?? "",
        parentElement: opts.parentElement ?? null,
        scrollHeight: opts.scrollHeight ?? 100,
        clientHeight: opts.clientHeight ?? 100,
        scrollWidth: opts.scrollWidth ?? 100,
        clientWidth: opts.clientWidth ?? 100,
        scrollLeft: opts.scrollLeft ?? 0,
        scrollTop: opts.scrollTop ?? 0,
        scrollIntoViewCalls,
        scrollToCalls,
        getBoundingClientRect: () => opts.rect ?? makeRect(100, 100, 50, 50),
        matches: (sel: string) => (opts.matchesSelectors ?? []).includes(sel),
        closest: (sel: string) => (opts.closestMap ?? {})[sel] ?? null,
        setAttribute: (k: string, v: string) => attrs.set(k, v),
        removeAttribute: (k: string) => attrs.delete(k),
        getAttribute: (k: string) => attrs.get(k) ?? null,
        hasAttribute: (k: string) => attrs.has(k),
        scrollIntoView: (arg: any) => scrollIntoViewCalls.push(arg),
        scrollTo: (arg: any) => scrollToCalls.push(arg)
    }
    return el
}

const origWindow = (globalThis as any).window
const origDocument = (globalThis as any).document
const origGetComputedStyle = (globalThis as any).getComputedStyle

beforeEach(() => {
    ;(globalThis as any).window = { innerWidth: 800, innerHeight: 600 }
    ;(globalThis as any).getComputedStyle = () => ({
        overflowX: "visible",
        overflowY: "visible"
    })
})

afterEach(() => {
    ;(globalThis as any).window = origWindow
    ;(globalThis as any).document = origDocument
    ;(globalThis as any).getComputedStyle = origGetComputedStyle
})

describe("neighborByElementsFromPoint", () => {
    test("finds neighbor in all four directions", () => {
        const current = makeFakeElement({
            id: "center",
            rect: makeRect(200, 200, 40, 40),
            matchesSelectors: ["[data-navigable]"]
        })
        const target = makeFakeElement({
            id: "target",
            matchesSelectors: ["[data-navigable]"]
        })

        const directions = [
            { dir: "up" as const, expectedStart: [220, 198], hitAt: [220, 190] },
            { dir: "down" as const, expectedStart: [220, 242], hitAt: [220, 250] },
            { dir: "left" as const, expectedStart: [198, 220], hitAt: [190, 220] },
            { dir: "right" as const, expectedStart: [242, 220], hitAt: [250, 220] }
        ]

        for (const { dir, expectedStart, hitAt } of directions) {
            const probes: Array<[number, number]> = []
            const fakeDoc: any = {
                elementsFromPoint: (x: number, y: number) => {
                    probes.push([x, y])
                    if (x === hitAt[0] && y === hitAt[1]) return [target]
                    return []
                }
            }

            const result = neighborByElementsFromPoint(
                current,
                dir,
                "[data-navigable]",
                { root: fakeDoc, stepPx: 8, marginPx: 2 }
            )

            expect(result).toBe(target)
            expect(probes[0]).toEqual(expectedStart)
        }
    })

    test("resolves matching ancestor via closest() and skips currentEl", () => {
        const current = makeFakeElement({
            id: "current",
            rect: makeRect(100, 100, 40, 40),
            matchesSelectors: ["[data-navigable]"]
        })
        const currentChild = makeFakeElement({
            id: "current-child",
            closestMap: { "[data-navigable]": current }
        })
        const neighbor = makeFakeElement({
            id: "neighbor",
            matchesSelectors: ["[data-navigable]"]
        })
        const neighborChild = makeFakeElement({
            id: "neighbor-child",
            closestMap: { "[data-navigable]": neighbor }
        })

        const fakeDoc: any = {
            elementsFromPoint: () => [current, currentChild, neighborChild]
        }

        const found = neighborByElementsFromPoint(
            current,
            "right",
            "[data-navigable]",
            { root: fakeDoc }
        )

        expect(found).toBe(neighbor)
    })

    test("returns null when probe exits viewport", () => {
        const current = makeFakeElement({
            rect: makeRect(5, 5, 10, 10)
        })
        const fakeDoc: any = {
            elementsFromPoint: () => []
        }

        expect(
            neighborByElementsFromPoint(current, "left", "[data-navigable]", {
                root: fakeDoc,
                stepPx: 10
            })
        ).toBeNull()
        expect(
            neighborByElementsFromPoint(current, "up", "[data-navigable]", {
                root: fakeDoc,
                stepPx: 10
            })
        ).toBeNull()
    })

    test("returns null when maxSteps is reached without a match", () => {
        const current = makeFakeElement({
            rect: makeRect(100, 100, 20, 20)
        })
        let calls = 0
        const fakeDoc: any = {
            elementsFromPoint: () => {
                calls++
                return []
            }
        }

        const result = neighborByElementsFromPoint(
            current,
            "right",
            "[data-navigable]",
            { root: fakeDoc, maxSteps: 3, stepPx: 5 }
        )

        expect(result).toBeNull()
        expect(calls).toBe(3)
    })
})

describe("ensureElementVisibleWithMargin", () => {
    test("falls back to scrollIntoView when no scrollable ancestor exists", () => {
        const parent = makeFakeElement({ scrollHeight: 100, clientHeight: 100 })
        const el = makeFakeElement({ parentElement: parent })

        ensureElementVisibleWithMargin(el, { behavior: "instant" })

        expect(el.scrollIntoViewCalls).toEqual([
            { behavior: "instant", block: "nearest", inline: "nearest" }
        ])
    })

    test("does not scroll when element is already visible within margin", () => {
        const scroller = makeFakeElement({
            rect: makeRect(0, 0, 500, 500),
            scrollHeight: 1000,
            clientHeight: 500
        })
        const el = makeFakeElement({
            parentElement: scroller,
            rect: makeRect(50, 50, 100, 100)
        })
        ;(globalThis as any).getComputedStyle = (node: any) =>
            node === scroller
                ? { overflowY: "auto", overflowX: "hidden" }
                : { overflowY: "visible", overflowX: "visible" }

        ensureElementVisibleWithMargin(el, { marginPx: 12 })

        expect(scroller.scrollToCalls).toHaveLength(0)
    })

    test("scrolls vertical and horizontal scroller to bring element inside margin", () => {
        const scroller = makeFakeElement({
            rect: makeRect(0, 0, 200, 200),
            scrollHeight: 1000,
            clientHeight: 200,
            scrollWidth: 1000,
            clientWidth: 200,
            scrollLeft: 50,
            scrollTop: 100
        })
        const elBelowRight = makeFakeElement({
            parentElement: scroller,
            rect: makeRect(180, 190, 40, 30) // right=220 > 190, bottom=220 > 190
        })
        ;(globalThis as any).getComputedStyle = (node: any) =>
            node === scroller
                ? { overflowY: "scroll", overflowX: "auto" }
                : { overflowY: "visible", overflowX: "visible" }

        ensureElementVisibleWithMargin(elBelowRight, {
            marginPx: 10,
            behavior: "smooth"
        })

        // maxX = 190 -> dx = 220 - 190 = 30 -> left = 50 + 30 = 80
        // maxY = 190 -> dy = 220 - 190 = 30 -> top = 100 + 30 = 130
        expect(scroller.scrollToCalls).toEqual([
            { left: 80, top: 130, behavior: "smooth" }
        ])
    })

    test("scrolls up/left when element is above/left of margin", () => {
        const scroller = makeFakeElement({
            rect: makeRect(100, 100, 200, 200),
            scrollHeight: 800,
            clientHeight: 200,
            scrollLeft: 40,
            scrollTop: 60
        })
        const elAboveLeft = makeFakeElement({
            parentElement: scroller,
            rect: makeRect(95, 90, 20, 20)
        })
        ;(globalThis as any).getComputedStyle = (node: any) =>
            node === scroller
                ? { overflowY: "auto", overflowX: "visible" }
                : { overflowY: "visible", overflowX: "visible" }

        ensureElementVisibleWithMargin(elAboveLeft, { marginPx: 10 })

        // minX = 110 -> dx = 95 - 110 = -15 -> left = 25
        // minY = 110 -> dy = 90 - 110 = -20 -> top = 40
        expect(scroller.scrollToCalls).toEqual([
            { left: 25, top: 40, behavior: "smooth" }
        ])
    })
})

describe("navigateInDirection", () => {
    test("selects #cluster-select when nothing is currently selected", () => {
        const clusterSelect = makeFakeElement({ id: "cluster-select" })
        ;(globalThis as any).document = {
            querySelector: (sel: string) =>
                sel === "#cluster-select" ? clusterSelect : null
        }

        navigateInDirection("down")

        expect(clusterSelect.getAttribute("data-selected")).toBe("true")
    })

    test("moves data-selected to found neighbor and scrolls it into view", () => {
        const current = makeFakeElement({
            id: "a",
            rect: makeRect(100, 100, 40, 40),
            attributes: { "data-selected": "true" },
            matchesSelectors: ["[data-navigable]"]
        })
        const next = makeFakeElement({
            id: "b",
            rect: makeRect(100, 160, 40, 40),
            matchesSelectors: ["[data-navigable]"]
        })
        ;(globalThis as any).document = {
            querySelector: (sel: string) =>
                sel === "[data-selected]" ? current : null,
            elementsFromPoint: (_x: number, y: number) =>
                y >= 160 ? [next] : []
        }

        navigateInDirection("down")

        expect(current.hasAttribute("data-selected")).toBe(false)
        expect(next.getAttribute("data-selected")).toBe("true")
        expect(next.scrollIntoViewCalls).toHaveLength(1)
    })

    test("keeps current selection when no neighbor is found", () => {
        const current = makeFakeElement({
            id: "a",
            rect: makeRect(100, 100, 40, 40),
            attributes: { "data-selected": "true" }
        })
        ;(globalThis as any).document = {
            querySelector: (sel: string) =>
                sel === "[data-selected]" ? current : null,
            elementsFromPoint: () => []
        }

        navigateInDirection("up")

        expect(current.getAttribute("data-selected")).toBe("true")
    })
})
