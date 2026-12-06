<script lang="ts">
    import SettingsPageContent from "$components/Layouts/SettingsPageContent.svelte"

    import type { PageData } from "./$types"

    interface Props {
        data: PageData
    }

    let { data }: Props = $props()

    const formatBytes = (bytes: number): string => {
        if (!bytes || bytes <= 0) return "0 B"
        const units = ["B", "KB", "MB", "GB", "TB"]
        let value = bytes
        let unitIdx = 0
        while (value >= 1024 && unitIdx < units.length - 1) {
            value /= 1024
            unitIdx++
        }
        return `${value.toFixed(unitIdx === 0 ? 0 : 1)} ${units[unitIdx]}`
    }

    const formatDuration = (totalSeconds: number): string => {
        if (!totalSeconds || totalSeconds <= 0) return "0m"
        const days = Math.floor(totalSeconds / 86400)
        const hours = Math.floor((totalSeconds % 86400) / 3600)
        const minutes = Math.floor((totalSeconds % 3600) / 60)
        const parts: string[] = []
        if (days > 0) parts.push(`${days}d`)
        if (hours > 0) parts.push(`${hours}h`)
        if (minutes > 0 || parts.length === 0) parts.push(`${minutes}m`)
        return parts.join(" ")
    }

    const pct = (part: number, total: number): string => {
        if (!total) return "0%"
        return `${Math.round((part / total) * 100)}%`
    }

    let taggedCount = $derived(
        Math.max(0, data.countOfMedia - data.untaggedMedia)
    )
    let maxTagCount = $derived(
        data.topTags.length > 0 ? data.topTags[0].count : 1
    )
    let maxClusterCount = $derived(
        data.clusters.length > 0
            ? Math.max(...data.clusters.map(c => c.mediaCount), 1)
            : 1
    )
</script>

