import type { DuplicatesMergeServerPutRequestData } from "./[content_hash]/merge/+server"

export type DuplicateCandidate = {
    id: string
    type: string
    name: string
    date: Date | string
    createdDate: Date | string
    height: number
    width: number
    sizeBytes?: bigint | number | string | null
    duration?: number | null
    favourited: boolean
    clustersId: number
    groupedIntoNamesId: number | null
    specialFilterAttribute: string | null
    tags?: { id: number; tag: string }[]
    cluster?: { id: number; name: string; icon?: string | null } | null
}

export type TransferableAttr =
    | "id"
    | "name"
    | "clustersId"
    | "favourited"
    | "createdDate"
    | "date"
    | "groupedIntoNamesId"
    | "specialFilterAttribute"

export function formatBytes(
    bytes: bigint | number | string | null | undefined,
    decimals = 1
): string {
    if (bytes === null || bytes === undefined) return "—"
    const num = typeof bytes === "bigint" ? Number(bytes) : Number(bytes)
    if (!Number.isFinite(num) || num < 0) return "—"
    if (num === 0) return "0 B"

    const k = 1024
    const dm = decimals < 0 ? 0 : decimals
    const sizes = ["B", "KB", "MB", "GB", "TB", "PB"]
    const i = Math.min(
        Math.floor(Math.log(num) / Math.log(k)),
        sizes.length - 1
    )

    return `${parseFloat((num / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`
}

export function formatDuration(seconds: number | null | undefined): string {
    if (seconds === null || seconds === undefined || seconds <= 0) return ""
    const total = Math.round(seconds)
    const hrs = Math.floor(total / 3600)
    const mins = Math.floor((total % 3600) / 60)
    const secs = total % 60
    const pad = (n: number) => String(n).padStart(2, "0")
    if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`
    return `${mins}:${pad(secs)}`
}

export function formatMediaType(type: string | null | undefined): string {
    if (!type) return "Unknown"
    const parts = type.split("/")
    if (parts.length === 2 && parts[1]) {
        return parts[1].toUpperCase().replace("QUICKTIME", "MOV")
    }
    return type.toUpperCase()
}

export function formatDate(input: Date | string | null | undefined): string {
    if (!input) return "—"
    const d = input instanceof Date ? input : new Date(input)
    if (Number.isNaN(d.getTime())) return "—"
    return d.toLocaleString("en-ca", { hour12: false }).replace(",", "")
}

export function formatResolution(
    width: number | null | undefined,
    height: number | null | undefined
): string {
    if (!width || !height) return "—"
    return `${width}×${height}`
}

function getValidDateTimestamp(candidate: DuplicateCandidate): number {
    const raw = candidate.createdDate || candidate.date
    const d = raw instanceof Date ? raw : new Date(raw)
    if (Number.isNaN(d.getTime()) || d.getFullYear() < 1980) {
        return Number.MAX_SAFE_INTEGER
    }
    return d.getTime()
}

export function getOldestValidDateIndex(
    candidates: DuplicateCandidate[]
): number {
    if (candidates.length === 0) return 0
    return candidates.reduce((oldestIdx, current, currentIdx) => {
        const oldestTs = getValidDateTimestamp(candidates[oldestIdx])
        const currentTs = getValidDateTimestamp(current)
        return currentTs < oldestTs ? currentIdx : oldestIdx
    }, 0)
}

/**
 * Picks the best primary file index:
 * 1. Highest resolution (width * height)
 * 2. Largest sizeBytes
 * 3. Oldest valid date
 */
export function pickBestFileIndex(candidates: DuplicateCandidate[]): number {
    if (candidates.length === 0) return 0
    return candidates.reduce((bestIdx, current, currentIdx) => {
        if (currentIdx === bestIdx) return bestIdx
        const best = candidates[bestIdx]

        const bestPixels = (Number(best.width) || 0) * (Number(best.height) || 0)
        const currPixels =
            (Number(current.width) || 0) * (Number(current.height) || 0)
        if (currPixels !== bestPixels) {
            return currPixels > bestPixels ? currentIdx : bestIdx
        }

        const bestSize = Number(best.sizeBytes ?? 0)
        const currSize = Number(current.sizeBytes ?? 0)
        if (currSize !== bestSize) {
            return currSize > bestSize ? currentIdx : bestIdx
        }

        const bestTs = getValidDateTimestamp(best)
        const currTs = getValidDateTimestamp(current)
        if (currTs !== bestTs) {
            return currTs < bestTs ? currentIdx : bestIdx
        }

        return bestIdx
    }, 0)
}

export function normalizeComparableValue(value: unknown): unknown {
    if (value instanceof Date) return value.getTime()
    if (typeof value === "bigint") return Number(value)
    return value ?? null
}

export function areAllValuesIdentical(
    candidates: DuplicateCandidate[],
    attr: TransferableAttr
): boolean {
    if (candidates.length <= 1) return true
    const first = normalizeComparableValue(candidates[0][attr])
    return candidates.every(
        c => normalizeComparableValue(c[attr]) === first
    )
}

export function computeSmartDefaults(
    candidates: DuplicateCandidate[]
): Record<TransferableAttr, number> {
    const bestFileIdx = pickBestFileIndex(candidates)
    const oldestIdx = getOldestValidDateIndex(candidates)
    const favIdx = candidates.findIndex(c => Boolean(c.favourited))

    const pickForAttr = (attr: TransferableAttr): number => {
        if (attr === "id") return bestFileIdx
        if (attr === "favourited") return favIdx !== -1 ? favIdx : 0
        if (areAllValuesIdentical(candidates, attr)) return 0
        return oldestIdx
    }

    return {
        id: pickForAttr("id"),
        name: pickForAttr("name"),
        clustersId: pickForAttr("clustersId"),
        favourited: pickForAttr("favourited"),
        createdDate: pickForAttr("createdDate"),
        date: pickForAttr("date"),
        groupedIntoNamesId: pickForAttr("groupedIntoNamesId"),
        specialFilterAttribute: pickForAttr("specialFilterAttribute")
    }
}

export function mergeUniqueTagIds(candidates: DuplicateCandidate[]): number[] {
    const ids = new Set<number>()
    for (const c of candidates) {
        if (!c.tags) continue
        for (const t of c.tags) {
            ids.add(t.id)
        }
    }
    return [...ids]
}

export function toIsoString(value: Date | string): string {
    return value instanceof Date ? value.toISOString() : String(value)
}

export function buildQuickMergePayload(
    candidates: DuplicateCandidate[]
): DuplicatesMergeServerPutRequestData {
    const defaults = computeSmartDefaults(candidates)
    const keepIdx = defaults.id
    const idToKeep = candidates[keepIdx].id
    const idsToRemove = candidates
        .filter((_, i) => i !== keepIdx)
        .map(c => c.id)

    return {
        idToKeep,
        idsToRemove,
        attributesToKeep: {
            name: candidates[defaults.name].name,
            favourited: Boolean(candidates[defaults.favourited].favourited),
            createdDate: toIsoString(candidates[defaults.createdDate].createdDate),
            date: toIsoString(candidates[defaults.date].date),
            groupedIntoNamesId:
                candidates[defaults.groupedIntoNamesId].groupedIntoNamesId ??
                null,
            specialFilterAttribute:
                candidates[defaults.specialFilterAttribute]
                    .specialFilterAttribute ?? null,
            tags: mergeUniqueTagIds(candidates)
        }
    }
}
