<script lang="ts">
    import { mount, unmount } from "svelte"

    import { invalidateAll } from "$app/navigation"
    import { page } from "$app/state"
    import Button from "$components/elements/Button.svelte"
    import Icon from "$components/elements/Icon.svelte"
    import Table from "$components/elements/Table.svelte"
    import SettingsPageContent from "$components/Layouts/SettingsPageContent.svelte"
    import TagChip from "$components/Tags/TagChip.svelte"
    import query from "$lib/client/call.js"
    import { prompts } from "$lib/controllers/PromptController.js"

    import type { PageData } from "./$types.js"
    import EditSmartTagPopup from "./EditSmartTagPopup.svelte"

    let { data } = $props()
</script>

<SettingsPageContent title="Tags">
    <div class="table-scroll">
        <Table
            headers={[
                "Id",
                "Icons",
                "Tag",
                "Description",
                "Tags",
                "Smart Tag",
                "Media count",
                "Clusters"
            ]}
            data={data.tags}
        >
        {#snippet children({ entry })}
            <td id={entry.id}>
                {entry.id}
            </td>
            <td align="center">
                {#if entry.icon}
                    <Icon nameAlt={entry.icon} />
                {:else if entry.indirectIcon}
                    <Icon nameAlt={entry.indirectIcon} opacity={0.35} />
                {/if}
                <!-- TODO: Make reusable -->
                <div class="floating">
                    <Button
                        icon="mdiPencil"
                        onclick={async () => {
                            const newIcon = await prompts.icon(
                                "Select a new icon",
                                entry.icon || ""
                            )
                            if (newIcon) {
                                const previousIcon = entry.icon
                                query("tag_update_icon", {
                                    tagId: entry.id,
                                    newIcon
                                })
                                    .catch(e => {
                                        console.error(e)
                                        entry.icon = previousIcon
                                    })
                                    .then(() => invalidateAll())
                            }
                        }}
                    />
                </div>
            </td>
            <td style="text-transform: capitalize">
                {entry.tagBeforePrefix
                    .substring(0, entry.tagBeforePrefix.lastIndexOf("/"))
                    .replace("/", " / ")}
                /
                <span style:color="var(--accent-foreground)">{entry.tag}</span>
                <div class="floating">
                    <Button
                        icon="mdiPencil"
                        onclick={async () => {
                            const newName = await prompts.text(
                                "Select a new name",
                                entry.tag || ""
                            )
                            if (newName) {
                                const previousName = entry.tag
                                query("TagUpdateName", {
                                    tagId: entry.id,
                                    newName
                                })
                                    .catch(e => {
                                        console.error(e)
                                        entry.tag = previousName
                                    })
                                    .then(() => invalidateAll())
                            }
                        }}
                    />
                </div>
            </td>
            <td>
                {entry.description}
                <div class="floating">
                    <Button
                        icon="mdiPencil"
                        onclick={async () => {
                            const newDescription = await prompts.text(
                                "Enter a new description for the medium",
                                entry.description || ""
                            )
                            if (newDescription) {
                                const previousDescription =
                                    entry.description || null
                                entry.description = newDescription
                                query("TagUpdateDescription", {
                                    tagId: entry.id,
                                    description: newDescription
                                })
                                    .catch(e => {
                                        console.error(e)
                                        entry.icon = previousDescription
                                    })
                                    .then(() => invalidateAll())
                            }
                        }}
                    />
                </div>
            </td>
            <td>
                <span>
                    {data.tagToTagMappings
                        .filter(t => t.id == entry.id)
                        .flatMap(t => t.tagged.map(tg => tg.tag))
                        .join(", ")}
                </span>
                <div class="floating">
                    <Button
                        icon="mdiPlus"
                        onclick={async () => {
                            const tagToReference = await prompts.tag(
                                "Select tag to reference"
                            )
                            if (tagToReference) {
                                await query("createTagToTagReference", {
                                    tagId: entry.id,
                                    tagToReferenceId: tagToReference.id
                                })
                                invalidateAll()
                            }
                        }}
                    />
                </div>
            </td>
            <td>
                {#if entry.smartTag}
                    <span style="color: var(--accent-foreground)"
                        >{entry.smartTag.mediaSource.name}: {entry.smartTag
                            .query}</span
                    >
                {:else}
                    <span style="opacity: 0.5;">None</span>
                {/if}
                <div class="floating">
                    <Button
                        icon="mdiPencil"
                        onclick={() => {
                            const element = mount(EditSmartTagPopup, {
                                target: document.body,
                                props: {
                                    tagId: entry.id,
                                    initialSmartTag: entry.smartTag,
                                    mediaSources: data.mediaSources,
                                    close: () => unmount(element)
                                }
                            })
                        }}
                    />
                </div>
            </td>
            <td>
                {entry.count}
            </td>
            <td>
                {data.tagClusterMappings[entry.id] &&
                    data.tagClusterMappings[entry.id]
                        .map(
                            cluster =>
                                (page.data as PageData).clusters.find(
                                    c => c.id == cluster
                                )?.name
                        )
                        .join(", ")}
                <div class="floating">
                    <Button
                        noMargin
                        icon="mdiPencil"
                        onclick={async () => {
                            const selectedClusterIds =
                                await prompts.selectMultiple(
                                    "Permitted Clusters",
                                    data.clusters.map(c => ({
                                        value: c.id.toString(),
                                        name: c.name
                                    })),
                                    [
                                        ...new Set(
                                            data.tagClusterMappings[entry.id]
                                                .map(cluster =>
                                                    (
                                                        page.data as PageData
                                                    ).clusters
                                                        .find(
                                                            c => c.id == cluster
                                                        )
                                                        ?.id.toString()
                                                )
                                                .filter(
                                                    cluster =>
                                                        cluster !== undefined
                                                )
                                        )
                                    ]
                                )
                            if (selectedClusterIds) {
                                await query("changeClustersOfTag", {
                                    tagId: entry.id,
                                    clusterIds: selectedClusterIds.map(id =>
                                        parseInt(id)
                                    )
                                })
                                invalidateAll()
                            }
                        }}
                    />
                </div>
            </td>
        {/snippet}
        </Table>
    </div>
</SettingsPageContent>

<style lang="scss">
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
