<script lang="ts">
    import type { Snippet } from "svelte"

    type Props = {
        title?: string
        children: Snippet
        headerActions?: Snippet
    }

    let { title, children, headerActions }: Props = $props()
</script>

<main>
    <div class="header">
        {#if title}
            <h1>{title}</h1>
        {/if}
        {#if headerActions}
            <div class="actions">
                {@render headerActions()}
            </div>
        {/if}
    </div>
    <div class="content">
        {@render children()}
    </div>
</main>

<style lang="scss">
    main {
        display: flex;
        flex-direction: column;
        height: 100%;

        .header {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-md);
            align-items: center;
            justify-content: space-between;

            padding: var(--space-lg) var(--space-xl);
            border-bottom: 1px solid var(--divider-color);

            background: var(--color-dark-level-base);

            h1 {
                margin: 0;

                font-size: var(--text-xl);
                font-weight: var(--weight-semibold);
                line-height: var(--leading-tight);
                letter-spacing: -0.015em;
            }

            .actions {
                display: flex;
                flex-wrap: wrap;
                gap: var(--space-sm);
                align-items: center;
                justify-content: flex-end;
            }
        }

        .content {
            overflow-y: auto;
            flex: 1;
            padding: var(--space-xl);
        }

        @media (max-width: 768px) {

            .header {
                padding: var(--space-md) var(--space-lg);
            }

            .content {
                padding: var(--space-lg);
                padding-bottom: calc(60px + var(--space-2xl));
            }
        }
    }
</style>
