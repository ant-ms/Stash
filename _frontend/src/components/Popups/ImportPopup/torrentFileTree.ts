export interface TorrentFileEntry {
    name: string
    length: number
}

export type MediaKind = "video" | "image" | "other"

export interface TorrentTreeFileNode {
    kind: "file"
    name: string
    path: string
    length: number
    mediaKind: MediaKind
}

export interface TorrentTreeFolderNode {
    kind: "folder"
    name: string
    path: string
    children: TorrentTreeNode[]
    filePaths: string[]
    totalBytes: number
    fileCount: number
}

export type TorrentTreeNode = TorrentTreeFolderNode | TorrentTreeFileNode

export type FolderCheckState = "checked" | "indeterminate" | "unchecked"

const VIDEO_EXTENSIONS = new Set([
    "mp4",
    "m4v",
    "mov",
    "mkv",
    "webm",
    "avi",
    "wmv",
    "flv",
    "mpg",
    "mpeg",
    "ts",
    "3gp"
])

const IMAGE_EXTENSIONS = new Set([
    "jpg",
    "jpeg",
    "png",
    "gif",
    "webp",
    "avif",
    "bmp",
    "heic",
    "heif",
    "tiff",
    "tif"
])

const nameCollator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base"
})

/** Classify a filename into video, image, or other based on its extension. */
export const classifyMediaKind = (filename: string): MediaKind => {
    const baseName = filename.split("/").pop() || filename
    const lastDot = baseName.lastIndexOf(".")
    if (lastDot <= 0) return "other"
    const ext = baseName.slice(lastDot + 1).toLowerCase()
    if (VIDEO_EXTENSIONS.has(ext)) return "video"
    if (IMAGE_EXTENSIONS.has(ext)) return "image"
    return "other"
}

interface MutableFolder {
    name: string
    path: string
    folders: Map<string, MutableFolder>
    files: TorrentTreeFileNode[]
}

const finalizeFolder = (folder: MutableFolder): TorrentTreeFolderNode => {
    const childFolders = Array.from(folder.folders.values())
        .map(finalizeFolder)
        .sort((a, b) => nameCollator.compare(a.name, b.name))
    const childFiles = [...folder.files].sort((a, b) =>
        nameCollator.compare(a.name, b.name)
    )
    const children: TorrentTreeNode[] = [...childFolders, ...childFiles]

    const filePaths: string[] = []
    let totalBytes = 0
    let fileCount = 0

    for (const child of children) {
        if (child.kind === "folder") {
            filePaths.push(...child.filePaths)
            totalBytes += child.totalBytes
            fileCount += child.fileCount
        } else {
            filePaths.push(child.path)
            totalBytes += child.length
            fileCount += 1
        }
    }

    return {
        kind: "folder",
        name: folder.name,
        path: folder.path,
        children,
        filePaths,
        totalBytes,
        fileCount
    }
}

/** Build a sorted hierarchical folder/file tree from flat torrent file entries. */
export const buildTorrentFileTree = (
    files: TorrentFileEntry[]
): TorrentTreeNode[] => {
    const root: MutableFolder = {
        name: "",
        path: "",
        folders: new Map(),
        files: []
    }

    for (const file of files) {
        const parts = file.name.split("/").filter(Boolean)
        if (parts.length === 0) continue

        let current = root
        for (let i = 0; i < parts.length - 1; i++) {
            const segment = parts[i]
            const folderPath = current.path
                ? `${current.path}/${segment}`
                : segment
            let next = current.folders.get(segment)
            if (!next) {
                next = {
                    name: segment,
                    path: folderPath,
                    folders: new Map(),
                    files: []
                }
                current.folders.set(segment, next)
            }
            current = next
        }

        current.files.push({
            kind: "file",
            name: parts[parts.length - 1],
            path: file.name,
            length: file.length,
            mediaKind: classifyMediaKind(file.name)
        })
    }

    return finalizeFolder(root).children
}

/**
 * Filter a tree by search query and optional media-only toggle,
 * recomputing descendant counts and sizes for remaining folder nodes.
 */
