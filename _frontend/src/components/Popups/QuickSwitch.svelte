<script lang="ts">
    import { onMount } from "svelte"

    import Icon from "$components/elements/Icon.svelte"
    import { refreshFilters } from "$lib/client/QuickSwitchHelpers/filters.svelte"
    import {
        executeSearch,
        type ResultsType
    } from "$lib/client/QuickSwitchHelpers/search.svelte"
    import { layout } from "$lib/context"
    import { controller } from "$lib/stores.svelte"
    import Popup from "$reusables/Popup.svelte"

    let value = $state("")
    let startCharacter = $derived(value.length ? value[0] : "")
    let selectedIndex = $state(0)
    let submenuOverwrite: ResultsType = $state([])
    const results = $derived(executeSearch(value))

    $effect(() => {
        refreshFilters(startCharacter)
    })

    onMount(() => {
        const input = document.getElementById(
            "quick-switch-input"
        ) as HTMLInputElement
        input.focus()
    })
</script>

<Popup hideHeader onclose={() => $controller.setPopup(null)}>
    <main class:mobile={layout.current == "mobile"}>
        <input
            id="quick-switch-input"
            type="search"
            placeholder="Search for #tags, @filters, !clusters, or /commands"
            bind:value
            autocomplete="off"
            onkeydown={(e: KeyboardEvent) => {
                const selected = (
                    submenuOverwrite.length ? submenuOverwrite : results
                )[selectedIndex]
                if (e.key == "ArrowUp") {
                    if (selectedIndex > 0) selectedIndex--
                } else if (e.key == "ArrowDown") {
                    if (selectedIndex <= results.length) selectedIndex++
                } else if (e.key == "Enter") {
                    if (selected.onEnter) {
                        selected.onEnter(e)
                    } else if (selected.submenu) {
                        submenuOverwrite = selected.submenu
                    }
                } else if (e.key == "Tab") {
                    e.preventDefault()
                    if (selected.submenu) {
                        submenuOverwrite = selected.submenu
                    }
                } else if (e.key == "Backspace" && submenuOverwrite.length) {
                    submenuOverwrite = []
                    e.preventDefault()
                } else {
                    selectedIndex = 0
                }
            }}
        />
        <div class="search-result-section">
            {#each submenuOverwrite.length ? submenuOverwrite : results as result, i}
                <div
                    class="result-row"
                    class:selected={selectedIndex == i}
                    onmousedown={e => {
                        if (result.onEnter) {
                            result.onEnter(e as any)
                        } else if (result.submenu) {
                            submenuOverwrite = result.submenu
                        }
                    }}
                >
                    <div class="icon">
                        <Icon
                            name={result.icon}
                            size={0.8}
                            opacity={result.iconOpacity}
                        />
                    </div>
                    <span class="label">
                        {result.label}{#if result.submenu}
                            /...
                        {/if}
                    </span>
                    {#if result.action}
                        <div class="action">{result.action}</div>
                    {/if}
                </div>
            {/each}
        </div>
        <!-- <div class="currently-selected-section">
      <div class="badge">
        <Icon name="mdiTag" size={0.8} />
        <span>#pet/cats</span>
      </div>
    </div> -->
    </main>
</Popup>

<style lang="scss">
    main {
        display: grid;
        gap: var(--space-md);
        min-width: min(520px, 85vw);

        input {
            margin: calc(var(--space-sm) * -1);
            margin-bottom: 0;
            padding: var(--space-md) var(--space-lg);
            border: none;
            border-bottom: 1px solid var(--divider-color);
            border-radius: 0;

            font-size: var(--text-md);

            background: transparent;

            &:focus-visible {
                box-shadow: none;
            }
        }

        .search-result-section {
            display: grid;
            gap: var(--space-xs);

            .result-row {
                cursor: pointer;

                display: flex;
                gap: var(--space-sm);
                align-items: center;

                padding: var(--space-sm) var(--space-md);
                border: 1px solid transparent;
                border-radius: var(--radius-md);

                transition:
                    background var(--transition-fast),
                    border-color var(--transition-fast);

                .icon {
                    display: flex;
                    flex-shrink: 0;
                    align-items: center;
                    justify-content: center;

                    width: 24px;
                    height: 24px;
                    border-radius: var(--radius-sm);
                }

                .label {
                    display: flex;
                    flex-grow: 1;
                    align-items: center;
                    font-weight: var(--weight-medium);
                }

                .action {
                    display: flex;
                    align-items: center;
                    justify-content: center;

                    padding: var(--space-2xs) var(--space-sm);
                    border: 1px solid var(--border-color-base);
                    border-radius: var(--radius-sm);

                    font-size: var(--text-xs);
                    color: var(--color-text-muted);

                    background-color: var(--color-dark-level-2);
                }

                &.selected {
                    border-color: var(--border-color-1-hover);
                    background-color: var(--color-dark-level-2);
                }

                @media (hover: hover) and (pointer: fine) {

                    &:hover {
                        background-color: var(--color-dark-level-1-hover);
                    }
                }
            }
        }

        .currently-selected-section {
            display: flex;
            justify-content: space-between;
            padding: var(--space-xs);
            padding-top: 0;

            .badge {
                display: flex;
                align-items: center;

                padding: var(--space-xs) var(--space-sm);
                border: 1px solid var(--border-color-1);
                border-radius: var(--radius-md);

                background-color: var(--color-dark-level-2);

                span {
                    margin-left: var(--space-sm);
                }
            }
        }

        &.mobile {
            min-width: unset;

            input {
                margin: 0;
                border: 1px solid var(--border-color-1);
                border-radius: var(--radius-md);
                background: var(--color-dark-level-1);
            }
        }
    }
</style>
