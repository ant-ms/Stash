<script lang="ts">
    import Icon from "$components/elements/Icon.svelte"
    import { type IconName } from "$lib/possibleIcons.svelte"

    function portal(node: HTMLElement) {
        document.body.appendChild(node)
        return {
            destroy() {
                node.remove()
            }
        }
    }

    type T = $$Generic<Record>

    type Props = {
        options: {
            value: T
            name?: string
            icon?: IconName
            disabled?: boolean
        }[]
        value?: T
        prefix?: string
        width?: number
        hideName?: boolean
        allowMouseWheel?: boolean
        large?: boolean
        position?: "top" | "bottom"
        onchange?: (value: T) => void
        oncontextmenu?: (e: MouseEvent) => void
    }

    let {
        options,
        value = $bindable(options[0].value),
        prefix = "",
        width = 150,
        hideName = false,
        allowMouseWheel = false,
        large = false,
        position = "bottom",
        onchange = () => {},
        oncontextmenu = () => {}
    }: Props = $props()

    let main: HTMLElement
    let open = $state(false)
    let top = $state(0)
    let left = $state(0)
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<main
    bind:this={main}
    class:large
    class:open
    {oncontextmenu}
    onclick={() => {
        const rect = main.getBoundingClientRect()
        left = rect.left

        if (position === "bottom") {
            top = rect.bottom + 4
        } else if (position === "top") {
            top = rect.top - 4 - options.length * 30
        }

        open = !open
    }}
    style:min-width={width > 0 ? `${width}px` : "100%"}
    onwheel={e => {
        if (!allowMouseWheel) return
        const index = options.findIndex(o => o.value === value)
        if (e.deltaY > 0) {
            value = options[index + 1]?.value || options[0].value
        } else {
            value =
                options[index - 1]?.value || options[options.length - 1].value
        }
        onchange(value)
    }}
    data-navigable
>
    {#if options.find(o => o.value == value)?.icon}
        <div class="icon">
            <Icon size={0.8} name={options.find(o => o.value == value)?.icon} />
        </div>
    {/if}
    {#if !hideName}
        <span>
            {prefix ? `${prefix}: ` : ""}
            {options.find(o => o.value == value)?.name || value}
        </span>
    {/if}
    <div class="arrow">
        <Icon size={0.8} name="mdiChevronDown" />
    </div>
</main>

{#if open}
    <div
        class="options"
        use:portal
        style:top="{top}px"
        style:left="{left}px"
        style:width="{width}px"
    >
        {#each options.filter(o => !o.disabled) as o}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <span
                class:active={o.value === value}
                onclick={e => {
                    value = o.value
                    onchange(o.value)
                    open = false
                }}
                data-navigable
            >
                {#if o.icon}
                    <Icon size={0.8} name={o.icon} />
                {/if}
                {o.name}
            </span>
        {/each}
    </div>
{/if}

<style lang="scss">
    main {
        cursor: pointer;
        user-select: none;

        position: relative;

        display: flex;
        gap: var(--space-xs);
        align-items: center;

        box-sizing: border-box;
        width: max-content;
        min-width: 0;
        padding: var(--space-xs) var(--space-sm);
        border: 1px solid var(--border-color-1);
        border-radius: var(--radius-sm);

        font-size: var(--text-sm);
        font-weight: var(--weight-medium);
        color: var(--color-text);

        background: var(--color-dark-level-base);
        box-shadow: var(--shadow-xs);

        transition:
            background var(--transition-fast),
            border-color var(--transition-fast),
            box-shadow var(--transition-fast);

        -webkit-app-region: no-drag;

        &:focus-visible {
            box-shadow: var(--focus-ring);
        }

        &.open {
            border-color: var(--accent);
            box-shadow: var(--focus-ring);

            .arrow {
                transform: rotate(180deg);
                color: var(--accent-foreground);
            }
        }

        &.large {
            padding: var(--space-sm) var(--space-md);
            border-radius: var(--radius-md);
        }

        span {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .arrow {
            display: flex;
            flex-shrink: 0;
            align-items: center;

            margin-left: auto;
            padding-left: var(--space-xs);

            color: var(--color-text-muted);

            transition:
                transform var(--transition-fast),
                color var(--transition-fast);
        }

        .icon {
            display: flex;
            flex-shrink: 0;
            align-items: center;
            color: var(--color-text-muted);
        }

        @media (hover: hover) and (pointer: fine) {

            &:hover {
                border-color: var(--border-color-1-hover);
                background: var(--color-dark-level-1-hover);
            }
        }
    }

    .options {
        user-select: none;

        position: fixed;
        z-index: 999;

        display: flex;
        flex-direction: column;
        gap: var(--space-2xs);

        padding: var(--space-xs);
        border: 1px solid var(--border-color-1);
        border-radius: var(--radius-md);

        background: var(--color-dark-level-base);
        box-shadow: var(--shadow-md);

        span {
            cursor: pointer;

            display: flex;
            gap: var(--space-sm);
            align-items: center;

            padding: var(--space-xs) var(--space-sm);
            border-radius: var(--radius-xs);

            font-size: var(--text-sm);
            font-weight: var(--weight-regular);
            color: var(--color-text);
            text-wrap: nowrap;

            transition:
                background var(--transition-fast),
                color var(--transition-fast);

            &:hover {
                background: var(--color-dark-level-2);
            }

            &.active {
                font-weight: var(--weight-medium);
                color: var(--accent-foreground);
                background: var(--accent-soft);

                &:hover {
                    background: var(--accent-background);
                }
            }
        }
    }
</style>
