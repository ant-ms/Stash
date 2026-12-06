<script lang="ts">
    import SettingsPageContent from "$components/Layouts/SettingsPageContent.svelte"

    import type { PageData } from "./$types"

    interface Props {
        data: PageData
    }

    let { data }: Props = $props()
</script>

<SettingsPageContent title="Statistics">
    <main>
        <section>
            <span>Media Count</span>
            <b>{data.countOfMedia}</b>
        </section>
    </main>
</SettingsPageContent>

<style lang="scss">
    main {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: var(--space-lg);

        section {
            display: flex;
            flex-direction: column;
            gap: var(--space-xs);

            padding: var(--space-lg);
            border: 1px solid var(--border-color-base);
            border-radius: var(--radius-lg);

            background: var(--color-dark-level-1);
            box-shadow: var(--shadow-xs);

            span {
                font-size: var(--text-xs);
                font-weight: var(--weight-semibold);
                color: var(--color-text-muted);
                text-transform: uppercase;
                letter-spacing: 0.05em;
            }

            b {
                font-size: 2.25rem;
                font-weight: var(--weight-semibold);
                font-variant-numeric: tabular-nums;
                line-height: var(--leading-tight);
            }
        }
    }
</style>
