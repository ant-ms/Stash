<script lang="ts">
    import { page } from "$app/state"
    import Button from "$components/elements/Button.svelte"
    import Icon from "$components/elements/Icon.svelte"
    import Select from "$components/elements/Select.svelte"
    import { mediaController } from "$lib/controllers/MediaController.svelte"
    import tagsController, {
        type TagExtended
    } from "$lib/controllers/TagsController.svelte"

    import type { PageData } from "../../routes/[cluster]/$types"

    type CollectionIndexItem = {
        tagid: number
        tag: string
        mediaid: string | null
        directCount?: number
        hasChildren?: boolean
    }

    type SortMode = "most_media" | "az" | "za"

    let {
        onShowMedia = null
    }: {
        onShowMedia?: (() => void) | null
    } = $props()

    let pageData = $derived(page.data as PageData)
    let clusterId = $derived(pageData.cluster.id)

    let currentParentTag: TagExtended | null = $derived(
        mediaController.selectedTags.length === 1
            ? (tagsController.tagMap[mediaController.selectedTags[0].id] ??
                  mediaController.selectedTags[0])
            : null
    )

    let ancestors = $derived.by(() => {
        const chain: TagExtended[] = []
        const seen = new Set<number>()
        let cursor: TagExtended | null = currentParentTag
        while (cursor && !seen.has(cursor.id)) {
            seen.add(cursor.id)
            chain.unshift(cursor)
            cursor =
                cursor.parentId !== null
                    ? (tagsController.tagMap[cursor.parentId] ?? null)
                    : null
        }
        return chain
    })

    let currentParentTotalMedia = $derived(
        currentParentTag
            ? currentParentTag.count + currentParentTag.indirectCount
            : 0
    )

    let data: CollectionIndexItem[] = $state([])
    let loading = $state(false)
    let filter = $state("")
    let sortMode: SortMode = $state("most_media")

    $effect(() => {
        const activeClusterId = clusterId
        const parentId = currentParentTag?.id ?? null

        filter = ""

        const controller = new AbortController()
        loading = true

        const queryStr = parentId !== null ? `?parentId=${parentId}` : ""
        fetch(`/api/cluster/${activeClusterId}/index${queryStr}`, {
            signal: controller.signal
        })
            .then(async res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`)
                return (await res.json()) as CollectionIndexItem[]
            })
            .then(rows => {
                if (!controller.signal.aborted) {
                    data = rows
                    loading = false
                }
            })
            .catch(err => {
                if (err?.name !== "AbortError") {
                    console.error("Failed to load collection index:", err)
                    data = []
                    loading = false
                }
            })

        return () => {
            controller.abort()
        }
    })

    const getCardMeta = (item: CollectionIndexItem) => {
        const tagInfo = tagsController.tagMap[item.tagid]
        const totalMedia = tagInfo
            ? tagInfo.count + tagInfo.indirectCount
            : (item.directCount ?? 0)
        const subtagCount = tagInfo
            ? tagInfo.children.length
            : item.hasChildren
              ? 1
              : 0
        const fallbackIcon =
            tagInfo?.icon ||
            tagInfo?.indirectIcon ||
            (subtagCount > 0 ? "mdiFolderOutline" : "mdiTagOutline")
        return { tagInfo, totalMedia, subtagCount, fallbackIcon }
    }

    let visibleItems = $derived.by(() => {
        const needle = filter.trim().toLowerCase()
        const enriched = data
            .filter(d => !needle || d.tag.toLowerCase().includes(needle))
            .map(d => ({
                item: d,
                ...getCardMeta(d)
            }))

        enriched.sort((a, b) => {
            if (sortMode === "most_media") {
                if (b.totalMedia !== a.totalMedia) {
                    return b.totalMedia - a.totalMedia
                }
                return a.item.tag.localeCompare(b.item.tag, undefined, {
                    sensitivity: "base"
                })
            }
            if (sortMode === "za") {
                return b.item.tag.localeCompare(a.item.tag, undefined, {
                    sensitivity: "base"
                })
            }
            return a.item.tag.localeCompare(b.item.tag, undefined, {
                sensitivity: "base"
            })
        })

        return enriched
    })
</script>

<main>
    <header class="toolbar">
        <nav class="breadcrumbs" aria-label="Tag hierarchy">
            <button
                type="button"
                class="crumb"
                class:current={!currentParentTag}
                disabled={!currentParentTag}
                onclick={() => {
                    mediaController.selectedTags = []
                }}
            >
                All Tags
            </button>
            {#each ancestors as crumb, idx (crumb.id)}
                <span class="crumb-sep" aria-hidden="true">
                    <Icon name="mdiChevronRight" size={0.75} />
                </span>
                <button
                    type="button"
                    class="crumb"
                    class:current={idx === ancestors.length - 1}
                    disabled={idx === ancestors.length - 1}
                    onclick={() => {
                        mediaController.selectedTags = [crumb]
                    }}
                >
                    {crumb.tag}
                </button>
            {/each}
        </nav>

        <div class="controls">
            <label class="search-input">
                <Icon name="mdiMagnify" size={0.85} />
                <input
                    type="search"
                    bind:value={filter}
                    placeholder="Filter tags..."
                />
            </label>

            <Select
                value={sortMode}
                options={[
                    {
                        value: "most_media",
                        name: "Most media",
                        icon: "mdiSortDescending"
                    },
                    {
                        value: "az",
                        name: "A–Z",
                        icon: "mdiSortAlphabeticalAscending"
                    },
                    {
                        value: "za",
                        name: "Z–A",
                        icon: "mdiSortAlphabeticalDescending"
                    }
                ]}
                onchange={v => {
                    sortMode = v as SortMode
                }}
                width={150}
            />

            {#if currentParentTag && currentParentTotalMedia > 0 && onShowMedia}
                <Button
                    card
                    noMargin
                    icon="mdiImageMultipleOutline"
                    onclick={() => onShowMedia?.()}
                >
                    Show media instead
                </Button>
            {/if}
        </div>
    </header>

    {#if loading && visibleItems.length === 0}
        <div class="empty-state">Loading tags…</div>
    {:else if visibleItems.length === 0}
        <div class="empty-state">
            {#if filter.trim()}
                No tags match "{filter.trim()}"
            {:else}
                No tags found here
            {/if}
        </div>
    {:else}
        <div class="grid">
            {#each visibleItems as { item, totalMedia, subtagCount, fallbackIcon } (item.tagid)}
                <button
                    type="button"
                    class="tag"
                    onclick={() => {
                        const matchingTag = tagsController.tagMap[item.tagid]
                        if (matchingTag) {
                            mediaController.selectedTags = [matchingTag]
                        }
                    }}
                >
                    <div class="tag-thumb">
                        {#if item.mediaid}
                            <img
                                src={`${page.data.serverURL}/api/media/${item.mediaid}/thumbnail`}
                                alt={item.tag}
                                loading="lazy"
                            />
                        {:else}
                            <div class="tag-thumb-placeholder">
                                <Icon name={fallbackIcon} size={2.2} />
                            </div>
                        {/if}
                    </div>

                    <div class="tag-footer">
                        <span class="tag-label" title={item.tag}>
                            {item.tag}
                        </span>
                        <div class="tag-meta">
                            <span class="badge">
                                {totalMedia}
                                {totalMedia === 1 ? "item" : "items"}
                            </span>
                            {#if subtagCount > 0}
                                <span class="badge subtags">
                                    {subtagCount}
                                    {subtagCount === 1 ? "subtag" : "subtags"}
                                </span>
                            {/if}
                        </div>
                    </div>
                </button>
            {/each}
        </div>
    {/if}
</main>

<style lang="scss">
    main {
        display: flex;
        flex-direction: column;
        gap: var(--space-md);
    }

    .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-sm) var(--space-md);
        align-items: center;
        justify-content: space-between;

        padding: var(--space-sm) var(--space-md);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-lg);

        background: var(--color-dark-level-1);
    }

    .breadcrumbs {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-2xs);
        align-items: center;
        min-width: 0;

        .crumb {
            all: unset;
            cursor: pointer;

            padding: var(--space-2xs) var(--space-xs);
            border-radius: var(--radius-sm);

            font-size: var(--text-sm);
            font-weight: var(--weight-medium);
            color: var(--color-text-muted);

            transition:
                background var(--transition-fast),
                color var(--transition-fast);

            &:hover:not(:disabled) {
                color: var(--color-text);
                background: var(--color-dark-level-2);
            }

            &:focus-visible {
                box-shadow: var(--focus-ring);
            }

            &.current {
                cursor: default;
                font-weight: var(--weight-semibold, 600);
                color: var(--color-text);
            }
        }

        .crumb-sep {
            display: inline-flex;
            align-items: center;
            color: var(--color-text-muted);
            opacity: 0.6;
        }
    }

    .controls {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-sm);
        align-items: center;
    }

    .search-input {
        display: inline-flex;
        gap: var(--space-xs);
        align-items: center;

        padding: 0 var(--space-sm);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-md);

        color: var(--color-text-muted);

        background: var(--color-dark-level-base);

        transition:
            border-color var(--transition-fast),
            box-shadow var(--transition-fast);

        &:focus-within {
            border-color: var(--border-color-1-hover);
            box-shadow: var(--focus-ring);
        }

        input {
            width: 200px;
            padding: var(--space-xs) 0;
            border: none;

            font-size: var(--text-sm);
            color: var(--color-text);

            background: transparent;
            outline: none;
        }
    }

    .empty-state {
        padding: var(--space-2xl) var(--space-lg);
        border: 1px dashed var(--border-color-base);
        border-radius: var(--radius-lg);

        font-size: var(--text-sm);
        color: var(--color-text-muted);
        text-align: center;

        background: var(--color-dark-level-1);
    }

    .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
        gap: var(--space-md);
    }

    .tag {
        all: unset;

        cursor: pointer;

        overflow: hidden;
        display: grid;
        grid-template-rows: 240px auto;

        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-lg);

        text-decoration: none;

        background: var(--color-dark-level-1);
        box-shadow: var(--shadow-sm);

        transition:
            transform var(--transition-normal),
            box-shadow var(--transition-normal),
            border-color var(--transition-fast),
            background var(--transition-fast);

        .tag-thumb {
            overflow: hidden;
            width: 100%;
            height: 100%;
            background: var(--color-lowest);

            img {
                display: block;

                width: 100%;
                height: 100%;

                object-fit: cover;

                transition:
                    transform var(--transition-normal),
                    filter var(--transition-normal);
            }

            .tag-thumb-placeholder {
                display: flex;
                align-items: center;
                justify-content: center;

                width: 100%;
                height: 100%;

                color: var(--color-text-muted);
                opacity: 0.55;
            }
        }

        .tag-footer {
            display: flex;
            flex-direction: column;
            gap: var(--space-2xs);

            padding: var(--space-sm) var(--space-md);
            border-top: 1px solid var(--divider-color);
        }

        .tag-label {
            overflow: hidden;

            font-size: var(--text-sm);
            font-weight: var(--weight-medium);
            color: var(--color-text);
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .tag-meta {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-xs);
            align-items: center;
        }

        .badge {
            padding: 2px var(--space-xs);
            border-radius: var(--radius-pill);

            font-size: var(--text-xs);
            color: var(--color-text-muted);

            background: var(--color-dark-level-2);

            &.subtags {
                color: var(--accent-foreground);
                background: var(--accent-background);
            }
        }

        &:focus-visible {
            box-shadow: var(--focus-ring);
        }

        @media (hover: hover) and (pointer: fine) {

            &:hover {
                transform: translateY(-2px);
                border-color: var(--border-color-1-hover);
                background: var(--color-dark-level-1-hover);
                box-shadow: var(--shadow-md);

                img {
                    transform: scale(1.04);
                    filter: brightness(0.95);
                }
            }
        }
    }
</style>
