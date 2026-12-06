<script lang="ts">
    import Button from "$components/elements/Button.svelte"
    import Icon from "$components/elements/Icon.svelte"
    import SpecialFilterAttributeDropdown from "$components/Tags/SpecialFilterAttributeDropdown.svelte"
    import TagChip from "$components/Tags/TagChip.svelte"
    import TagInputField from "$components/Tags/TagInputField.svelte"
    import { addTagToMedia } from "$lib/client/actions/addTagToMedia.svelte"
    import { renameMediaName } from "$lib/client/actions/mediaActions.svelte"
    import { removeTagFromMedia } from "$lib/client/actions/removeTagFromMedia.svelte"
    import query from "$lib/client/call"
    import { mediaController } from "$lib/controllers/MediaController.svelte"
    import TagsControllerSvelte from "$lib/controllers/TagsController.svelte"
    import { controller } from "$lib/stores.svelte"
    import vars from "$lib/vars.svelte"
    import Popup from "$reusables/Popup.svelte"

    function toIsoString(date: Date) {
        const pad = (num: number) => (num < 10 ? "0" : "") + num

        return (
            date.getFullYear() +
            "-" +
            pad(date.getMonth() + 1) +
            "-" +
            pad(date.getDate()) +
            " " +
            pad(date.getHours()) +
            ":" +
            pad(date.getMinutes()) +
            ":" +
            pad(date.getSeconds())
        )
    }
</script>

