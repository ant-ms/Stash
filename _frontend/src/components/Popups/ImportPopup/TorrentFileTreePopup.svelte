<script lang="ts">
    import prettyBytes from "pretty-bytes"
    import { onMount, untrack } from "svelte"
    import { fade, scale } from "svelte/transition"

    import Button from "$components/elements/Button.svelte"
    import Icon from "$components/elements/Icon.svelte"

    import {
        applyRangeSelection,
        buildTorrentFileTree,
        collectFolderPaths,
        collectInitialExpandedPaths,
        collectTreeFilePaths,
        filterTorrentFileTree,
        flattenVisibleFiles,
        getFolderCheckState,
        type TorrentFileEntry,
        type TorrentTreeFolderNode,
        type TorrentTreeNode
    } from "./torrentFileTree"

    interface Props {
        title: string
        files: TorrentFileEntry[]
        selected?: string[]
        onresult: (value: string[] | null) => void
    }

    let { title, files, selected = [], onresult }: Props = $props()

    let searchQuery = $state("")
    let mediaOnly = $state(false)
    let searchInput: HTMLInputElement | undefined = $state()

    const fullTree = $derived(buildTorrentFileTree(files))
    const visibleTree = $derived(
        filterTorrentFileTree(fullTree, {
            query: searchQuery,
            mediaOnly
        })
    )

    let selectedSet = $state<Set<string>>(untrack(() => new Set(selected)))
    let expandedPaths = $state<Set<string>>(
        untrack(() => collectInitialExpandedPaths(buildTorrentFileTree(files)))
    )
    let lastClickedFile: string | null = null

    const effectiveExpandedPaths = $derived(
        searchQuery.trim()
            ? new Set(collectFolderPaths(visibleTree))
            : expandedPaths
    )

    const visibleFiles = $derived(
        flattenVisibleFiles(visibleTree, effectiveExpandedPaths)
    )

    const totalFileBytes = $derived.by(() => {
        const map = new Map<string, number>()
        for (const f of files) map.set(f.name, f.length)
        return map
    })

    const selectedBytes = $derived.by(() => {
        let sum = 0
        for (const path of selectedSet) {
            sum += totalFileBytes.get(path) ?? 0
        }
        return sum
    })

    const allFoldersExpanded = $derived.by(() => {
        const allFolders = collectFolderPaths(visibleTree)
        return (
            allFolders.length > 0 &&
            allFolders.every(p => effectiveExpandedPaths.has(p))
        )
    })

    const toggleExpand = (folderPath: string) => {
        const next = new Set(expandedPaths)
        if (next.has(folderPath)) next.delete(folderPath)
        else next.add(folderPath)
        expandedPaths = next
    }

    const toggleExpandAll = () => {
        if (allFoldersExpanded) {
            expandedPaths = new Set()
        } else {
            expandedPaths = new Set(collectFolderPaths(visibleTree))
        }
    }

    const toggleFolder = (folder: TorrentTreeFolderNode) => {
        const state = getFolderCheckState(folder, selectedSet)
        const next = new Set(selectedSet)
        if (state === "checked") {
            for (const filePath of folder.filePaths) {
                next.delete(filePath)
            }
        } else {
            for (const filePath of folder.filePaths) {
                next.add(filePath)
            }
        }
        selectedSet = next
    }

    const toggleFile = (filePath: string, event: MouseEvent) => {
        if (event.shiftKey && lastClickedFile) {
            selectedSet = applyRangeSelection(
                selectedSet,
                visibleFiles,
                lastClickedFile,
                filePath
            )
        } else {
            const next = new Set(selectedSet)
            if (next.has(filePath)) next.delete(filePath)
            else next.add(filePath)
            selectedSet = next
        }
        lastClickedFile = filePath
    }

    const selectAllVisible = () => {
        const next = new Set(selectedSet)
        for (const path of collectTreeFilePaths(visibleTree)) {
            next.add(path)
        }
        selectedSet = next
    }

    const selectMediaVisible = () => {
        const next = new Set(selectedSet)
        for (const path of collectTreeFilePaths(
            visibleTree,
            f => f.mediaKind !== "other"
        )) {
            next.add(path)
        }
        selectedSet = next
    }

    const clearVisible = () => {
        const next = new Set(selectedSet)
        for (const path of collectTreeFilePaths(visibleTree)) {
            next.delete(path)
        }
        selectedSet = next
    }

    const confirm = () => {
        const ordered = files
            .map(f => f.name)
            .filter(name => selectedSet.has(name))
        onresult(ordered)
    }

    const folderSelectedCount = (folder: TorrentTreeFolderNode) => {
        let count = 0
        for (const path of folder.filePaths) {
            if (selectedSet.has(path)) count++
        }
        return count
    }

    onMount(() => {
        searchInput?.focus()

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault()
                e.stopImmediatePropagation()
                onresult(null)
            }
        }
        window.addEventListener("keydown", handleKeyDown, true)
        return () => window.removeEventListener("keydown", handleKeyDown, true)
    })
