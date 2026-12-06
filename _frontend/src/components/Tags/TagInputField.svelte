<script lang="ts">
    import { onMount, tick } from "svelte"

    import Icon from "$components/elements/Icon.svelte"
    import { layout } from "$lib/context"
    import {
        default as tagsController,
        type TagExtended
    } from "$lib/controllers/TagsController.svelte"

    import { resolveAutocompleteKey, searchTags } from "./tagAutocomplete"

    const portal = (node: HTMLElement) => {
        document.body.appendChild(node)
        return {
            destroy() {
                node.remove()
            }
        }
    }

    let value = $state("")
    let focused = $state(false)

    let selectionIndex = $state(0)
    let inputElement: HTMLInputElement

    let dropdownTop = $state(0)
    let dropdownLeft = $state(0)
    let dropdownMinWidth = $state(224)

    const updateDropdownPosition = () => {
        if (!inputElement) return
        const rect = inputElement.getBoundingClientRect()
        dropdownTop = rect.bottom + 4
        dropdownLeft = Math.min(rect.left, Math.max(8, window.innerWidth - 240))
        dropdownMinWidth = Math.max(rect.width, 224)
    }

    export function focus() {
        inputElement.focus()
    }

    onMount(() => {
        if (focusOnMount) {
            inputElement.focus()
        }

        const reposition = () => {
            if (focused && value.length > 0) {
                updateDropdownPosition()
            }
        }
        window.addEventListener("resize", reposition)
        window.addEventListener("scroll", reposition, true)

        return () => {
            window.removeEventListener("resize", reposition)
            window.removeEventListener("scroll", reposition, true)
        }
    })

    let {
        alwaysExpanded = false,
        height = 25,
        onselected = (() => {}) as (tag: TagExtended) => void,
        focusOnMount = false
    } = $props()

    let results: TagExtended[] = $derived(
        searchTags(
            Object.values(tagsController.tagMap),
            value,
            layout.current == "mobile" ? 15 : 10
        )
    )

    $effect(() => {
        value
        if (focused && value.length > 0) {
            tick().then(updateDropdownPosition)
        }
        if (selectionIndex >= results.length) {
            selectionIndex = 0
        }
    })

    const selectTag = (tag: TagExtended) => {
        onselected(tag)
        value = ""
        selectionIndex = 0
    }

    const handleKeyDown = (e: KeyboardEvent) => {
        const action = resolveAutocompleteKey(e.key, results, selectionIndex)
        switch (action.type) {
            case "move":
                e.preventDefault()
                selectionIndex = action.nextIndex
                break
            case "select":
                e.preventDefault()
                selectTag(action.tag)
                break
            case "close":
                e.preventDefault()
                focused = false
                inputElement?.blur()
                break
            case "reset":
                selectionIndex = 0
                break
        }
    }
</script>

<main style:--height="{height}px">
    <input
        bind:this={inputElement}
        type="text"
        onfocusin={() => {
            focused = true
            updateDropdownPosition()
        }}
        onfocusout={() => (focused = false)}
        bind:value
        onkeydown={e => {
            e.stopPropagation()
            handleKeyDown(e)
        }}
        class:alwaysExpanded
    />

    {#if value?.length > 0 && focused && results.length > 0}
        <div
            class="tag-autocomplete-results"
            use:portal
            style:top="{dropdownTop}px"
            style:left="{dropdownLeft}px"
            style:min-width="{dropdownMinWidth}px"
        >
            {#each results as result, i (result.id)}
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <div
                    class="result-item"
                    class:active={i == selectionIndex}
                    onmousedown={e => {
                        e.preventDefault() // Prevent input from losing focus immediately
                        selectTag(result)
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
    }

    :global(.tag-autocomplete-results) {
        position: fixed;
        z-index: 10000;

        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: var(--space-2xs);

        max-width: 320px;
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
            color: var(--color-text);
            text-transform: capitalize;
            white-space: nowrap;

            transition: background var(--transition-fast);

            &:hover {
                background: var(--color-dark-level-1-hover);
            }

            &.active {
                background: var(--accent-background);
                outline: 1px solid var(--accent);
                outline-offset: -1px;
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
</style>
