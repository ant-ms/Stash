<script lang="ts">
    import FuzzySearch from "fuzzy-search"
    import { onMount, type Snippet } from "svelte"

    import { layout } from "$lib/context"

    type T = $$Generic<Record>
    type TAsArray = Array<T>

    let {
        data,
        searchAttributes,
        conditionAttribute = null,
        placeholder = "",
        value = $bindable(""),
        children,
        onselected = () => {}
    }: {
        data: TAsArray
        searchAttributes: string[]
        conditionAttribute?: keyof T | null
        placeholder?: string
        value?: string
        children: Snippet<[T]>
        onselected?: (d: T) => void
    } = $props()

    let inputBox: HTMLInputElement
    let selectedIndex = $state(0)

    let searcher: any = $state(null)

    const executeSearch = (query: string) => {
        if (!searcher) return []

        return searcher
            .search(query)
            .filter((d: any) => typeof d != "string" || d != ".DS_STORE")
            .slice(0, layout.current == "mobile" ? 15 : 10) as T
    }
    let results: T[] = $derived(executeSearch(value))

    $effect(() => {
        searcher = new FuzzySearch(
            data.filter(t =>
                conditionAttribute == null ? true : t[conditionAttribute]
            ),
            searchAttributes,
            {
                caseSensitive: false,
                sort: true
            }
        )
    })

    const onInput = (event: KeyboardEvent) => {
        if (event.key == "ArrowUp") {
            if (selectedIndex > 0) selectedIndex--
        }

        if (event.key == "ArrowDown") {
            if (selectedIndex <= results.length) selectedIndex++
        }

        if (event.key == "Enter") {
            onselected(results[selectedIndex])
        }
    }

    onMount(() => {
        inputBox.focus()
    })
</script>

<main>
    <input
        type="search"
        bind:value
        onkeydown={e => onInput(e)}
        bind:this={inputBox}
        {placeholder}
    />

    {#each results as result, i}
        <div class:active={i == selectedIndex}>
            {@render children(result)}
        </div>
    {/each}
</main>

<style lang="scss">
    main {
        display: grid;
        gap: var(--space-xs);
        max-width: 100%;

        input {
            margin-bottom: var(--space-sm);
            padding: var(--space-sm) var(--space-md);
            border-radius: var(--radius-md);

            &:focus-visible {
                box-shadow: var(--focus-ring);
            }
        }

        div {
            display: flex;
            gap: var(--space-sm);
            align-items: center;
            justify-content: space-between;

            padding: var(--space-sm) var(--space-md);
            border: 1px solid transparent;
            border-radius: var(--radius-sm);

            background: transparent;

            transition:
                background var(--transition-fast),
                border-color var(--transition-fast);

            &.active {
                border-color: var(--border-color-1-hover);
                background: var(--color-dark-level-2);
            }
        }
    }
</style>
