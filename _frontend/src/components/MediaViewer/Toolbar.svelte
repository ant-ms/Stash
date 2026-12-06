<script lang="ts">
    import { PressedKeys } from "runed"
    import selectFiles from "select-files"
    import { onMount } from "svelte"

    import { browser } from "$app/environment"
    import { page } from "$app/state"
    import Button from "$components/elements/Button.svelte"
    import Icon from "$components/elements/Icon.svelte"
    import SpecialFilterAttributeDropdown from "$components/Tags/SpecialFilterAttributeDropdown.svelte"
    import { addTagToMedia } from "$lib/client/actions/addTagToMedia.svelte"
    import { removeTagFromMedia } from "$lib/client/actions/removeTagFromMedia.svelte"
    import query from "$lib/client/call"
    import MediaViewer_replaceVideoThumbnail from "$lib/client/MediaViewer_replaceVideoThumbnail.svelte"
    import { layout } from "$lib/context"
    import { mediaController } from "$lib/controllers/MediaController.svelte"
    import tagsController from "$lib/controllers/TagsController.svelte"
    import { controller, selectedMediaIds } from "$lib/stores.svelte"
    import vars from "$lib/vars.svelte"
    import Dropdown from "$reusables/Dropdown.svelte"

    import type { PageData } from "../../routes/[cluster]/$types"
    import TagChip from "../Tags/TagChip.svelte"
    import TagInputField from "../Tags/TagInputField.svelte"

    let pageData = $derived(page.data as PageData)

    let dropdownVisible = $state(false)
    let { hideControls } = $props()

    ;(window as any).test = () =>
        (vars.imageSuffixParameter = `?${Math.random().toString(16).substring(2, 8)}`)

    const replaceMedia = (newMedia: Blob) => {
        const data = new FormData()
        data.append(
            "file",
            new File(
                [newMedia],
                mediaController.visibleMedium?.name || "newImage.jpg",
                {
                    type: newMedia.type
                }
            )
        )

        fetch(`/api/media/${mediaController.visibleMedium?.id}/replace`, {
            method: "PUT",
            body: data
        }).then(async () => {
            // reload image in viewer
            vars.imageSuffixParameter = `?${Math.random().toString(16).substring(2, 8)}`

            // visibleMedium.update()
            // // This seems to ignore the history pushes
            // window.location.reload()
        })
    }

    const replaceWithLocalMedia = () => {
        if (!browser) return

        selectFiles({}).then(files => {
            if (files && files[0]) replaceMedia(files[0])
        })
    }

    const replaceThumbnail = () => {
        if (!browser) return
        MediaViewer_replaceVideoThumbnail()
    }

    onMount(() => {
        const keys = new PressedKeys()
        keys.onKeys(["f"], () => {
            vars.layout.isFullscreen = !vars.layout.isFullscreen
        })
        keys.onKeys(["i"], () => {
            $controller.setPopup("Media Details")
        })
    })
</script>