<Popup title="Media Details" onclose={() => $controller.setPopup(null)}>
    {#if mediaController.visibleMedium}
        <main>
            <div class="title-row">
                <Icon name="mdiFormTextbox" />
                <span class="filename">{mediaController.visibleMedium.name}</span>
                {#if mediaController.visibleMedium.type.startsWith("video")}
                    <Button
                        icon="mdiCreation"
                        noMargin
                        onclick={async () => {
                            if (!mediaController.visibleMedium) return

                            const request = await fetch("/api/ai/prompt", {
                                method: "POST",
                                body: JSON.stringify({
                                    prompt: `
                    extract the plain title from this filename.
                    - Answer inline, without quotation marks.
                    - Do not output extra commentary or description.
                    - Do not output the production company, studio, category, resolutions, or other metadata.
                    - If the title is in caps, convert it to title case.
                    - If the filename mentions the names of people, add all of them to the end in brackets separated by a comma, so that the end result looks something like this: "<TITLE> (<PERSON 1>, <PERSON 2>)".
                    - Except if you only have names and no title, output the names in the same format but without the brackets.
                    "${mediaController.visibleMedium.name}"
                  `.replace(/^\s+|\s+$/gm, "")
                                })
                            })

                            if (!request.ok) {
                                console.error(await request.text())
                                window.alert(
                                    "Failed to get title from filename"
                                )
                                return
                            }

                            renameMediaName(
                                mediaController.visibleMedium,
                                await request.text()
                            )
                        }}
                    />
                {/if}
                <Button
                    icon="mdiPencil"
                    noMargin
                    onclick={() => {
                        if (!mediaController.visibleMedium) return
                        renameMediaName(mediaController.visibleMedium)
                    }}
                />
            </div>

            <section>
                <div class="section-header">
                    <b>Metadata</b>
                    <div class="section-actions">
                        <Button
                            icon="mdiCameraFlip"
                            noMargin
                            onclick={() => {
                                query("createJob", {
                                    name: "attemptManualTagging",
                                    data: JSON.stringify({
                                        id: mediaController.visibleMedium?.id
                                    })
                                })
                            }}
                        />
                        <Button
                            icon="mdiImageRefresh"
                            noMargin
                            onclick={() => {
                                fetch(
                                    `/api/media/${mediaController.visibleMedium?.id}/thumbnail/reset`
                                ).then(() =>
                                    setTimeout(
                                        () =>
                                            (vars.thumbnailSuffixParameter = {
                                                mediaId: mediaController
                                                    .visibleMedium
                                                    ?.id as string,
                                                suffix: Math.random()
                                                    .toString(16)
                                                    .substring(2, 8)
                                            }),
                                        200
                                    )
                                )
                            }}
                        />
                        <Button
                            icon="mdiReload"
                            noMargin
                            onclick={() => {
                                fetch(
                                    `/api/media/${mediaController.visibleMedium?.id}/metadata/reload`
                                ).then(() => {
                                    // TODO: Reload does not work
                                    mediaController.updateMedia()
                                })
                            }}
                        />
                    </div>
                </div>

                <div class="meta-row">
                    <Icon name="mdiIdentifier" />
                    <span class="mono">{mediaController.visibleMedium.id}</span>
                </div>

                <div class="meta-row">
                    <Icon name="mdiBarcode" />
                    <span>
                        {mediaController.visibleMedium.type}
                    </span>
                </div>

                <div class="meta-row">
                    <Icon name="mdiMoveResize" />
                    <span class="mono">
                        {mediaController.visibleMedium.width}x{mediaController
                            .visibleMedium.height}
                    </span>
                </div>

                <div class="meta-row">
                    <Icon name="mdiCalendar" />
                    <span class="mono">
                        {toIsoString(
                            new Date(mediaController.visibleMedium.date)
                        )}
                    </span>
                </div>
            </section>

            <section>
                <div class="section-header">
                    <b>Special Filter Attribute</b>
                </div>

                <SpecialFilterAttributeDropdown hideName={false} />
            </section>

            <section>
                <div class="section-header">
                    <b>Tags</b>
                    <div>
                        <TagInputField
                            onselected={({ id }) => {
                                if (!mediaController.visibleMedium)
                                    throw "Expected mediaController.visibleMedium to be defined"
                                addTagToMedia(
                                    [mediaController.visibleMedium],
                                    id
                                )
                            }}
                            alwaysExpanded
                            height={18}
                        />
                    </div>
                </div>

                <div class="tag-row">
                    <Icon name="mdiTag" />
                    <div class="tag-chips">
                        {#each mediaController.visibleMedium.tags || [] as tag (tag)}
                            <TagChip
                                {tag}
                                show="both"
                                onclick={() => {
                                    const matchingTag =
                                        TagsControllerSvelte.tagMap[tag]
                                    if (!matchingTag) return
                                    mediaController.selectedTags = [matchingTag]
                                    $controller.setPopup(null)
                                }}
                                oncontextmenu={() => {
                                    if (!mediaController.visibleMedium)
                                        throw "Expected mediaController.visibleMedium to be defined"
                                    removeTagFromMedia(
                                        [mediaController.visibleMedium],
                                        tag
                                    )
                                }}
                            />
                        {/each}
                    </div>
                </div>

                <div class="tag-row">
                    <Icon name="mdiTagHidden" />
                    <div class="tag-chips">
                        {#each mediaController.visibleMedium.tagsGuess || [] as tagGuess: string}
                            {@const tag = Object.values(
                                TagsControllerSvelte.tagMap
                            ).find(
                                t =>
                                    t.tag.toLowerCase() ==
                                    tagGuess.toLowerCase()
                            )}
                            {#if tag && !mediaController.visibleMedium.tags.includes(tag.id)}
                                <TagChip
                                    tag={tag.id}
                                    show="both"
                                    onclick={() => {
                                        if (!mediaController.visibleMedium)
                                            throw "Expected mediaController.visibleMedium to be defined"
                                        addTagToMedia(
                                            [mediaController.visibleMedium],
                                            tag.id
                                        )
                                    }}
                                />
                            {/if}
                        {/each}
                    </div>
                </div>
            </section>
        </main>
    {/if}
</Popup>

<style lang="scss">
    main {
        display: grid;
        gap: var(--space-md);
        min-width: min(460px, 85vw);
        padding: var(--space-sm);

        .title-row {
            display: flex;
            gap: var(--space-sm);
            align-items: center;

            padding: var(--space-sm) var(--space-md);
            border: 1px solid var(--border-color-base);
            border-radius: var(--radius-md);

            background: var(--color-dark-level-1);

            .filename {
                flex-grow: 1;
                font-weight: var(--weight-medium);
                overflow-wrap: anywhere;
            }
        }

        .meta-row {
            display: flex;
            gap: var(--space-sm);
            align-items: center;

            span {
                flex-grow: 1;
                font-size: var(--text-sm);
            }

            .mono {
                font-family: var(--font-mono);
                font-variant-numeric: tabular-nums;
                color: var(--color-text-muted);
            }
        }

        section {
            display: grid;
            gap: var(--space-sm);

            padding: var(--space-md);
            border: 1px solid var(--border-color-base);
            border-radius: var(--radius-md);

            background: var(--color-dark-level-1);

            .section-header {
                display: flex;
                gap: var(--space-sm);
                align-items: center;
                justify-content: space-between;

                padding-bottom: var(--space-xs);
                border-bottom: 1px solid var(--divider-color);

                b {
                    font-size: var(--text-xs);
                    font-weight: var(--weight-semibold);
                    color: var(--color-text-muted);
                    text-transform: uppercase;
                    letter-spacing: 0.04em;
                }

                .section-actions {
                    display: flex;
                    gap: var(--space-2xs);
                    align-items: center;
                }
            }
        }

        .tag-row {
            display: flex;
            gap: var(--space-sm);
            align-items: flex-start;
            min-height: 36px;

            .tag-chips {
                display: flex;
                flex: 1;
                flex-wrap: wrap;
                gap: var(--space-2xs);
            }
        }
    }
</style>
