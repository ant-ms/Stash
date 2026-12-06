<script lang="ts">
    import { page } from "$app/state"
    import Button from "$components/elements/Button.svelte"
    import SidebarSection from "$components/SidebarSection.svelte"
    import { layout } from "$lib/context"
    import { mediaController } from "$lib/controllers/MediaController.svelte"
    import tagsController from "$lib/controllers/TagsController.svelte"
    import { selectedMediaIds } from "$lib/stores.svelte"

    import SidebarHierarchyEntry from "./SidebarHierarchyEntry.svelte"
</script>

<main class:mobile={layout.current == "mobile"}>
    <div class="clear-action">
        <Button
            size="small"
            icon="mdiBackspaceOutline"
            onclick={() => {
                selectedMediaIds.set([])
                mediaController.selectedTags = []
            }}
        >
            Clear selection
        </Button>
    </div>
    <SidebarSection title="Tags">
        {#each Object.values(tagsController.tagMap)
            .filter(t => !t.parentId)
            .sort( (a, b) => (page.params.cluster == "Camp Buddy" ? b.tag.localeCompare(a.tag) : b.count + b.indirectCount - (a.count + a.indirectCount)) ) as tag}
            <SidebarHierarchyEntry tagId={tag.id} />
        {/each}
    </SidebarSection>
</main>

<style lang="scss">
    main {
        scrollbar-width: none;
        scroll-padding: 38px;

        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);

        max-height: calc(100vh - 64px);
        padding-bottom: var(--space-lg);

        .clear-action {
            padding: 0 var(--space-xs);
        }

        &.mobile {
            max-height: calc(100vh - 56px - var(--space-lg));
            padding-top: var(--space-sm);
            padding-bottom: var(--space-sm);
        }
    }
</style>
