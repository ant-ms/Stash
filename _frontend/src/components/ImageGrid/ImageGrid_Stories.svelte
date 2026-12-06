<script lang="ts">
    import { PressedKeys } from "runed"
    import { onMount } from "svelte"
    import SvelteMarkdown from "svelte-markdown"

    import { page } from "$app/state"
    import query from "$lib/client/call"
    import { controller } from "$lib/stores.svelte"
    import varsSvelte from "$lib/vars.svelte"

    import type { PageData } from "../../routes/[cluster]/$types"

    interface StoryType {
        id: string
        title: string
    }

    let pageData = page.data as PageData

    $effect(() => {
        varsSvelte.layout.hideSidebar = storyPromise != null
    })

    let story: StoryType | null = $state(null)
    let storyPromise = $derived(
        story
            ? query("getStoryContent", { id: (story as StoryType).id }).then(
                  content => {
                      varsSvelte.selectedChapterIndex = 0
                      varsSvelte.chaptersOfStory = []

                      const chapters = content.split("\n#")

                      for (const i in chapters) {
                          const chapter = chapters[i]

                          varsSvelte.chaptersOfStory.push(
                              chapter.split("\n")[0].replaceAll("#", "").trim()
                          )
                      }

                      return content
                  }
              )
            : null
    )

    const selectStory = async (_story: StoryType) => {
        story = _story

        window.history.pushState({ storyOpen: true }, "")
    }

    onMount(() => {
        const keys = new PressedKeys()
        keys.onKeys(["c"], () => {
            $controller.setPopup("Create Story")
        })
    })
</script>

<svelte:window onpopstate={() => (varsSvelte.chaptersOfStory = [])} />

{#if storyPromise}
    {#await storyPromise}
        <p>Loading...</p>
    {:then source}
        <div class="content">
            <div class="header">
                <h1>{story?.title}</h1>
            </div>
            <div class="content-body">
                <SvelteMarkdown {source} options={{}} />
            </div>
        </div>
    {/await}
{:else}
    <main class="stories-grid">
        {#await pageData.streamed.stories then stories}
            {#each stories as story}
                <button
                    type="button"
                    class="story"
                    onclick={() => selectStory(story)}
                >
                    <div class="title">
                        {story.title}
                    </div>
                    <div class="date">
                        {new Date(story.date).toISOString().slice(0, 10)}
                    </div>
                </button>
            {/each}
        {/await}
    </main>
{/if}

<style lang="scss">
    @import url("https://fonts.googleapis.com/css2?family=Literata:ital,opsz,wght@0,7..72,200..900;1,7..72,200..900&display=swap");

    .content {
        max-width: 48rem;
        margin: auto;
        padding: var(--space-lg) var(--space-md) var(--space-2xl);

        font-family: "Literata", serif;
        font-size: var(--text-md);
        line-height: 1.75;
        text-align: justify;

        .content-body {
            width: 100%;
        }

        :global(h3),
        :global(h4),
        :global(h5),
        :global(h6) {
            font-weight: var(--weight-medium);
        }

        :global(p),
        :global(h2),
        :global(h3),
        :global(h4),
        :global(h5),
        :global(h6) {
            padding: 0 var(--space-md);
            border-right: 3px solid transparent;
            border-left: 3px solid transparent;
            transition: border-color var(--transition-normal);
        }

        .header {
            display: flex;
            justify-content: center;

            margin-bottom: var(--space-lg);
            padding-bottom: var(--space-md);
            border-bottom: 1px solid var(--divider-color);

            h1 {
                margin: 0;

                font-size: 2.25rem;
                font-weight: 800;
                line-height: var(--leading-tight);
                text-align: center;
            }
        }

        :global(h2) {
            font-size: 1.75rem;
            font-weight: var(--weight-semibold);

            &:first-child {
                margin-top: 0;
            }
        }

        :global(p) {
            font-weight: var(--weight-regular);
            letter-spacing: 0.2px;

            &:hover {
                border-left-color: var(--accent-foreground);
            }
        }

        :global(hr) {
            margin: var(--space-xl) 0;
            border: none;
            border-top: 1px solid var(--divider-color);
        }
    }

    main.stories-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
        gap: var(--space-md);

        .story {
            all: unset;

            cursor: pointer;

            display: flex;
            flex-direction: column;
            justify-content: space-between;

            padding: var(--space-md);
            border: 1px solid var(--border-color-base);
            border-radius: var(--radius-lg);

            background: var(--color-dark-level-1);
            box-shadow: var(--shadow-xs);

            transition:
                background var(--transition-fast),
                border-color var(--transition-fast),
                transform var(--transition-normal),
                box-shadow var(--transition-normal);

            .title {
                overflow: hidden;
                display: -webkit-box;
                -webkit-box-orient: vertical;
                -webkit-line-clamp: 4;
                line-clamp: 4;

                height: 112px;
                padding: var(--space-xs);

                font-size: var(--text-base);
                font-weight: var(--weight-medium);
                line-height: var(--leading-normal);
            }

            .date {
                display: flex;
                justify-content: center;

                margin-top: var(--space-sm);
                padding-top: var(--space-xs);
                border-top: 1px solid var(--divider-color);

                font-family: var(--font-mono);
                font-size: var(--text-xs);
                color: var(--color-text-muted);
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
                }
            }
        }
    }
</style>
