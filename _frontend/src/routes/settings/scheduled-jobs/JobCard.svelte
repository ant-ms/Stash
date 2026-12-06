<script lang="ts">
    import { onMount } from "svelte"

    import Button from "$components/elements/Button.svelte"
    import Icon from "$components/elements/Icon.svelte"
    import ProgressBar from "$components/elements/ProgressBar.svelte"
    import { type IconName } from "$lib/possibleIcons.svelte"

    type T = $$Generic<Record>

    let {
        title,
        icon,
        onCreate,
        itemsAwaitingProcessing,
        countProcessed,
        countScheduled,
        countApplicable
    }: {
        title: string
        icon: IconName
        onCreate: (itemsToProcess: T[]) => Promise<void>
        itemsAwaitingProcessing: Promise<T[]>
        countProcessed: Promise<number>
        countScheduled: Promise<number>
        countApplicable: Promise<number>
    } = $props()

    let _itemsAwaitingProcessing: Awaited<typeof itemsAwaitingProcessing> =
        $state([])

    onMount(async () => {
        _itemsAwaitingProcessing = await itemsAwaitingProcessing
    })
</script>

<main>
    <div class="header">
        <Icon name={icon} />
        <b>{title}</b>
    </div>

    {#await Promise.all([countProcessed, countScheduled, countApplicable])}
        <ProgressBar />
    {:then [awaitedCountProcessed, awaitedCountScheduled, awaitedCountApplicable]}
        <ProgressBar
            sections={[
                {
                    count: awaitedCountProcessed,
                    color: "var(--accent-foreground)"
                },
                {
                    count: awaitedCountScheduled,
                    color: "var(--accent-background)"
                }
            ]}
            total={awaitedCountApplicable}
        />
    {/await}

    <div class="footer">
        <span class="remaining">Remaining: {_itemsAwaitingProcessing.length}</span>
        <div class="footer-actions">
            <Button
                noMargin
                icon="mdiPlayOutline"
                onclick={async () =>
                    await onCreate(_itemsAwaitingProcessing.slice(0, 10))}
                disabled={!_itemsAwaitingProcessing.length}>Process 10</Button
            >
            <Button
                card
                noMargin
                icon="mdiPlay"
                onclick={async () => await onCreate(_itemsAwaitingProcessing)}
                disabled={!_itemsAwaitingProcessing.length}>Process All</Button
            >
        </div>
    </div>
</main>

<style lang="scss">
    main {
        display: flex;
        flex-direction: column;
        gap: var(--space-md);

        padding: var(--space-lg);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-lg);

        background: var(--color-dark-level-1);
        box-shadow: var(--shadow-xs);

        .header {
            display: flex;
            gap: var(--space-sm);
            align-items: center;

            padding-bottom: var(--space-sm);
            border-bottom: 1px solid var(--divider-color);

            font-size: var(--text-md);

            b {
                font-weight: var(--weight-semibold);
            }
        }

        .footer {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-sm);
            align-items: center;
            justify-content: space-between;

            margin-top: auto;
            padding-top: var(--space-xs);

            .remaining {
                font-size: var(--text-xs);
                font-variant-numeric: tabular-nums;
                color: var(--color-text-muted);
            }

            .footer-actions {
                display: flex;
                gap: var(--space-xs);
                align-items: center;
            }
        }
    }
</style>
