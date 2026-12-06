<script lang="ts">
    import { layout } from "$lib/context"
    import {
        mediaController,
        type MediaType
    } from "$lib/controllers/MediaController.svelte"
    import IntersectionObserver from "$reusables/IntersectionObserver.svelte"

    import ImageGridStudiosThumbnail from "./ImageGrid_Studios_Thumbnail.svelte"

    interface Props {
        media: Array<MediaType & { disabled?: Boolean; expanded?: Boolean }>
        i: number
    }

    let { media, i }: Props = $props()

    const getProcessedMedia = $state((oldMedia: typeof media) => {
        let alreadyProcessedGroupedInto: number[] = []
        let newMedia: typeof media = []
        for (let i = 0; i < media.length; i++) {
            const element = oldMedia[i]
            if (element.groupedIntoNamesId != null) {
                if (
                    !alreadyProcessedGroupedInto.includes(
                        element.groupedIntoNamesId
                    )
                ) {
                    alreadyProcessedGroupedInto.push(element.groupedIntoNamesId)
                    newMedia.push(element)
                }
            } else {
                newMedia.push(element)
            }
        }
        return newMedia
    })

    const getSortedMatchingMedia = (medium: (typeof media)[0]) => {
        return medium.groupedIntoNamesId == null
            ? [medium]
            : media
                  .filter(
                      m => m.groupedIntoNamesId == medium.groupedIntoNamesId
                  )
                  .sort((a, b) => a.name.localeCompare(b.name))
    }
</script>

<IntersectionObserver once={true} top={750} delay={i > 0 ? 300 : 0}>
    {#snippet children({ intersecting })}
        {#if intersecting}
            <main class:isMobile={layout.current == "mobile"}>
                {#each getProcessedMedia(media) as medium (medium.id)}
                    <ImageGridStudiosThumbnail
                        {medium}
                        onclick={() => (medium.expanded = !medium.expanded)}
                        parent={medium.groupedIntoNamesId != null}
                    />

                    {#if medium.groupedIntoNamesId != null && medium.expanded}
                        <div style="grid-column: 1/-1;"></div>
                        {#each getSortedMatchingMedia(medium) as subMedium (subMedium.id)}
                            <ImageGridStudiosThumbnail sub medium={subMedium} />
                        {/each}
                        <div style="grid-column: 1/-1;"></div>
                    {/if}
                {/each}
            </main>
        {/if}
    {/snippet}
</IntersectionObserver>

<style lang="scss">
    main {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
        gap: var(--space-md);
        margin-bottom: var(--space-lg);

        .groupActions {
            display: flex;
        }

        &.isMobile {
            gap: var(--space-sm);
        }
    }
</style>
