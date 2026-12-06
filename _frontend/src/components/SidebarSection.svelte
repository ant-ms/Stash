<script lang="ts">
    interface Props {
        title?: string | null
        justify?: boolean
        horizontal?: boolean
        children?: import("svelte").Snippet
    }

    let {
        title = null,
        justify = false,
        horizontal = false,
        children
    }: Props = $props()
</script>

<div class="sidebar-section" class:justified={justify} class:horizontal>
    {#if title}
        <div class="section-title">
            <span>{title}</span>
        </div>
    {/if}

    {@render children?.()}
</div>

<style lang="scss">
    .sidebar-section {
        display: flex;
        flex-direction: column;
        gap: var(--space-2xs);
        margin-bottom: var(--space-sm);
    }

    .sidebar-section.justified {
        flex-direction: row;
        gap: var(--space-sm);
        justify-content: space-between;
        margin: var(--space-sm);
    }

    .sidebar-section.horizontal {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: var(--space-xs);

        max-width: 100%;
        margin-top: var(--space-sm);
        padding: 0 var(--space-sm);
    }

    .section-title {
        display: flex;
        justify-content: space-between;
        padding: var(--space-xs) var(--space-md) var(--space-2xs);

        span {
            display: block;

            font-size: var(--text-xs);
            font-weight: var(--weight-semibold);
            color: var(--color-text-subtle);
            text-transform: uppercase;
            letter-spacing: 0.06em;
        }
    }
</style>
