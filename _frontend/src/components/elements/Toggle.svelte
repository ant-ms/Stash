<script lang="ts">
    let {
        toggle,
        enable,
        disable,
        state = $bindable()
    }: {
        toggle?: (value: boolean) => void
        enable?: (value: boolean) => void
        disable?: (value: boolean) => void
        state: boolean
    } = $props()

    //   $: if (state != undefined) toggle(state)
    //   $: if (state == true) dispatch("enable")
    //   $: if (state == false) dispatch("disable")
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<!-- svelte-ignore event_directive_deprecated -->
<main
    class:on={state}
    onclick={() => {
        state = !state
        if (state != undefined && toggle) toggle(state)
        if (state == true && enable) enable(true)
        if (state == false && disable) disable(false)
    }}
>
    <!-- svelte-ignore element_invalid_self_closing_tag -->
    <div class:on={state} class:off={!state}></div>
</main>

<style lang="scss">
    $size: 18px;
    $padding: 3px;

    main {
        cursor: pointer;

        position: relative;

        width: $size * 2.25;
        height: $size;
        padding: $padding;
        border: 1px solid var(--border-color-1);
        border-radius: var(--radius-pill);

        background: var(--color-dark-level-2);
        box-shadow: var(--shadow-xs);

        transition:
            background var(--transition-normal),
            border-color var(--transition-normal),
            box-shadow var(--transition-fast);

        &.on {
            border-color: var(--accent);
            background: var(--accent);
        }

        div {
            position: absolute;
            top: $padding;
            right: $padding;

            width: $size;
            height: $size;
            border-radius: var(--radius-pill);

            background: var(--color-text-muted);
            box-shadow: var(--shadow-xs);

            transition:
                transform var(--duration-normal) var(--ease-spring),
                background var(--transition-fast);

            &.off {
                transform: translate(-125%, 0);
            }

            &.on {
                background: var(--accent-contrast);
            }
        }

        @media (hover: hover) and (pointer: fine) {

            &:hover {
                border-color: var(--border-color-1-hover);

                &.on {
                    border-color: var(--accent-hover);
                    background: var(--accent-hover);
                }

                div.off {
                    background: var(--color-text);
                }
            }
        }
    }
</style>
