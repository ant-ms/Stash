<script lang="ts">
    import prettyBytes from "pretty-bytes"
    import { resource } from "runed"

    import { page } from "$app/state"
    import Button from "$components/elements/Button.svelte"
    import Table from "$components/elements/Table.svelte"
    import Toggle from "$components/elements/Toggle.svelte"
    import SettingsPageContent from "$components/Layouts/SettingsPageContent.svelte"
    import query from "$lib/client/call"

    let enabled = $state(true)

    let { data } = $props()

    let transmission_endpoint = $derived(data.TRANSMISSION_ENDPOINT)
    let transmission_stash_data_location = $derived(
        data.TRANSMISSION_STASH_DATA_LOCATION
    )
    let transmission_stash_torrent_location = $derived(
        data.TRANSMISSION_STASH_TORRENT_LOCATION
    )

    const seedingTorrents = resource(
        () => ({
            enabled,
            transmission_endpoint,
            transmission_stash_data_location
        }),
        async ({ enabled }) => {
            if (!enabled) return []
            return await query("getAllSeedingTorrents", {})
        },
        {
            debounce: 300
        }
    )
</script>

<SettingsPageContent title="Transmission">
    {#snippet headerActions()}
        <Toggle bind:state={enabled} />
    {/snippet}

    <main class:disabled={!enabled}>
        <section class="config-card">
            <div class="field-row">
                <span>Transmission Endpoint</span>
                <input
                    type="url"
                    bind:value={transmission_endpoint}
                    oninput={e => {
                        query("updateSettingsKeyValuePair", {
                            key: "TRANSMISSION_ENDPOINT",
                            value: transmission_endpoint
                        })
                    }}
                />
            </div>
            <div class="field-row">
                <span>Path from Transmission to Stash</span>
                <input
                    type="text"
                    bind:value={transmission_stash_data_location}
                    oninput={e => {
                        query("updateSettingsKeyValuePair", {
                            key: "TRANSMISSION_STASH_DATA_LOCATION",
                            value: transmission_stash_data_location
                        })
                    }}
                />
            </div>
            <div class="field-row">
                <span>Path to Stash Torrent folder</span>
                <input
                    type="text"
                    bind:value={transmission_stash_torrent_location}
                    oninput={e => {
                        query("updateSettingsKeyValuePair", {
                            key: "TRANSMISSION_STASH_TORRENT_LOCATION",
                            value: transmission_stash_torrent_location
                        })
                    }}
                />
            </div>
        </section>

        {#if enabled}
            <div class="section-header">
                <h2>Seeding Torrents</h2>
                <div class="stats-row">
                    <span class="stat-pill">
                        Count: <b>{seedingTorrents.current?.length ?? 0}</b>
                    </span>
                    <span class="stat-pill">
                        Total Size:
                        <b>
                            {prettyBytes(
                                seedingTorrents.current?.reduce(
                                    (acc, curr) => acc + curr.totalSize,
                                    0
                                ) ?? 0
                            )}
                        </b>
                    </span>
                    <span class="stat-pill">
                        Upload Total:
                        <b>
                            {prettyBytes(
                                seedingTorrents.current?.reduce(
                                    (acc, curr) => acc + curr.uploadedEver,
                                    0
                                ) ?? 0
                            )}
                        </b>
                    </span>
                </div>
            </div>
            {#if seedingTorrents.loading}
                <span class="status-note">Loading torrents...</span>
            {/if}
            {#if seedingTorrents.error}
                <span class="error-banner">
                    Error loading torrents!
                    {seedingTorrents.error}
                </span>
            {:else if seedingTorrents.current}
                <div class="table-scroll">
                    <Table
                        data={seedingTorrents.current}
                        headers={[
                            "Name",
                            "Size",
                            {
                                title: "Uploaded",
                                sortableProperty: "uploadedEver"
                            },
                            "Ratio"
                        ]}
                    >
                        {#snippet children({ entry })}
                            <td>
                                <!-- TODO: Displaying the thumbnail/link to the media here would be cool -->
                                {entry.name}
                                <div class="floating">
                                    <Button
                                        noMargin
                                        icon="mdiOpenInNew"
                                        onclick={() => {
                                            window.open(
                                                `${page.data.serverURL}/file/${entry.name}`,
                                                "_blank"
                                            )
                                        }}
                                    />
                                </div>
                            </td>
                            <td>
                                {prettyBytes(entry.totalSize)}
                            </td>
                            <td>
                                {prettyBytes(entry.uploadedEver)}
                            </td>
                            <td
                                style={`
                                    background: linear-gradient(to right,
                                        var(--accent-${entry.uploadRatio > 1 ? "background" : "foreground"})
                                            ${Math.round(entry.uploadRatio * 100)}%,
                                        transparent
                                            ${Math.round(entry.uploadRatio * 100)}%)
                                `}
                            >
                                {(entry.uploadRatio as number).toFixed(2)}
                            </td>
                        {/snippet}
                    </Table>
                </div>
            {/if}
        {/if}
    </main>
</SettingsPageContent>

<style lang="scss">
    main {
        display: flex;
        flex-direction: column;
        gap: var(--space-lg);
        transition: opacity var(--transition-fast);

        &.disabled {
            pointer-events: none;
            opacity: 0.45;
        }
    }

    .config-card {
        overflow: hidden;
        display: flex;
        flex-direction: column;

        max-width: 680px;
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-lg);

        background: var(--color-dark-level-1);
        box-shadow: var(--shadow-xs);

        .field-row {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-sm) var(--space-md);
            align-items: center;
            justify-content: space-between;

            padding: var(--space-md) var(--space-lg);
            border-bottom: 1px solid var(--divider-color);

            &:last-child {
                border-bottom: none;
            }

            span {
                font-size: var(--text-sm);
                font-weight: var(--weight-medium);
            }

            input {
                box-sizing: border-box;
                width: min(320px, 100%);
                padding: var(--space-xs) var(--space-sm);
            }
        }
    }

    .section-header {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-sm) var(--space-md);
        align-items: center;
        justify-content: space-between;

        h2 {
            margin: 0;
            font-size: var(--text-lg);
            font-weight: var(--weight-semibold);
        }

        .stats-row {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-xs);

            .stat-pill {
                padding: var(--space-2xs) var(--space-sm);
                border: 1px solid var(--border-color-base);
                border-radius: var(--radius-pill);

                font-size: var(--text-xs);
                color: var(--color-text-muted);

                background: var(--color-dark-level-1);

                b {
                    font-weight: var(--weight-semibold);
                    font-variant-numeric: tabular-nums;
                    color: var(--color-text);
                }
            }
        }
    }

    .status-note {
        font-size: var(--text-sm);
        color: var(--color-text-muted);
    }

    .error-banner {
        padding: var(--space-sm) var(--space-md);
        border: 1px solid var(--color-danger);
        border-radius: var(--radius-md);

        font-size: var(--text-sm);
        color: var(--color-danger);

        background: var(--color-danger-bg);
    }

    .table-scroll {
        overflow-x: auto;
    }

    td {
        position: relative;

        .floating {
            position: absolute;
            top: 50%;
            right: var(--space-xs);
            transform: translateY(-50%);

            opacity: 0;

            transition: opacity var(--transition-fast);
        }

        &:hover .floating,
        &:focus-within .floating {
            opacity: 1;
        }

        @media (hover: none) {

            .floating {
                opacity: 1;
            }
        }
    }
</style>
