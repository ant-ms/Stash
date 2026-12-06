<script lang="ts">
    import { onMount } from "svelte"

    import { page } from "$app/state"
    import { mediaController } from "$lib/controllers/MediaController.svelte"
    import tagsController from "$lib/controllers/TagsController.svelte"

    import type { PageData } from "../../routes/[cluster]/$types"

    let pageData = $derived(page.data as PageData)

    let data: {
        tagid: number
        tag: string
        mediaid: number
    }[] = $state([])

    onMount(async () => {
        const res = await fetch(`/api/cluster/${pageData.cluster.id}/index`)
        data = await res.json()
    })

    let filter = $state("")
</script>

<main>
    <div class="search">
        <label>
            <span>Search</span>
            <input type="search" bind:value={filter} placeholder="Filter collections..." />
        </label>
    </div>

    {#each data.filter(d => d.tag.includes(filter.toLowerCase())) as d}
        <button
            type="button"
            class="tag"
            onclick={async () => {
                const matchingTag = tagsController.tagMap[d.tagid]
                if (matchingTag) mediaController.selectedTags = [matchingTag]
            }}
        >
            <div class="tag-thumb">
                <img
                    src={`${page.data.serverURL}/api/media/${d.mediaid}/thumbnail`}
                    alt={d.tag}
                />
            </div>

            <span class="tag-label">{d.tag}</span>
        </button>
    {/each}
</main>

<style lang="scss">
    main {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: var(--space-md);

        .search {
            grid-column: 1 / -1;
            width: 100%;
            margin-bottom: var(--space-xs);

            label {
                display: inline-flex;
                gap: var(--space-sm);
                align-items: center;

                font-size: var(--text-sm);
                font-weight: var(--weight-medium);
                color: var(--color-text-muted);
            }

            input {
                min-width: 240px;
                padding: var(--space-xs) var(--space-md);
                border-radius: var(--radius-md);

                &:focus-visible {
                    box-shadow: var(--focus-ring);
                }
            }
        }
    }

    .tag {
        all: unset;

        cursor: pointer;

        overflow: hidden;
        display: grid;
        grid-template-rows: 260px auto;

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
        }

        .tag-label {
            overflow: hidden;

            padding: var(--space-sm) var(--space-md);
            border-top: 1px solid var(--divider-color);

            font-size: var(--text-sm);
            font-weight: var(--weight-medium);
            text-align: center;
            text-overflow: ellipsis;
            white-space: nowrap;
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
