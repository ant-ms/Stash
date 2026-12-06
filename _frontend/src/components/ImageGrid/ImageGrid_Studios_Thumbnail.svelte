<script lang="ts">
    import { onMount } from "svelte"

    import ContextMenu from "$components/ContextMenu.svelte"
    import Icon from "$components/elements/Icon.svelte"
    import TagChip from "$components/Tags/TagChip.svelte"
    import {
        renameGroupName,
        renameMediaName
    } from "$lib/client/actions/mediaActions.svelte"
    import {
        mediaController,
        type MediaType
    } from "$lib/controllers/MediaController.svelte"
    import varsSvelte from "$lib/vars.svelte"

    import GridThumbnail from "./GridThumbnail.svelte"

    interface Props {
        medium: MediaType
        parent?: boolean
        sub?: boolean
        onclick?: (e: MouseEvent) => void
    }

    let {
        medium,
        parent = false,
        sub = false,
        onclick = undefined
    }: Props = $props()

    const leftClick = (e: MouseEvent) => {
        if (e.metaKey) {
            mediaController.visibleMedium = null
            if (varsSvelte.selectedMedias.includes(medium))
                varsSvelte.selectedMedias = varsSvelte.selectedMedias.filter(
                    j => j != medium
                )
            else
                varsSvelte.selectedMedias = [
                    ...varsSvelte.selectedMedias,
                    medium
                ]
        } else {
            varsSvelte.selectedMedias = []
            if (parent) {
                onclick?.(e)
            } else {
                mediaController.visibleMedium = medium
            }
        }
    }

    let groupName: string | null = $state(null)

    onMount(async () => {
        if (parent) {
            groupName = await fetch(
                `/api/group-together/${medium.groupedIntoNamesId}`
            ).then(response => response.text())
        }
    })
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<!-- svelte-ignore a11y_click_events_have_key_events -->

<ContextMenu
    elements={[
        {
            label: "Rename",
            icon: "mdiRename",
            action: async () =>
                parent
                    ? medium.groupedIntoNamesId !== null
                        ? (groupName = await renameGroupName(
                              medium.groupedIntoNamesId,
                              groupName ?? undefined
                          ))
                        : console.error(
                              "Tried to rename a group without medium.groupedIntoNamesId"
                          )
                    : renameMediaName(medium)
        }
    ]}
>
    <main
        onclick={e => leftClick(e)}
        class:active={mediaController.visibleMedium == medium && !parent}
        class:selected={varsSvelte.selectedMedias.includes(medium)}
        class:sub
    >
        <div class="thumb">
            <GridThumbnail
                {medium}
                disableActive
                rigidAspectRatio
                disableZoom
            />
        </div>

        <div class="details">
            {#if parent}
                <b>
                    <Icon name="mdiCardMultiple" size={0.8} />
                    {groupName}
                </b>
            {:else}
                {#key mediaController.visibleMedium == medium ? mediaController.visibleMedium : null}
                    <b>{medium.name}</b>
                {/key}
            {/if}
        </div>

        {#key mediaController.visibleMedium == medium ? mediaController.visibleMedium : null}
            <div class="tags">
                {#each medium.tags as tag}
                    <TagChip {tag} compact />
                {/each}
            </div>
        {/key}
    </main>
</ContextMenu>

<style lang="scss">
    main {
        user-select: none;

        overflow: hidden;
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);

        padding: var(--space-md);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-lg);

        background: var(--color-dark-level-1);
        box-shadow: var(--shadow-xs);

        transition:
            background var(--transition-fast),
            border-color var(--transition-fast),
            box-shadow var(--transition-normal),
            transform var(--transition-normal);

        &.sub {
            margin-left: var(--space-xl);
            border-left: 2px solid var(--accent-soft);
        }

        &.active {
            border-color: var(--accent-foreground);
            background: var(--accent-soft);
            box-shadow: var(--shadow-sm);
        }

        &.selected {
            border-color: var(--accent);
            background: var(--accent-soft);
            box-shadow: var(--shadow-md);
        }

        .details {
            overflow: hidden;
            display: flex;
            flex-direction: column;
            min-height: 36px;

            b {
                overflow: hidden;
                display: -webkit-box;
                -webkit-box-orient: vertical;
                -webkit-line-clamp: 2;
                line-clamp: 2;

                font-size: var(--text-base);
                font-weight: var(--weight-semibold);
                line-height: var(--leading-tight);
                text-overflow: ellipsis;
            }
        }

        .tags {
            overflow-x: auto;
            display: flex;
            gap: var(--space-2xs);
            margin: -2px;
        }

        .thumb {
            position: relative;
        }

        @media (hover: hover) and (pointer: fine) {

            &:hover {
                border-color: var(--border-color-1-hover);
                background: var(--color-dark-level-1-hover);
                box-shadow: var(--shadow-md);
            }
        }
    }
</style>
