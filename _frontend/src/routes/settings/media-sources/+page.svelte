<script lang="ts">
    import { mount, unmount } from "svelte"

    import Button from "$components/elements/Button.svelte"
    import Table from "$components/elements/Table.svelte"
    import SettingsPageContent from "$components/Layouts/SettingsPageContent.svelte"

    import type { PageData } from "./$types"
    import MediaSourceEditorPopup, {
        type MediaSourceRecord
    } from "./MediaSourceEditorPopup.svelte"

    interface Props {
        data: PageData
    }
    let { data }: Props = $props()

    const openEditor = (source: MediaSourceRecord | null = null) => {
        const element = mount(MediaSourceEditorPopup, {
            target: document.body,
            props: {
                source,
                close: () => unmount(element)
            }
        })
    }

    const parseNegativeTags = (mapping: string): string[] => {
        try {
            const parsed = JSON.parse(mapping)
            return Array.isArray(parsed?.negativeTags)
                ? parsed.negativeTags
                      .map((t: unknown) => String(t).trim().replace(/^-+/, ""))
                      .filter(Boolean)
                : []
        } catch {
            return []
        }
    }
</script>

<SettingsPageContent title="Media Sources">
    {#snippet headerActions()}
        <Button card icon="mdiPlus" onclick={() => openEditor(null)}>
            Add source
        </Button>
    {/snippet}

    <div class="table-scroll">
        <Table
            headers={[
                "Id",
                "Name",
                "Base URL",
                "Endpoint",
                "Negative Tags",
                "Mapping",
                ""
            ]}
            data={data.mediaSources}
        >
            {#snippet children({ entry })}
                {@const negativeTags = parseNegativeTags(entry.mapping)}
                <td>{entry.id}</td>
                <td>{entry.name}</td>
                <td>{entry.baseUrl}</td>
                <td class="endpoint">
                    <span class="truncate" title={entry.searchEndpoint}
                        >{entry.searchEndpoint}</span
                    >
                </td>
                <td>
                    {#if negativeTags.length > 0}
                        <span class="negative-tags" title={negativeTags.map(t => `-${t}`).join(" ")}>
                            {negativeTags.slice(0, 3).map(t => `-${t}`).join(", ")}{negativeTags.length > 3 ? ` +${negativeTags.length - 3}` : ""}
                        </span>
                    {:else}
                        <span class="muted">None</span>
                    {/if}
                </td>
                <td>
                    <span class="mono" title={entry.mapping}
                        >{entry.mapping.length > 30
                            ? entry.mapping.substring(0, 30) + "..."
                            : entry.mapping}</span
                    >
                </td>
                <td class="actions">
                    <Button
                        size="small"
                        icon="mdiPencil"
                        onclick={() => openEditor(entry)}
                    >
                        Edit
                    </Button>
                </td>
            {/snippet}
        </Table>
    </div>
</SettingsPageContent>

<style lang="scss">
    .table-scroll {
        overflow-x: auto;
    }

    .mono,
    .negative-tags {
        font-family: var(--font-mono);
        font-size: var(--text-xs);
    }

    .muted {
        color: var(--color-text-muted);
        opacity: 0.6;
    }

    .endpoint {
        max-width: 180px;
    }

    .truncate {
        overflow: hidden;
        display: block;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .actions {
        width: 1%;
        white-space: nowrap;
    }
</style>