</script>

{#snippet treeBranch(nodes: TorrentTreeNode[], depth: number)}
    {#each nodes as node (node.path)}
        {#if node.kind === "folder"}
            {@const isExpanded = effectiveExpandedPaths.has(node.path)}
            {@const checkState = getFolderCheckState(node, selectedSet)}
            {@const selCount = folderSelectedCount(node)}
            <div
                class="tree-row folder-row"
                style:--depth={depth}
                role="treeitem"
                aria-expanded={isExpanded}
                aria-selected={checkState === "checked"}
            >
                <button
                    type="button"
                    class="icon-btn chevron-btn"
                    onclick={() => toggleExpand(node.path)}
                    title={isExpanded ? "Collapse folder" : "Expand folder"}
                >
                    <Icon
                        name={isExpanded ? "mdiChevronDown" : "mdiChevronRight"}
                        size={0.95}
                    />
                </button>

                <button
                    type="button"
                    class="icon-btn check-btn"
                    class:checked={checkState !== "unchecked"}
                    onclick={() => toggleFolder(node)}
                    title="Toggle all files in folder"
                >
                    <Icon
                        name={checkState === "checked"
                            ? "mdiCheckboxMarked"
                            : checkState === "indeterminate"
                              ? "mdiMinusBox"
                              : "mdiCheckboxBlankOutline"}
                        size={0.9}
                    />
                </button>

                <button
                    type="button"
                    class="row-label"
                    onclick={() => toggleExpand(node.path)}
                    title={node.path}
                >
                    <Icon
                        name={isExpanded ? "mdiFolderOpen" : "mdiFolder"}
                        size={0.9}
                    />
                    <span class="name">{node.name}</span>
                    <span class="meta">
                        {selCount}/{node.fileCount} · {prettyBytes(
                            node.totalBytes
                        )}
                    </span>
                </button>
            </div>

            {#if isExpanded}
                {@render treeBranch(node.children, depth + 1)}
            {/if}
        {:else}
            {@const isChecked = selectedSet.has(node.path)}
            <div
                class="tree-row file-row"
                class:is-checked={isChecked}
                class:non-media={node.mediaKind === "other"}
                style:--depth={depth}
                role="treeitem"
                aria-selected={isChecked}
            >
                <span class="chevron-spacer"></span>

                <button
                    type="button"
                    class="icon-btn check-btn"
                    class:checked={isChecked}
                    onclick={e => toggleFile(node.path, e)}
                >
                    <Icon
                        name={isChecked
                            ? "mdiCheckboxMarked"
                            : "mdiCheckboxBlankOutline"}
                        size={0.9}
                    />
                </button>

                <button
                    type="button"
                    class="row-label"
                    onclick={e => toggleFile(node.path, e)}
                    title={node.path}
                >
                    <Icon
                        name={node.mediaKind === "video"
                            ? "mdiFileVideo"
                            : node.mediaKind === "image"
                              ? "mdiFileImage"
                              : "mdiFile"}
                        size={0.9}
                    />
                    <span class="name">{node.name}</span>
                    <span class="meta">{prettyBytes(node.length)}</span>
                </button>
            </div>
        {/if}
    {/each}
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<main transition:fade={{ duration: 100 }} onclick={() => onresult(null)}>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <section
        transition:scale={{ start: 1.06, duration: 100 }}
        onclick={e => e.stopPropagation()}
    >
        <div class="header">
            <div class="title-block">
                <h2>{title}</h2>
                <span class="summary">
                    {selectedSet.size} / {files.length} files selected
                    {#if selectedSet.size > 0}
                        ({prettyBytes(selectedBytes)})
                    {/if}
                </span>
            </div>
            <button
                type="button"
                class="close-btn"
                onclick={() => onresult(null)}
            >
                <Icon name="mdiClose" />
            </button>
        </div>

        <div class="toolbar">
            <input
                bind:this={searchInput}
                type="search"
                bind:value={searchQuery}
                placeholder="Filter files or folders..."
            />

            <div class="toolbar-actions">
                <Button
                    card
                    size="small"
                    icon="mdiCheckAll"
                    onclick={selectAllVisible}
                >
                    All
                </Button>
                <Button
                    card
                    size="small"
                    icon="mdiFileVideo"
                    onclick={selectMediaVisible}
                >
                    Media
                </Button>
                <Button
                    card
                    size="small"
                    icon="mdiSelectOff"
                    onclick={clearVisible}
                >
                    None
                </Button>
                <Button
                    card
                    size="small"
                    active={mediaOnly}
                    onclick={() => {
                        mediaOnly = !mediaOnly
                    }}
                >
                    Media only
                </Button>
                {#if collectFolderPaths(visibleTree).length > 0}
                    <Button
                        card
                        size="small"
                        icon={allFoldersExpanded
                            ? "mdiUnfoldLessHorizontal"
                            : "mdiUnfoldMoreHorizontal"}
                        onclick={toggleExpandAll}
                    >
                        {allFoldersExpanded ? "Collapse" : "Expand"}
                    </Button>
                {/if}
            </div>
        </div>

        <div class="tree-container" role="tree">
            {#if visibleTree.length === 0}
                <div class="empty-state">
                    No files match the current filter.
                </div>
            {:else}
                {@render treeBranch(visibleTree, 0)}
            {/if}
        </div>

        <div class="actions">
            <Button card icon={null} onclick={() => onresult(null)}>
                Cancel
            </Button>
            <div class="spacer"></div>
            <Button card icon={null} highlighted onclick={confirm}>
                {selectedSet.size === 0 ? "Ok" : `Ok (${selectedSet.size})`}
            </Button>
        </div>
    </section>
</main>

<style lang="scss">
    main {
        position: fixed;
        z-index: 100;
        top: 0;
        left: 0;

        display: flex;
        align-items: center;
        justify-content: center;

        width: 100vw;
        height: 100vh;

        background: rgba(0, 0, 0, 0.45);
        backdrop-filter: blur(4px);
    }

    section {
        overflow: hidden;
        display: flex;
        flex-direction: column;

        width: min(720px, 92vw);
        max-height: 85vh;
        border: 1px solid var(--border-color-1);
        border-radius: var(--radius-xl);

        background: var(--color-dark-level-base);
        box-shadow: var(--shadow-lg);
    }

    .header {
        display: flex;
        gap: var(--space-lg);
        align-items: center;

        padding: var(--space-md) var(--space-lg);
        border-bottom: 1px solid var(--divider-color);

        .title-block {
            overflow: hidden;
            display: flex;
            flex: 1;
            flex-direction: column;
            gap: var(--space-2xs);

            h2 {
                overflow: hidden;

                margin: 0;

                font-size: var(--text-md);
                font-weight: var(--weight-semibold);
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .summary {
                font-size: var(--text-xs);
                color: var(--color-text-muted);
            }
        }

        .close-btn {
            padding: var(--space-xs);
            border-radius: var(--radius-sm);
            transition: background var(--transition-fast);

            &:hover {
                background: var(--color-dark-level-2);
            }

            &:focus-visible {
                box-shadow: var(--focus-ring);
            }
        }
    }

    .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-sm);
        align-items: center;

        padding: var(--space-sm) var(--space-lg);
        border-bottom: 1px solid var(--divider-color);

        input {
            flex: 1 1 200px;
            min-width: 160px;
            padding: var(--space-xs) var(--space-md);
            border-radius: var(--radius-md);

            &:focus-visible {
                box-shadow: var(--focus-ring);
            }
        }

        .toolbar-actions {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-xs);
            align-items: center;
        }
    }

    .tree-container {
        user-select: none;

        overflow-y: auto;
        flex: 1;

        min-height: 260px;
        max-height: 55vh;
        padding: var(--space-xs) var(--space-sm);
    }

    .empty-state {
        padding: var(--space-2xl) var(--space-lg);
        color: var(--color-text-muted);
        text-align: center;
    }

    .tree-row {
        display: flex;
        gap: var(--space-xs);
        align-items: center;

        padding: var(--space-2xs) var(--space-sm);
        padding-left: calc(var(--space-sm) + var(--depth, 0) * 1.25rem);
        border-radius: var(--radius-sm);

        transition: background var(--transition-fast);

        &:hover {
            background: var(--color-dark-level-1-hover);
        }

        &.is-checked {
            background: var(--color-dark-level-1);

            &:hover {
                background: var(--color-dark-level-1-hover);
            }
        }

        &.non-media .row-label {
            color: var(--color-text-subtle);
        }
    }

    .chevron-spacer {
        flex-shrink: 0;
        width: 1.55rem;
    }

    .icon-btn {
        display: inline-flex;
        flex-shrink: 0;
        align-items: center;
        justify-content: center;

        padding: var(--space-2xs);
        border-radius: var(--radius-xs);

        &.checked {
            color: var(--accent-foreground);
        }
    }

    .row-label {
        overflow: hidden;
        display: flex;
        flex: 1;
        gap: var(--space-sm);
        align-items: center;
        justify-content: flex-start;

        padding: var(--space-2xs) var(--space-xs);

        text-align: left;

        .name {
            overflow: hidden;
            flex: 1;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .meta {
            flex-shrink: 0;

            font-family: var(--font-mono);
            font-size: var(--text-xs);
            color: var(--color-text-muted);
            white-space: nowrap;
        }
    }

    .folder-row .name {
        font-weight: var(--weight-medium);
    }

    .actions {
        display: flex;
        justify-content: space-between;
        padding: var(--space-sm) var(--space-lg);
        border-top: 1px solid var(--divider-color);

        .spacer {
            flex-grow: 1;
        }
    }
</style>
