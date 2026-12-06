<script lang="ts">
    import { invalidateAll } from "$app/navigation"
    import { page } from "$app/state"
    import Button from "$components/elements/Button.svelte"
    import Table from "$components/elements/Table.svelte"
    import SettingsPageContent from "$components/Layouts/SettingsPageContent.svelte"

    import type { LayoutData } from "./$types"

    interface Props {
        data: LayoutData
        children?: import("svelte").Snippet
    }

    let { data, children }: Props = $props()
</script>

<SettingsPageContent title="Duplicates">
    <Table data={data.duplicates}>
        {#snippet children({ entry })}
            <td>
                <div class="thumbs">
                    {#each entry.media_ids as id}
                        <img
                            src={`${page.data.serverURL}/api/media/${id}/thumbnail?session=${page.data.session}`}
                            alt={id}
                        />
                    {/each}
                </div>

                <div class="actions">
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
                        onclick={() => {
                            fetch(
                                `${page.url.href}/${entry.content_hash}/ignore`,
                                {
                                    method: "PUT"
                                }
                            )
                                .then(() => invalidateAll())
                                .catch(e => {
                                    console.error(e)
                                    window.alert("An error occurred!")
                                })
                        }}>Ignore</Button
                    >
                </div>
            </td>
        {/snippet}
    </Table>

    {@render children?.()}
</SettingsPageContent>

<style lang="scss">
    td {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-md);
        align-items: center;
        justify-content: space-between;

        .thumbs {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-sm);
            align-items: center;

            img {
                height: 96px;
                border: 1px solid var(--border-color-base);
                border-radius: var(--radius-sm);

                object-fit: cover;
                background: var(--color-lowest);
            }
        }
    }

    .actions {
        display: flex;
        flex-shrink: 0;
        gap: var(--space-xs);
        align-items: center;
    }
</style>
