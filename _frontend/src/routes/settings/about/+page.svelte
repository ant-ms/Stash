<script lang="ts">
    import Table from "$components/elements/Table.svelte"
    import SettingsPageContent from "$components/Layouts/SettingsPageContent.svelte"
    import rawSbom from "$lib/sbom.json"

    // Parse and deduplicate the raw Syft JSON
    let sbom: {
        name: any
        version: any
        license: string
    }[] = []

    if (rawSbom && rawSbom.artifacts) {
        const packages = rawSbom.artifacts.map(artifact => {
            let license = "Unknown"
            if (artifact.licenses && artifact.licenses.length > 0) {
                license = artifact.licenses
                    .map((l: any) => l.value || l.spdxExpression || "Unknown")
                    .join(", ")
            }
            return {
                name: artifact.name,
                version: artifact.version,
                license: license
            }
        })

        // Deduplicate
        const uniquePackages = Array.from(
            new Map(
                packages.map(item => [`${item.name}@${item.version}`, item])
            ).values()
        )
        // Sort alphabetically
        uniquePackages.sort((a, b) => a.name.localeCompare(b.name))
        sbom = uniquePackages
    }
</script>

<SettingsPageContent>
    <div class="wrapper">
        <main>
            <div class="details">
                <img src="/icons/web/icon-512-maskable.png" alt="" />
                <b>Stash</b>
                <span>By <a href="https://ant.lgbt/">ConfusedAnt</a></span>
            </div>

            <p class="description">
                A featureful tag based library to <br /> organise your media collections
            </p>

            {#if sbom && sbom.length > 0}
                <div class="sbom-section">
                    <h3>Open Source Licenses ({sbom.length})</h3>
                    <p class="sbom-desc">
                        Stash is built with the help of the following open
                        source projects:
                    </p>
                    <!--
                    TODO: Adjust table component to support: but keep header visible
                    max-height: 50vh;
                    overflow: auto; -->
                    <div class="sbom-table">
                        <Table
                            headers={["Package", "Version", "License"]}
                            data={sbom}
                        >
                            {#snippet children({ entry })}
                                <td>{entry.name}</td>
                                <td>{entry.version}</td>
                                <td>{entry.license}</td>
                            {/snippet}
                        </Table>
                    </div>
                </div>
            {/if}
        </main>
    </div>
</SettingsPageContent>

<style lang="scss">
    .wrapper {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: var(--space-lg) 0;

        main {
            display: flex;
            flex-direction: column;
            align-items: center;

            width: 100%;
            max-width: 900px;

            .details {
                display: grid;
                grid-template-columns: auto 1fr;
                gap: var(--space-2xs) var(--space-md);
                align-items: center;

                margin-bottom: var(--space-md);

                img {
                    grid-row: span 2;

                    width: 4em;
                    height: 4em;
                    border: 1px solid var(--border-color-base);
                    border-radius: var(--radius-lg);

                    box-shadow: var(--shadow-sm);
                }

                b {
                    align-self: end;
                    font-size: var(--text-xl);
                    font-weight: var(--weight-semibold);
                    line-height: var(--leading-tight);
                }

                span {
                    align-self: start;
                    font-size: var(--text-sm);
                    color: var(--color-text-muted);

                    a {
                        color: var(--accent-foreground);
                        text-decoration: none;

                        &:hover {
                            text-decoration: underline;
                        }
                    }
                }
            }

            .description {
                margin: 0 0 var(--space-2xl);
                font-size: var(--text-sm);
                color: var(--color-text-muted);
                text-align: center;
            }

            .sbom-section {
                width: 100%;

                h3 {
                    margin: 0 0 var(--space-xs);
                    font-size: var(--text-lg);
                    font-weight: var(--weight-semibold);
                }

                .sbom-desc {
                    margin: 0 0 var(--space-md);
                    font-size: var(--text-sm);
                    color: var(--color-text-muted);
                }

                .sbom-table {
                    overflow: auto;
                    max-height: 55vh;
                    border-radius: var(--radius-md);
                }
            }
        }
    }
</style>
