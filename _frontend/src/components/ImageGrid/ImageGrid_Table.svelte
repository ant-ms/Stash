<script lang="ts">
    import Table from "$components/elements/Table.svelte"
    import GridThumbnail from "$components/ImageGrid/GridThumbnail.svelte"
    import type { MediaType } from "$lib/controllers/MediaController.svelte"

    interface Props {
        media: Array<MediaType & { disabled?: Boolean; expanded?: Boolean }>
    }

    let { media }: Props = $props()

    const formatBytes = (bytes: number | null | undefined, decimals = 2) => {
        if (!bytes) return "0 Bytes"
        if (typeof bytes === "bigint") bytes = Number(bytes)

        const k = 1024
        const dm = decimals < 0 ? 0 : decimals
        const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"]

        const i = Math.floor(Math.log(bytes) / Math.log(k))

        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i]
    }
</script>

<Table headers={["", "Name", "Size", "Bitrate"]} data={media}>
    {#snippet children({ entry })}
        <td class="thumb-cell">
            <div class="thumb-box">
                <GridThumbnail
                    medium={entry}
                    disableIntersectionDetection
                    rigidAspectRatio
                />
            </div>
        </td>
        <td class="name">
            {entry.name}
        </td>
        <td class="metric">
            {formatBytes(entry.sizeBytes)}
        </td>
        <td class="metric">
            {formatBytes(entry.sizeBytes / entry.duration)} / s
        </td>
    {/snippet}
</Table>

<style lang="scss">
    td {
        padding: var(--space-sm) var(--space-md);
        border-bottom: 1px solid var(--divider-color);
        vertical-align: middle;

        &.thumb-cell {
            width: 112px;
        }

        .thumb-box {
            overflow: hidden;
            width: 100px;
            border-radius: var(--radius-sm);
        }

        &.name {
            font-weight: var(--weight-medium);
        }

        &.metric {
            font-family: var(--font-mono);
            font-size: var(--text-sm);
            font-variant-numeric: tabular-nums;
            color: var(--color-text-muted);
            white-space: nowrap;
        }
    }
</style>