<SettingsPageContent title="Statistics">
    <div class="stats-page">
        <div class="kpi-grid">
            <section class="kpi-card">
                <span class="label">Total Media</span>
                <b>{data.countOfMedia.toLocaleString()}</b>
                <span class="sub">
                    {data.imagesCount.toLocaleString()} images · {data.videosCount.toLocaleString()}
                    videos{#if data.otherMedia > 0}
                        · {data.otherMedia.toLocaleString()} other
                    {/if}
                </span>
            </section>

            <section class="kpi-card">
                <span class="label">Total Storage</span>
                <b>{formatBytes(data.totalSizeBytes)}</b>
                <span class="sub">
                    Avg {formatBytes(data.avgSizeBytes)} / item
                </span>
            </section>

            <section class="kpi-card">
                <span class="label">Video Duration</span>
                <b>{formatDuration(data.totalDurationSeconds)}</b>
                <span class="sub">
                    Avg {formatDuration(data.avgDurationSeconds)} / video
                </span>
            </section>

            <section class="kpi-card">
                <span class="label">Tagged Coverage</span>
                <b>{pct(taggedCount, data.countOfMedia)}</b>
                <span class="sub">
                    {taggedCount.toLocaleString()} tagged · {data.untaggedMedia.toLocaleString()}
                    untagged
                </span>
            </section>

            <section class="kpi-card">
                <span class="label">Favourites</span>
                <b>{data.favouritesCount.toLocaleString()}</b>
                <span class="sub">
                    {pct(data.favouritesCount, data.countOfMedia)} of library
                </span>
            </section>

            <section class="kpi-card">
                <span class="label">Tags</span>
                <b>{data.totalTags.toLocaleString()}</b>
                <span class="sub">
                    {data.smartTagsCount.toLocaleString()} smart · {data.mediaSourcesCount.toLocaleString()}
                    sources
                </span>
            </section>

            <section class="kpi-card">
                <span class="label">Stories</span>
                <b>{data.storiesCount.toLocaleString()}</b>
                <span class="sub">
                    {data.deletedMedia.toLocaleString()} items in trash
                </span>
            </section>

            <section class="kpi-card">
                <span class="label">Background Jobs</span>
                <b>{data.pendingJobs.toLocaleString()}</b>
                <span class="sub" class:danger={data.failedJobs > 0}>
                    {data.pendingJobs === 1 ? "active" : "active"} · {data.failedJobs.toLocaleString()}
                    failed
                </span>
            </section>
        </div>

        <div class="details-grid">
            <div class="panel">
                <h2>Clusters</h2>
                {#if data.clusters.length === 0}
                    <p class="empty">No clusters found.</p>
                {:else}
                    <div class="bar-list">
                        {#each data.clusters as cluster}
                            <div class="bar-row">
                                <div class="bar-meta">
                                    <span class="name">{cluster.name}</span>
                                    <span class="value">
                                        {cluster.mediaCount.toLocaleString()} items · {formatBytes(
                                            cluster.sizeBytes
                                        )}
                                    </span>
                                </div>
                                <div class="bar-track">
                                    <div
                                        class="bar-fill"
                                        style:width={`${(cluster.mediaCount / maxClusterCount) * 100}%`}
                                    ></div>
                                </div>
                            </div>
                        {/each}
                    </div>
                {/if}
            </div>

            <div class="panel">
                <h2>Top Tags</h2>
                {#if data.topTags.length === 0}
                    <p class="empty">No tagged media yet.</p>
                {:else}
                    <div class="bar-list">
                        {#each data.topTags as tag}
                            <div class="bar-row">
                                <div class="bar-meta">
                                    <span class="name">{tag.name}</span>
                                    <span class="value">
                                        {tag.count.toLocaleString()} ({pct(
                                            tag.count,
                                            data.countOfMedia
                                        )})
                                    </span>
                                </div>
                                <div class="bar-track">
                                    <div
                                        class="bar-fill"
                                        style:width={`${(tag.count / maxTagCount) * 100}%`}
                                    ></div>
                                </div>
                            </div>
                        {/each}
                    </div>
                {/if}
            </div>
        </div>
    </div>
</SettingsPageContent>

<style lang="scss">
    .stats-page {
        display: flex;
        flex-direction: column;
        gap: var(--space-xl);
    }

    .kpi-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
        gap: var(--space-md);

        .kpi-card {
            display: flex;
            flex-direction: column;
            gap: var(--space-2xs);

            padding: var(--space-md) var(--space-lg);
            border: 1px solid var(--border-color-base);
            border-radius: var(--radius-md);

            background: var(--color-dark-level-1);

            .label {
                font-size: var(--text-xs);
                font-weight: var(--weight-semibold);
                color: var(--color-text-muted);
                text-transform: uppercase;
                letter-spacing: 0.05em;
            }

            b {
                font-size: 1.85rem;
                font-weight: var(--weight-semibold);
                font-variant-numeric: tabular-nums;
                line-height: var(--leading-tight);
            }

            .sub {
                font-size: var(--text-xs);
                color: var(--color-text-muted);

                &.danger {
                    color: var(--color-danger);
                }
            }
        }
    }

    .details-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: var(--space-lg);
    }

    .panel {
        display: flex;
        flex-direction: column;
        gap: var(--space-md);

        padding: var(--space-lg);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-md);

        background: var(--color-dark-level-1);

        h2 {
            margin: 0;
            font-size: var(--text-sm);
            font-weight: var(--weight-semibold);
            color: var(--color-text-muted);
            text-transform: uppercase;
            letter-spacing: 0.05em;
        }

        .empty {
            margin: 0;
            font-size: var(--text-sm);
            color: var(--color-text-muted);
        }
    }

    .bar-list {
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);
    }

    .bar-row {
        display: flex;
        flex-direction: column;
        gap: 4px;

        .bar-meta {
            display: flex;
            gap: var(--space-sm);
            align-items: baseline;
            justify-content: space-between;
            font-size: var(--text-sm);

            .name {
                overflow: hidden;
                text-overflow: ellipsis;
                text-transform: capitalize;
                white-space: nowrap;
            }

            .value {
                flex-shrink: 0;
                font-size: var(--text-xs);
                font-variant-numeric: tabular-nums;
                color: var(--color-text-muted);
            }
        }

        .bar-track {
            overflow: hidden;
            height: 6px;
            border-radius: var(--radius-xs);
            background: var(--color-dark-level-2);

            .bar-fill {
                height: 100%;
                border-radius: var(--radius-xs);
                background: var(--accent);
            }
        }
    }
</style>
