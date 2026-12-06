<script lang="ts">
    import FuzzySearch from "fuzzy-search"
    import { onMount, type Snippet } from "svelte"

    import Button from "$components/elements/Button.svelte"
    import { layout } from "$lib/context"
    import { controller, settings } from "$lib/stores.svelte"
    import Popup from "$reusables/Popup.svelte"

    type T = $$Generic<Record>
    type TAsArray = Array<T>

    let {
        promise,
        searchAttributes,
        disableClose = false,
        conditionAttribute = null,
        placeholder = "",
        value = $bindable(""),
        children,
        onclose = () => {},
        onselected = () => {}
    }: {
        promise: Promise<TAsArray>
        searchAttributes: string[]
        disableClose?: boolean
        conditionAttribute?: keyof T | null
        placeholder?: string
        value?: string
        children: Snippet<[T]>
        onclose?: () => void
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

    promise.then(data => {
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
            if (!disableClose) {
                onclose()
                $controller.setPopup(null)
            }
            onselected(results[selectedIndex])
        }
    }

    onMount(() => {
        inputBox.focus()
    })
</script>

<Popup {onclose} hideHeader>
    <main>
        <input
            type="search"
            bind:value
            onkeydown={e => onInput(e)}
            bind:this={inputBox}
            {placeholder}
        />

        {#each results as result, i}
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
                class:active={i == selectedIndex}
                onclick={() => {
                    if (!disableClose) {
                        onclose()
                        $controller.setPopup(null)
                    }
                    onselected(results[i])
                }}
            >
                {@render children(result)}
            </div>
        {/each}

        {#if layout.current == "mobile"}
            <div class="mobileNavigationButtons">
                <Button
                    card
                    icon="mdiArrowUp"
                    onclick={() => {
                        if (selectedIndex > 0) selectedIndex--
                    }}
                />
                <Button
                    card
                    icon="mdiArrowDown"
                    onclick={() => {
                        if (selectedIndex <= results.length) selectedIndex++
                    }}
                />
                <Button
                    card
                    icon="mdiKeyboardReturn"
                    onclick={() => {
                        if (!disableClose) {
                            onclose()
                            $controller.setPopup(null)
                        }
                        onselected(results[selectedIndex])
                    }}
                />
            </div>
        {/if}
    </main>
</Popup>

<style lang="scss">
    main {
        display: grid;
        gap: var(--space-xs);
        min-width: min(460px, 85vw);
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
            cursor: pointer;

            display: flex;
            gap: var(--space-sm);
            align-items: center;
            justify-content: space-between;

            padding: var(--space-sm) var(--space-md);
            border: 1px solid transparent;
            border-radius: var(--radius-md);

            background: transparent;

            transition:
                background var(--transition-fast),
                border-color var(--transition-fast);

            &:hover {
                background: var(--color-dark-level-1-hover);
            }

            &.active {
                border-color: var(--border-color-1-hover);
                background: var(--color-dark-level-2);
            }

            &.mobileNavigationButtons {
                position: absolute;
                right: var(--space-md);
                bottom: var(--space-md);

                padding: var(--space-xs);
                border: 1px solid var(--border-color-base);
                border-radius: var(--radius-lg);

                background: var(--color-dark-level-base);
                box-shadow: var(--shadow-md);
            }
        }
    }
</style>
