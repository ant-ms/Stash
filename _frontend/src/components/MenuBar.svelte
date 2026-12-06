<script lang="ts">
    import { invalidateAll } from "$app/navigation"
    import { addTagToMedia } from "$lib/client/actions/addTagToMedia.svelte"
    import { removeTagFromMedia } from "$lib/client/actions/removeTagFromMedia.svelte"
    import query from "$lib/client/call"
    import { mediaController } from "$lib/controllers/MediaController.svelte"
    import varsSvelte from "$lib/vars.svelte"

    import Button from "./elements/Button.svelte"

    const trashSelectedMedia = async () => {
        const selected = [...varsSvelte.selectedMedias]
        if (!selected.length) return
        if (
            !window.confirm(
                `Move ${selected.length} ${selected.length === 1 ? "item" : "items"} to trash?`
            )
        ) {
            return
        }

        const trashedIds = new Set(selected.map(m => m.id))
        await Promise.all(
            selected.map(m => query("markMediaAsDeleted", { mediaId: m.id }))
        )

        mediaController.setMedia(
            mediaController.media.filter(m => !trashedIds.has(m.id))
        )
        if (
            mediaController.visibleMedium &&
            trashedIds.has(mediaController.visibleMedium.id)
        ) {
            mediaController.visibleMedium = null
        }
        varsSvelte.selectedMedias = []
    }
</script>

{#if varsSvelte.selectedMedias.length}
    <main>
        <div class="group">
            <Button
                card
                icon="mdiGroup"
                disabled={varsSvelte.selectedMedias.length <= 1}
                onclick={() => {
                    fetch(`/api/group-together`, {
                        method: "POST",
                        // TODO: rework this completely
                        body: JSON.stringify(
                            varsSvelte.selectedMedias.map(media => media.id)
                        )
                    }).then(() => invalidateAll())
                }}>Group</Button
            >

            <Button
                card
                icon="mdiUngroup"
                disabled={varsSvelte.selectedMedias.length > 1}
            >
                Ungroup
            </Button>

            <Button
                noMargin
                onclick={() => {
                    varsSvelte.selectedMedias = []
                }}
                icon="mdiSelectionOff"
            >
                Clear Selection ({varsSvelte.selectedMedias.length})
            </Button>
        </div>

        <div class="spacer"></div>

        <div class="group">
            <Button card icon="mdiPencil">Rename</Button>
            <Button
                card
                icon="mdiTagPlus"
                onclick={() => addTagToMedia(varsSvelte.selectedMedias)}
                >Add Tag</Button
            >
            <Button
                card
                icon="mdiTagMinus"
                onclick={() => removeTagFromMedia(varsSvelte.selectedMedias)}
            >
                Remove Tag
            </Button>
            <Button
                card
                icon="mdiTrashCan"
                onclick={trashSelectedMedia}
            >
                Trash
            </Button>
        </div>
    </main>
{/if}

<style lang="scss">
    main {
        position: sticky;
        z-index: 99;
        top: 0;

        display: flex;
        flex-wrap: wrap;
        gap: var(--space-xs);
        align-items: center;

        padding: var(--space-sm) var(--space-md);
        border-bottom: 1px solid var(--divider-color);

        background: var(--surface-glass);
        backdrop-filter: blur(12px);
        box-shadow: var(--shadow-sm);

        .group {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-xs);
            align-items: center;
        }

        .spacer {
            flex-grow: 1;
        }
    }
</style>
