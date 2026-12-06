<script lang="ts">
    import { page } from "$app/state"
    import Button from "$components/elements/Button.svelte"
    import { layout } from "$lib/context"
    import { mediaController } from "$lib/controllers/MediaController.svelte"
    import tagsController from "$lib/controllers/TagsController.svelte"
    import vars from "$lib/vars.svelte"

    import type { PageData } from "../../routes/[cluster]/$types"
    import FilterBar from "./FilterBar.svelte"
    import ImageGridCollection from "./ImageGrid_Collection.svelte"
    import ImageGridPage from "./ImageGrid_Page.svelte"
    import ImageGridStories from "./ImageGrid_Stories.svelte"
    import ImageGridStudios from "./ImageGrid_Studios.svelte"
    import ImageGridTable from "./ImageGrid_Table.svelte"

    let pageData = $derived(page.data as PageData)

    let selectedTag = $derived(
        mediaController.selectedTags.length === 1
            ? (tagsController.tagMap[mediaController.selectedTags[0].id] ??
                  mediaController.selectedTags[0])
            : null
    )

    let parentTag = $derived(
        selectedTag && selectedTag.parentId !== null
            ? (tagsController.tagMap[selectedTag.parentId] ?? null)
            : null
    )

    let showMediaDirectly = $state(false)

    $effect(() => {
        pageData.cluster.id
        mediaController.selectedTags.map(t => t.id).join(",")
        vars.layout.viewMode
        showMediaDirectly = false
    })

    let shouldShowCollections = $derived(
        (pageData.cluster.type == "collection" &&
            !mediaController.selectedTags.length) ||
            (vars.layout.viewMode == "collections" &&
                !showMediaDirectly &&
                (!mediaController.selectedTags.length ||
                    (selectedTag !== null && selectedTag.children.length > 0)))
    )
</script>

<main>
    {#if vars.layout.isFilterBarVisible && layout.current != "mobile"}
        <FilterBar />
    {/if}
    {#if shouldShowCollections}
        <ImageGridCollection
            onShowMedia={() => {
                showMediaDirectly = true
            }}
        />
    {:else if pageData.cluster.type == "stories"}
        <ImageGridStories />
    {:else}
        {#if vars.layout.viewMode == "collections"}
            <div class="collections-breadcrumb">
                <div class="breadcrumb-actions">
                    {#if showMediaDirectly && selectedTag && selectedTag.children.length > 0}
                        <Button
                            card
                            noMargin
                            size="small"
                            icon="mdiArrowLeft"
                            onclick={() => {
                                showMediaDirectly = false
                            }}
                        >
                            Back to {selectedTag.tag}
                        </Button>
                        <Button
                            noMargin
                            size="small"
                            icon="mdiFolderMultipleImage"
                            onclick={() => {
                                mediaController.selectedTags = []
                            }}
                        >
                            All Tags
                        </Button>
                    {:else if parentTag}
                        <Button
                            card
                            noMargin
                            size="small"
                            icon="mdiArrowLeft"
                            onclick={() => {
                                mediaController.selectedTags = [parentTag]
                            }}
                        >
                            Back to {parentTag.tag}
                        </Button>
                        <Button
                            noMargin
                            size="small"
                            icon="mdiFolderMultipleImage"
                            onclick={() => {
                                mediaController.selectedTags = []
                            }}
                        >
                            All Tags
                        </Button>
                    {:else}
                        <Button
                            card
                            noMargin
                            size="small"
                            icon="mdiArrowLeft"
                            onclick={() => {
                                mediaController.selectedTags = []
                            }}
                        >
                            All Tags
                        </Button>
                    {/if}
                </div>

                {#if selectedTag}
                    <span class="current-tag">{selectedTag.tag}</span>
                {:else if mediaController.selectedTags.length > 1}
                    <span class="current-tag">
                        {mediaController.selectedTags.map(t => t.tag).join(" + ")}
                    </span>
                {/if}
            </div>
        {/if}

        <section>
            {#each mediaController.pages as { hash, media }: { hash: string; media: MediaType[] }, i (hash)}
                <div>
                    {#if vars.layout.viewMode == "table"}
                        <ImageGridTable {media} />
                    {:else if pageData.cluster.type == "withName"}
                        <ImageGridStudios {media} {i} />
                    {:else}
                        <ImageGridPage {media} />
                    {/if}
                </div>
            {/each}
            <div class="load-more">
                <Button
                    card
                    icon="mdiPageNext"
                    onclick={async () => {
                        await mediaController.loadMoreMedia()
                    }}
                >
                    Load More Media
                </Button>
            </div>
        </section>
    {/if}
</main>

<style lang="scss">
    main {
        padding: var(--space-lg);
    }

    .collections-breadcrumb {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-sm);
        align-items: center;
        justify-content: space-between;

        margin-bottom: var(--space-md);
        padding: var(--space-xs) var(--space-sm);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-md);

        background: var(--color-dark-level-1);

        .breadcrumb-actions {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-xs);
            align-items: center;
        }

        .current-tag {
            padding: 0 var(--space-xs);
            font-size: var(--text-sm);
            font-weight: var(--weight-medium);
            color: var(--color-text-muted);
        }
    }

    section {
        display: grid;
        gap: var(--space-md);
        max-width: 100vw;
    }

    .load-more {
        display: flex;
        justify-content: center;
        padding: var(--space-md) 0 var(--space-lg);
    }
</style>
