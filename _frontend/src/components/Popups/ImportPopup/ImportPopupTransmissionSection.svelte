<script lang="ts">
    import { onMount } from "svelte"

    import Icon from "$components/elements/Icon.svelte"
    import FuzzyTemplate from "$components/FuzzyTemplate.svelte"
    import query from "$lib/client/call"

    import {
        TransmissionImportSource,
        type ImportSource
    } from "./ImportSources.svelte"

    const { queue = $bindable() }: { queue: ImportSource[] } = $props()

    let loading = $state(true)
    let data: {
        files: { bytesCompleted: number; length: number; name: string }[]
        id: number
        name: string
        status: number
        downloadDir: string
    }[] = $state([])

    const availableTorrents = $derived(
        data.filter(d => !queue.some(q => q.filename === d.files[0]?.name))
    )

    onMount(async () => {
        try {
            data = await query("getAllCompletedTorrents", {})
        } finally {
            loading = false
        }
    })
</script>

{#if loading}
    <p>Loading...</p>
{:else if !availableTorrents.length}
    <p>No completed torrents available.</p>
{:else}
    <FuzzyTemplate
        data={availableTorrents}
        searchAttributes={["name"]}
        onselected={async torrent => {
            const newSource = new TransmissionImportSource(
                torrent.id,
                torrent.files.map(f => ({ name: f.name, length: f.length })),
                torrent.downloadDir,
                torrent.name
            )

            await newSource.select()
            if (newSource.selected.length === 0) {
                return
            }

            queue.push(newSource)
        }}
    >
        {#snippet children(result)}
            {#if result.files.length == 1}
                <div class="transmission-row">
                    <Icon name="mdiFileVideo" />
                    <span>{result.files[0].name}</span>
                </div>
            {:else}
                <div class="transmission-row">
                    <Icon name="mdiFolderPlay" />
                    <span>{result.name}</span>
                    <span>{result.files.length}</span>
                </div>
            {/if}
        {/snippet}
    </FuzzyTemplate>
{/if}

<style lang="scss">
    .transmission-row {
        display: flex;
        gap: var(--space-sm);
        align-items: center;
        width: 100%;

        span:nth-child(2) {
            overflow: hidden;
            flex: 1;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        span:nth-child(3) {
            flex-shrink: 0;

            padding: var(--space-2xs) var(--space-xs);
            border-radius: var(--radius-pill);

            font-family: var(--font-mono);
            font-size: var(--text-xs);
            color: var(--color-text-muted);

            background: var(--color-dark-level-1);
        }
    }
</style>
