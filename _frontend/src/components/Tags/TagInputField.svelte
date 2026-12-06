<script lang="ts">
    import FuzzySearch from "fuzzy-search"
    import { onMount } from "svelte"

    import Icon from "$components/elements/Icon.svelte"
    import { layout } from "$lib/context"
    import {
        default as tagsController,
        type TagExtended
    } from "$lib/controllers/TagsController.svelte"

    let value = $state("")
    let focused = $state(false)

    let selectionIndex = $state(-1)
    let inputElement: HTMLInputElement

    export function focus() {
        inputElement.focus()
    }

    onMount(() => {
        if (focusOnMount) {
            inputElement.focus()
        }
    })

    let {
        alwaysExpanded = false,
        height = 25,
        onselected = (() => {}) as (tag: TagExtended) => void,
        focusOnMount = false
    } = $props()

    const handleKeyDown = (e: KeyboardEvent) => {
        switch (e.key) {
            case "ArrowUp":
                if (selectionIndex > 0) selectionIndex--
                break
            case "ArrowDown":
                if (selectionIndex <= results.length) selectionIndex++
                break
            case "Enter":
                onselected(results[selectionIndex])
                break
            case "Tab":
                e.preventDefault()
                onselected(results[0])
                value = ""
                break
            default:
                selectionIndex = -1
                break
        }
    }

    //   TODO: this should be all and not just some of the tags (aka: should ignore filters)
    let searcher = $derived(
        new FuzzySearch(Object.values(tagsController.tagMap), ["tag"], {
            caseSensitive: false,
            sort: true
        })
    )
    const executeSearch = (query: string) => {
        if (!searcher) return []

        return searcher
            .search(query)
            .slice(0, layout.current == "mobile" ? 15 : 10) as TagExtended[]
    }
    let results: TagExtended[] = $derived(executeSearch(value))
</script>

<main style:--height="{height}px">
    <input
        bind:this={inputElement}
        type="text"
        onfocusin={() => (focused = true)}
        onfocusout={() => (focused = false)}
        bind:value
        onkeydown={e => {
            e.stopPropagation()
            handleKeyDown(e)
        }}
        class:alwaysExpanded
    />

    {#if value?.length > 0 && focused}
        <div class="results">
            {#each results as result, i}
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <div
                    class="result-item"
                    class:active={i == selectionIndex}
                    onmousedown={e => {
                        e.preventDefault() // Prevent input from losing focus immediately
                        onselected(result)
                        value = ""
                    }}
                >
                    {#if result.icon}
                        <Icon name={result.icon} />
                    {/if}
                    <span class="tag-name">{result.tag}</span>
                    <span class="tag-count">{result.count}</span>
                </div>
            {/each}
        </div>
    {/if}
</main>

<style lang="scss">
    $width: 14em;

    main {
        position: relative;

        input {
            box-sizing: border-box;
            width: var(--height);
            height: var(--height);
            border-radius: var(--radius-sm);

            transition:
                width var(--transition-normal),
                border-color var(--transition-fast),
                background var(--transition-fast),
                box-shadow var(--transition-fast);

            &:focus,
            &.alwaysExpanded {
                width: $width;
            }
        }

        .results {
            position: absolute;
            z-index: 10;
            top: calc(var(--height) + var(--space-xs));
            left: 0;

            overflow-y: auto;
            display: flex;
            flex-direction: column;
            gap: var(--space-2xs);

            min-width: max($width, 100%);
            max-height: 280px;
            padding: var(--space-xs);
            border: 1px solid var(--border-color-1);
            border-radius: var(--radius-md);

            background: var(--color-dark-level-base);
            box-shadow: var(--shadow-md);

            .result-item {
                cursor: pointer;

                overflow: hidden;
                display: flex;
                gap: var(--space-sm);
                align-items: center;

                padding: var(--space-xs) var(--space-sm);
                border-radius: var(--radius-sm);

                font-size: var(--text-sm);
                text-transform: capitalize;
                white-space: nowrap;

                transition: background var(--transition-fast);

                &:hover {
                    background: var(--color-dark-level-1-hover);
                }

                &.active {
                    color: var(--accent-foreground);
                    background: var(--accent-background);
                }

                .tag-name {
                    overflow: hidden;
                    flex-grow: 1;
                    text-overflow: ellipsis;
                }

                .tag-count {
                    font-size: var(--text-xs);
                    font-variant-numeric: tabular-nums;
                    color: var(--color-text-muted);
                }
            }
        }
    }
</style>