export const filterTorrentFileTree = (
    nodes: TorrentTreeNode[],
    options: { query: string; mediaOnly: boolean }
): TorrentTreeNode[] => {
    const trimmed = options.query.trim().toLowerCase()
    if (!trimmed && !options.mediaOnly) return nodes

    const filterList = (
        items: TorrentTreeNode[],
        ancestorMatchedQuery: boolean
    ): TorrentTreeNode[] => {
        const result: TorrentTreeNode[] = []

        for (const node of items) {
            if (node.kind === "file") {
                if (options.mediaOnly && node.mediaKind === "other") continue
                if (
                    trimmed &&
                    !ancestorMatchedQuery &&
                    !node.path.toLowerCase().includes(trimmed)
                ) {
                    continue
                }
                result.push(node)
                continue
            }

            const folderMatchesQuery =
                !trimmed ||
                ancestorMatchedQuery ||
                node.name.toLowerCase().includes(trimmed)
            const filteredChildren = filterList(
                node.children,
                folderMatchesQuery
            )
            if (filteredChildren.length === 0) continue

            const filePaths: string[] = []
            let totalBytes = 0
            let fileCount = 0
            for (const child of filteredChildren) {
                if (child.kind === "folder") {
                    filePaths.push(...child.filePaths)
                    totalBytes += child.totalBytes
                    fileCount += child.fileCount
                } else {
                    filePaths.push(child.path)
                    totalBytes += child.length
                    fileCount += 1
                }
            }

            result.push({
                kind: "folder",
                name: node.name,
                path: node.path,
                children: filteredChildren,
                filePaths,
                totalBytes,
                fileCount
            })
        }

        return result
    }

    return filterList(nodes, false)
}

/** Flatten visible file paths in tree display order for range selection. */
export const flattenVisibleFiles = (
    nodes: TorrentTreeNode[],
    expandedPaths: ReadonlySet<string>
): string[] => {
    const out: string[] = []
    const walk = (items: TorrentTreeNode[]) => {
        for (const node of items) {
            if (node.kind === "file") {
                out.push(node.path)
            } else if (expandedPaths.has(node.path)) {
                walk(node.children)
            }
        }
    }
    walk(nodes)
    return out
}

/** Return tri-state checkbox state for a folder given the current selection. */
export const getFolderCheckState = (
    folder: TorrentTreeFolderNode,
    selected: ReadonlySet<string>
): FolderCheckState => {
    if (folder.filePaths.length === 0) return "unchecked"
    let selectedCount = 0
    for (const filePath of folder.filePaths) {
        if (selected.has(filePath)) selectedCount++
    }
    if (selectedCount === 0) return "unchecked"
    if (selectedCount === folder.filePaths.length) return "checked"
    return "indeterminate"
}

/** Collect all folder paths in a tree (for expand-all or search expansion). */
export const collectFolderPaths = (nodes: TorrentTreeNode[]): string[] => {
    const paths: string[] = []
    const walk = (items: TorrentTreeNode[]) => {
        for (const node of items) {
            if (node.kind === "folder") {
                paths.push(node.path)
                walk(node.children)
            }
        }
    }
    walk(nodes)
    return paths
}

/**
 * Compute initial expanded folder paths: expands the top level and walks down
 * single-folder chains so nested torrent root wrappers open directly to contents.
 */
export const collectInitialExpandedPaths = (
    nodes: TorrentTreeNode[]
): Set<string> => {
    const expanded = new Set<string>()
    let current = nodes
    while (true) {
        const folders = current.filter(
            (n): n is TorrentTreeFolderNode => n.kind === "folder"
        )
        for (const folder of folders) {
            expanded.add(folder.path)
        }
        if (folders.length === 1 && current.length === 1) {
            current = folders[0].children
        } else {
            break
        }
    }
    return expanded
}

/** Collect all file paths anywhere in the given tree nodes. */
export const collectTreeFilePaths = (
    nodes: TorrentTreeNode[],
    predicate?: (file: TorrentTreeFileNode) => boolean
): string[] => {
    const paths: string[] = []
    const walk = (items: TorrentTreeNode[]) => {
        for (const node of items) {
            if (node.kind === "file") {
                if (!predicate || predicate(node)) paths.push(node.path)
            } else {
                walk(node.children)
            }
        }
    }
    walk(nodes)
    return paths
}

/** Apply a Shift+click range toggle across ordered visible file paths. */
export const applyRangeSelection = (
    selected: ReadonlySet<string>,
    visibleFiles: string[],
    anchorPath: string | null,
    targetPath: string
): Set<string> => {
    const next = new Set(selected)
    if (!anchorPath) {
        if (next.has(targetPath)) next.delete(targetPath)
        else next.add(targetPath)
        return next
    }

    const startIdx = visibleFiles.indexOf(anchorPath)
    const endIdx = visibleFiles.indexOf(targetPath)
    if (startIdx === -1 || endIdx === -1) {
        if (next.has(targetPath)) next.delete(targetPath)
        else next.add(targetPath)
        return next
    }

    const shouldSelect = !selected.has(targetPath)
    const [lo, hi] =
        startIdx <= endIdx ? [startIdx, endIdx] : [endIdx, startIdx]
    for (let i = lo; i <= hi; i++) {
        if (shouldSelect) next.add(visibleFiles[i])
        else next.delete(visibleFiles[i])
    }
    return next
}
