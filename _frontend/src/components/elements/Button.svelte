<script lang="ts">
    import type { Snippet } from "svelte"

    import { page } from "$app/state"
    import Icon from "$components/elements/Icon.svelte"
    import Key from "$components/elements/Key.svelte"
    import { type IconName } from "$lib/possibleIcons.svelte"

    let {
        icon = null as IconName | null,
        iconNoTyping = null as string | null,
        iconOpacity = 1,
        count = null as number | null,
        active = false,
        href = null as string | null,
        shortcut = null as {
            modifier: string
            key: string
        } | null,
        hidden = false,
        right = false,
        card = false,
        highlighted = false,
        disabled = false,
        noMargin = false,
        styleOverride = "",
        download = null as null | true,
        transparentButton = false,
        title = null as null | string,
        oncontextmenu = (() => {}) as (e: MouseEvent) => void,
        onclick = (() => {}) as (e: MouseEvent) => void | Promise<void>,
        onmouseenter = (() => {}) as (e: MouseEvent) => void,
        children = null,
        size = "medium" as "small" | "medium" | "large"
    } = $props()

    let loading = $state(false)
    const handleClick = async (e: MouseEvent) => {
        try {
            loading = true
            await onclick?.(e)
        } catch (e) {
            console.error(e)
        } finally {
            loading = false
        }
    }
</script>

<!-- TODO: Maybe we can get rid of the href? -->
<a
    role={href ? undefined : "button"}
    class:loading
    {download}
    {href}
    style={styleOverride}
    class:active={active || (href && href == page.url.pathname)}
    class:hidden={hidden || !children}
    class:right
    class:highlighted
    class:noMargin
    class:transparentButton
    {oncontextmenu}
    onclick={handleClick}
    {onmouseenter}
    class:card
    class:disabled
    {title}
    class:large={size == "large"}
    class:small={size == "small"}
    data-navigable
>
    <div class="section">
        {#if (icon || iconNoTyping) != null}
            <!-- @ts-ignore -->
            <Icon
                nameAlt={icon || iconNoTyping || "mdiHelp"}
                size={size == "large" ? "1.5rem" : "1.25em"}
                opacity={iconOpacity}
            />
        {/if}
        {#if children}
            <span>
                {@render (children as Snippet)()}
            </span>
        {/if}
        {#if shortcut}
            <div style="display: flex;margin-left: 5px">
                <Key compact key={shortcut.modifier} />
                <Key compact key={shortcut.key} />
            </div>
        {/if}
    </div>

    {#if count}
        <div class="section count">
            <span>{count}</span>
        </div>
    {/if}
</a>

<!-- TODO: Reimplement and make it cancel any potential other actions that could have been triggered -->
<!-- {#if shortcut}
    <Shortcut
        modifier={shortcut.modifier as any}
        key={shortcut.key}
        action={onclick}
    />
{/if} -->

<style lang="scss">
    a {
        --outline-size: 1px;
        --border-radius: var(--radius-sm);

        cursor: pointer;
        user-select: none;

        display: flex;
        flex-shrink: 0;
        align-items: center;
        justify-content: space-between;

        padding: 0.45em 0.75em;
        border-radius: var(--border-radius);

        font-size: var(--text-sm);
        font-weight: var(--weight-medium);
        color: var(--color-text);
        text-decoration: none;

        outline: 1px solid transparent;

        transition:
            outline-color var(--transition-fast),
            background var(--transition-fast),
            color var(--transition-fast),
            box-shadow var(--transition-fast),
            transform var(--duration-fast) var(--ease-spring);

        -webkit-app-region: no-drag;
        -webkit-tap-highlight-color: transparent;

        &:not(.noMargin) {
            margin: var(--space-2xs) var(--space-sm);
        }

        &:focus-visible {
            box-shadow: var(--focus-ring);
        }

        &:active:not(.disabled):not(.transparentButton) {
            transform: scale(0.98);
        }

        &.small {
            padding: 0.3em 0.55em;
            font-size: var(--text-xs);
        }

        &.large {
            padding: 0.65em 1em;
            border-radius: var(--radius-md);
            font-size: var(--text-md);
        }

        &.card {
            margin: var(--space-xs);

            background: var(--color-dark-level-2);
            box-shadow: var(--shadow-xs);
            outline: 1px solid var(--border-color-1);
            outline-offset: calc(var(--outline-size) * -1);

            &:hover {
                background: var(--color-dark-level-2-hover) !important;
                box-shadow: var(--shadow-sm);
                outline: 1px solid var(--border-color-1-hover) !important;
            }
        }

        &.disabled {
            pointer-events: none;
            opacity: 0.55;
        }

        &.loading {
            pointer-events: none;
            position: relative;
        }

        &.loading::after {
            content: "";

            position: absolute;
            z-index: 1;
            inset: 0;

            display: flex;
            align-items: center;
            justify-content: center;

            border-radius: inherit;

            background: var(--surface-overlay);
        }

        &.loading::before {
            content: "";

            position: absolute;
            z-index: 2;
            top: 50%;
            left: 50%;

            width: 1em;
            height: 1em;
            margin: -0.5em 0 0 -0.5em;
            border: 2.5px solid transparent;
            border-top-color: currentcolor;
            border-radius: var(--radius-pill);

            animation: spin 0.7s linear infinite;
        }

        &.highlighted {
            color: var(--accent-contrast);

            background: var(--accent);
            box-shadow: var(--shadow-xs);
            outline: 1px solid var(--accent);
            outline-offset: calc(var(--outline-size) * -1);

            @media (hover: hover) and (pointer: fine) {

                &:hover {
                    background: var(--accent-hover) !important;
                    box-shadow: var(--shadow-sm);
                    outline: 1px solid var(--accent-hover) !important;
                    outline-offset: calc(var(--outline-size) * -1);
                }
            }
        }

        .section {
            display: grid;
            grid-auto-flow: column;
            align-items: center;

            span {
                overflow: hidden;

                margin-left: var(--space-xs);

                font-weight: inherit;
                color: inherit;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            &.count {
                margin-left: var(--space-sm);
                font-size: var(--text-xs);
                color: var(--color-text-muted);

                span {
                    margin-left: 0;
                }
            }
        }

        &.hidden {
            align-items: center;
            justify-content: center;

            span {
                display: none;
            }
        }

        &.right {

            &,
            .section {
                flex-direction: row-reverse;
            }
        }

        &.active,
        &.active:hover {
            color: var(--accent-foreground);

            background: var(--accent-background);
            outline: var(--outline-size) solid var(--accent);
            outline-offset: calc(var(--outline-size) * -1);
        }

        @media (pointer: coarse) {
            padding: 0.75em 1em;
        }

        @media (hover: hover) and (pointer: fine) {

            &:hover {

                &:not(.transparentButton) {
                    background: var(--color-dark-level-2);
                    outline: 1px solid var(--border-color-1);
                    outline-offset: calc(var(--outline-size) * -1);
                }

                &.transparentButton {
                    transform: scale(1.08);
                }
            }
        }

        @keyframes spin {

            to {
                transform: rotate(360deg);
            }
        }
    }
</style>
