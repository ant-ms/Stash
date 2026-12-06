<script lang="ts">
    import { invalidateAll } from "$app/navigation"
    import { page } from "$app/state"
    import Button from "$components/elements/Button.svelte"
    import Icon from "$components/elements/Icon.svelte"
    import Table from "$components/elements/Table.svelte"
    import SettingsPageContent from "$components/Layouts/SettingsPageContent.svelte"

    import type { LayoutData } from "./$types"
    import {
        buildQuickMergePayload,
        type DuplicateCandidate,
        formatBytes,
        formatResolution,
        pickBestFileIndex
    } from "./helpers"

    interface Props {
        data: LayoutData
        children?: import("svelte").Snippet
    }

    let { data, children }: Props = $props()

    let busyHash = $state<string | null>(null)

    const totalDuplicates = $derived(
        data.totalDuplicates ?? data.duplicates.length
    )

    const handleQuickMerge = async (
        contentHash: string,
        media: DuplicateCandidate[]
    ) => {
        if (busyHash || media.length < 2) return
        busyHash = contentHash
        try {
            const payload = buildQuickMergePayload(media)
            const res = await fetch(
                `/settings/duplicates/${encodeURIComponent(contentHash)}/merge`,
                {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                }
            )
            if (!res.ok) {
                throw new Error(await res.text())
            }
            await invalidateAll()
        } catch (e) {
            console.error(e)
            window.alert("An error occurred while merging!")
        } finally {
            busyHash = null
        }
    }

    const handleIgnore = async (contentHash: string) => {
        if (busyHash) return
        busyHash = contentHash
        try {
            const res = await fetch(
                `/settings/duplicates/${encodeURIComponent(contentHash)}/ignore`,
                {
                    method: "PUT"
                }
            )
            if (!res.ok) {
                throw new Error(await res.text())
            }
            await invalidateAll()
        } catch (e) {
            console.error(e)
            window.alert("An error occurred!")
        } finally {
            busyHash = null
        }
    }
</script>

<SettingsPageContent title="Duplicates">
    {#snippet headerActions()}
        <span class="countBadge">
            {#if totalDuplicates === 0}
                No duplicates
            {:else if totalDuplicates > data.duplicates.length}
                Showing {data.duplicates.length} of {totalDuplicates} groups
            {:else}
                {totalDuplicates}
                {totalDuplicates === 1 ? "group" : "groups"}
            {/if}
        </span>
        {#if data.duplicates.length > 0}
            <Button
                icon="mdiPlay"
                highlighted
                noMargin
                href={`/settings/duplicates/${data.duplicates[0].content_hash}`}
            >
                Start Reviewing
            </Button>
        {/if}
    {/snippet}

    {#if data.duplicates.length === 0}
        <div class="emptyState">
            <Icon name="mdiCheckAll" size="2.25rem" />
            <p>All caught up — no duplicate groups found.</p>
        </div>
    {:else}
        <Table data={data.duplicates}>
            {#snippet children({ entry })}
                {@const media = (entry.media ?? []) as DuplicateCandidate[]}
                {@const bestIdx =
                    media.length > 0 ? pickBestFileIndex(media) : -1}
                <td>
                    <div class="thumbs">
                        {#if media.length > 0}
                            {#each media as item, idx}
                                <div
                                    class="thumbItem"
                                    class:best={idx === bestIdx}
                                >
                                    <div class="thumbWrap">
                                        <img
                                            src={`${page.data.serverURL}/api/media/${item.id}/thumbnail?session=${page.data.session}`}
                                            alt={item.name || item.id}
                                        />
                                        {#if idx === bestIdx}
                                            <span
                                                class="bestTag"
                                                title="Auto-selected primary file"
                                            >
                                                Keep
                                            </span>
                                        {/if}
                                    </div>
                                    <div class="thumbMeta">
                                        <span
                                            >{formatResolution(
                                                item.width,
                                                item.height
                                            )}</span
                                        >
                                        <span>·</span>
                                        <span>{formatBytes(item.sizeBytes)}</span>
                                    </div>
                                </div>
                            {/each}
                        {:else}
                            {#each entry.media_ids as id}
                                <div class="thumbItem">
                                    <div class="thumbWrap">
                                        <img
                                            src={`${page.data.serverURL}/api/media/${id}/thumbnail?session=${page.data.session}`}
                                            alt={id}
                                        />
                                    </div>
                                </div>
                            {/each}
                        {/if}
                    </div>

                    <div class="actions">
                        {#if media.length >= 2}
                            <Button
                                icon="mdiFlash"
                                card
                                noMargin
                                disabled={busyHash === entry.content_hash}
                                title="Merge immediately keeping the best quality file and combining tags"
                                onclick={() =>
                                    handleQuickMerge(entry.content_hash, media)}
                            >
                                Quick Merge
                            </Button>
                        {/if}
                        <Button
                            icon="mdiSourceMerge"
                            card
                            noMargin
                            href={`/settings/duplicates/${entry.content_hash}`}
                        >
                            Merge
                        </Button>
                        <Button
                            card
                            noMargin
                            icon="mdiDebugStepOver"
                            disabled={busyHash === entry.content_hash}
                            onclick={() => handleIgnore(entry.content_hash)}
                        >
                            Ignore
                        </Button>
                    </div>
                </td>
            {/snippet}
        </Table>
    {/if}

    {@render children?.()}
</SettingsPageContent>

<style lang="scss">
    .countBadge {
        display: inline-flex;
        align-items: center;

        padding: var(--space-xs) var(--space-md);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-pill);

        font-size: var(--text-xs);
        font-weight: var(--weight-medium);
        font-variant-numeric: tabular-nums;
        color: var(--color-text-muted);

        background: var(--color-dark-level-1);
    }

    .emptyState {
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);
        align-items: center;
        justify-content: center;

        padding: var(--space-2xl);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-md);

        color: var(--color-text-muted);

        background: var(--color-dark-level-1);

        p {
            margin: 0;
            font-size: var(--text-sm);
        }
    }

    td {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-md);
        align-items: center;
        justify-content: space-between;

        padding: var(--space-sm) 0;
        border-bottom: 1px solid var(--divider-color);

        .thumbs {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-sm);
            align-items: flex-start;
        }
    }

    .thumbItem {
        display: flex;
        flex-direction: column;
        gap: var(--space-2xs);
        align-items: center;

        .thumbWrap {
            position: relative;
        }

        img {
            display: block;

            height: 96px;
            border: 1px solid var(--border-color-base);
            border-radius: var(--radius-sm);

            object-fit: cover;
            background: var(--color-lowest);
        }

        &.best img {
            border-color: var(--accent);
        }

        .bestTag {
            position: absolute;
            top: var(--space-xs);
            left: var(--space-xs);

            padding: 1px var(--space-xs);
            border-radius: var(--radius-xs);

            font-size: 0.65rem;
            font-weight: var(--weight-semibold);
            color: var(--accent-contrast);

            background: var(--accent);
        }

        .thumbMeta {
            display: flex;
            gap: var(--space-2xs);
            align-items: center;

            font-family: var(--font-mono);
            font-size: 0.6875rem;
            font-variant-numeric: tabular-nums;
            color: var(--color-text-muted);
        }
    }

    .actions {
        display: flex;
        flex-shrink: 0;
        flex-wrap: wrap;
        gap: var(--space-xs);
        align-items: center;
    }
</style>
