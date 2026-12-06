<script lang="ts">
    import { page } from "$app/state"
    import Button from "$components/elements/Button.svelte"
    import { layout } from "$lib/context"
    import { mediaController } from "$lib/controllers/MediaController.svelte"
    import vars from "$lib/vars.svelte"

    import type { PageData } from "../../routes/[cluster]/$types"
    import FilterBar from "./FilterBar.svelte"
    import ImageGridCollection from "./ImageGrid_Collection.svelte"
    import ImageGridPage from "./ImageGrid_Page.svelte"
    import ImageGridStories from "./ImageGrid_Stories.svelte"
    import ImageGridStudios from "./ImageGrid_Studios.svelte"
    import ImageGridTable from "./ImageGrid_Table.svelte"

    let pageData = $derived(page.data as PageData)
</script>

<main>
    {#if vars.layout.isFilterBarVisible && layout.current != "mobile"}
        <FilterBar />
    {/if}
    {#if pageData.cluster.type == "collection" && !mediaController.selectedTags.length}
        <ImageGridCollection />
    {:else if pageData.cluster.type == "stories"}
        <ImageGridStories />
    {:else}
        <!-- TODO -->
        <!-- {#if pageData.cluster.type == "collection"}
        <div id="collectionGroups">
          {#if mediaController.selectedTags.length == 1 && mediaController.selectedTags[0].includes("/")}
            <Button
              card
              icon="mdiFolderArrowUpOutline"
              onclick={() =>
                selectedTags.set([
                  mediaController.selectedTags[0].replace(/\/[^\/]+$/, "").toLowerCase()
                ])}
            >
              {mediaController.selectedTags[0].replace(/\/.+$/, "")}
            </Button>
          {/if}

          {#if tagsController.tags_flat}
            {#each tagsController.tags_flat
              .filter(t => t.tag
                  .join("/")
                  .toLowerCase()
                  .startsWith(mediaController.selectedTags[0].toString()))
              .filter(t => t.tag
                    .join("/")
                    .toLowerCase() != mediaController.selectedTags[0].toString())
              .sort((a, b) => a.tag
                  .join("/")
                  .localeCompare(b.tag.join("/"))) as { tag }}
              <Button
                card
                icon="mdiFolderArrowDownOutline"
                onclick={() => selectedTags.set([tag.join("/").toLowerCase()])}
              >
                {tag.slice(-1)}
              </Button>
            {/each}
          {/if}
        </div>
      {/if} -->

        <section>
            {#each mediaController.pages as { hash, media }: { hash: string; media: MediaType[] }, i (i)}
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

    #collectionGroups {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: var(--space-sm);
        margin-bottom: var(--space-sm);
    }
</style>