{#if mediaController.visibleMedium}
    <main class:fullscreen={vars.layout.isFullscreen}>
        <section>
            {#if layout.current != "mobile"}
                <button
                    type="button"
                    class="icon-action"
                    aria-label="Close media viewer"
                    title="Close (Esc)"
                    onclick={() => (mediaController.visibleMedium = null)}
                >
                    <Icon name="mdiClose" size={0.85} />
                </button>
            {/if}
        </section>

        <div class="toolbar-center">
            <button
                type="button"
                class="icon-action"
                class:favourited={mediaController.visibleMedium.favourited}
                aria-label={mediaController.visibleMedium.favourited
                    ? "Remove from favourites"
                    : "Add to favourites"}
                title={mediaController.visibleMedium.favourited
                    ? "Remove from favourites"
                    : "Add to favourites"}
                onclick={() => {
                    // TODO: Rmove duplication
                    fetch(
                        `/api/media/${mediaController.visibleMedium?.id}/favourited`,
                        {
                            method: "PUT",
                            body: JSON.stringify({
                                favourited:
                                    !mediaController.visibleMedium?.favourited
                            })
                        }
                    )
                        .then(() => {
                            if (!mediaController.visibleMedium) return
                            const tmp = mediaController.visibleMedium
                            tmp.favourited =
                                !mediaController.visibleMedium.favourited
                            mediaController.visibleMedium = tmp
                        })
                        .catch(console.error)
                }}
            >
                {#if mediaController.visibleMedium.favourited}
                    <Icon name="mdiStar" size={0.85} />
                {:else}
                    <Icon name="mdiStarOutline" size={0.85} />
                {/if}
            </button>
            <!-- TODO: Move these definitions into the DB -->
            <SpecialFilterAttributeDropdown />
            {#each mediaController.visibleMedium.tags || [] as tag (tag)}
                <TagChip
                    {tag}
                    onclick={e => {
                        const matchingTag = tagsController.tagMap[tag]
                        if (!matchingTag) return
                        selectedMediaIds.set([])
                        if (e.altKey) {
                            if (
                                mediaController.selectedTags.some(
                                    t => t.id == matchingTag.id
                                )
                            ) {
                                mediaController.selectedTags =
                                    mediaController.selectedTags.filter(
                                        t => t.id != matchingTag.id
                                    )
                            } else {
                                mediaController.selectedTags = [
                                    ...mediaController.selectedTags,
                                    matchingTag
                                ]
                            }
                        } else {
                            mediaController.selectedTags = [matchingTag]
                        }
                        if (vars.layout.isFullscreen) {
                            vars.layout.isFullscreen = false
                        }
                    }}
                    oncontextmenu={() => {
                        if (!mediaController.visibleMedium)
                            throw "Expected mediaController.visibleMedium to be defined"
                        removeTagFromMedia([mediaController.visibleMedium], tag)
                    }}
                />
            {/each}
            {#if pageData.cluster.type != "collection" || mediaController.visibleMedium.tags.length != 1}
                <TagInputField
                    onselected={({ id }) => {
                        if (!mediaController.visibleMedium)
                            throw "Expected mediaController.visibleMedium to be defined"
                        addTagToMedia([mediaController.visibleMedium], id)
                    }}
                />
            {/if}
        </div>

        <section>
            {#if !hideControls && layout.current != "mobile"}
                <button
                    type="button"
                    class="icon-action"
                    aria-label={vars.layout.isFullscreen
                        ? "Exit fullscreen"
                        : "Enter fullscreen"}
                    title="Fullscreen (F)"
                    onclick={() => {
                        vars.layout.isFullscreen = !vars.layout.isFullscreen
                        if (vars.layout.isFullscreen) {
                            document.documentElement.requestFullscreen()
                        } else {
                            document.exitFullscreen()
                        }
                    }}
                >
                    <Icon
                        name={vars.layout.isFullscreen
                            ? "mdiFullscreenExit"
                            : "mdiFullscreen"}
                        size={0.85}
                    />
                </button>
            {/if}

            <button
                type="button"
                class="icon-action"
                aria-label="More media actions"
                title="More actions"
                onclick={() => {
                    dropdownVisible = !dropdownVisible
                }}
            >
                <Icon name="mdiDotsVertical" size={0.85} />
            </button>
        </section>
    </main>
{/if}

<Dropdown visible={dropdownVisible} top={48} right={8}>
    <div class="toolbar-menu">
        <Button
            noMargin
            icon="mdiInformationOutline"
            onclick={() => {
                $controller.setPopup("Media Details")
                dropdownVisible = false
            }}
        >
            Show Details
        </Button>

        <Button
            noMargin
            icon="mdiFileReplace"
            onclick={() => {
                replaceWithLocalMedia()
                dropdownVisible = false
            }}
        >
            Replace file content
        </Button>

        {#if mediaController.visibleMedium?.type.startsWith("video")}
            <Button
                noMargin
                icon="mdiFileReplaceOutline"
                onclick={() => {
                    replaceThumbnail()
                    dropdownVisible = false
                }}
            >
                Replace file thumbnail
            </Button>
        {/if}

        <Button
            noMargin
            icon="mdiDownload"
            href="/api/media/{mediaController.visibleMedium?.id}/download"
            download
        >
            Download
        </Button>

        <Button
            noMargin
            icon="mdiOpenInNew"
            onclick={() => {
                window.open(
                    `${page.data.serverURL}/file/${mediaController.visibleMedium?.id}`,
                    "_blank"
                )
                dropdownVisible = false
            }}
        >
            Open in new tab
        </Button>

        <Button
            noMargin
            icon="mdiTrashCan"
            onclick={async () => {
                await query("markMediaAsDeleted", {
                    mediaId: mediaController.visibleMedium?.id as string
                })
                mediaController.setMedia(
                    mediaController.media.filter(
                        m => m.id != mediaController.visibleMedium?.id
                    )
                )
                mediaController.visibleMedium = null
                dropdownVisible = false
            }}
        >
            Delete media
        </Button>
    </div>
</Dropdown>

<style lang="scss">
    main {
        display: flex;
        gap: var(--space-sm);
        align-items: center;
        justify-content: space-between;

        box-sizing: border-box;
        width: 100%;
        min-height: 44px;
        padding: var(--space-xs) var(--space-sm);
        border-bottom: 1px solid var(--divider-color);

        background: var(--color-dark-level-1);

        // TODO: Still make click interractions possible even with dragging
        // -webkit-app-region: drag;

        .toolbar-center {
            overflow-x: auto;
            display: flex;
            flex: 1;
            gap: var(--space-xs);
            align-items: center;
        }

        section {
            display: flex;
            flex-shrink: 0;
            gap: var(--space-2xs);
            align-items: center;
        }

        .icon-action {
            display: inline-flex;
            flex-shrink: 0;
            align-items: center;
            justify-content: center;

            width: 32px;
            height: 32px;
            padding: 0;
            border: 1px solid transparent;
            border-radius: var(--radius-sm);

            transition:
                background var(--transition-fast),
                border-color var(--transition-fast),
                color var(--transition-fast);

            &:focus-visible {
                box-shadow: var(--focus-ring);
            }

            &.favourited {
                color: var(--color-warning);
            }

            @media (hover: hover) and (pointer: fine) {

                &:hover {
                    border-color: var(--border-color-1);
                    background: var(--color-dark-level-2);
                }
            }
        }

        &.fullscreen {
            position: absolute;
            z-index: 5;
            top: var(--space-md);
            right: var(--space-md);

            justify-content: flex-end;

            width: auto;
            min-height: unset;
            padding: var(--space-2xs);
            border: 1px solid var(--border-color-1);
            border-radius: var(--radius-pill);

            background: var(--surface-glass);
            backdrop-filter: blur(12px);
            box-shadow: var(--shadow-md);

            div,
            section {
                display: none;
            }

            section:last-of-type {
                display: flex;

                :last-child {
                    display: none;
                }
            }

            .icon-action {
                border-radius: var(--radius-pill);
            }
        }
    }

    .toolbar-menu {
        display: flex;
        flex-direction: column;
        gap: var(--space-2xs);

        min-width: 200px;
        padding: var(--space-xs);
    }
</style>
