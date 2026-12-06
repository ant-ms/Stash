<script lang="ts">
    import Icon from "$components/elements/Icon.svelte"
    import tagsController from "$lib/controllers/TagsController.svelte"

    let {
        tag,
        show = "icon-prefered",
        compact = false,
        onclick = () => {},
        oncontextmenu = () => {}
    }: {
        tag: number
        show?: "icon-prefered" | "name-only" | "both"
        compact?: boolean
        onclick?: (e: MouseEvent) => void
        oncontextmenu?: (e: MouseEvent) => void
    } = $props()

    let _tag = $derived(tagsController.tagMap[tag])
</script>

{#key _tag}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <span
        class:compact
        onclick={e => {
            e.preventDefault()
            onclick(e)
        }}
        oncontextmenu={e => {
            e.preventDefault()
            oncontextmenu(e)
        }}
        title={_tag?.icon && (show != "icon-prefered" || !_tag)
            ? _tag.tag
            : null}
    >
        {#if _tag?.icon && show != "name-only"}
            <Icon name={_tag?.icon} size={compact ? 0.9 : 1} />
        {/if}
        {#if _tag?.isAutomatic}
            <Icon name="mdiRobotOutline" size={compact ? 0.9 : 1} />
        {/if}
        {#if show != "icon-prefered" || !_tag?.icon || _tag?.parentId}
            {_tag?.tag}
        {/if}
    </span>
{/key}

<style lang="scss">
    span {
        cursor: pointer;
        user-select: none;

        display: inline-flex;
        gap: var(--space-xs);
        align-items: center;

        margin: var(--space-2xs);
        padding: var(--space-2xs) var(--space-sm);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-pill);

        font-size: var(--text-xs);
        font-weight: var(--weight-medium);
        line-height: var(--leading-tight);
        text-transform: capitalize;

        background: var(--color-dark-level-2);

        transition:
            background var(--transition-fast),
            border-color var(--transition-fast),
            transform var(--duration-fast) var(--ease-spring);

        &:active {
            transform: scale(0.97);
        }

        &.compact {
            cursor: default;
            padding: 2px var(--space-xs);
            border-radius: var(--radius-sm);
        }

        @media (hover: hover) and (pointer: fine) {

            &:hover {
                border-color: var(--border-color-1-hover);
                background: var(--color-dark-level-2-hover);
            }
        }
    }
</style>
