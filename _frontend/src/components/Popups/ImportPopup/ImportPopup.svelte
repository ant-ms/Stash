<script lang="ts">
    import prettyBytes from "pretty-bytes"

    import { page } from "$app/state"
    import Button from "$components/elements/Button.svelte"
    import Icon from "$components/elements/Icon.svelte"
    import Key from "$components/elements/Key.svelte"
    import TagChip from "$components/Tags/TagChip.svelte"
    import TagInputField from "$components/Tags/TagInputField.svelte"
    import query from "$lib/client/call"
    import { mediaController } from "$lib/controllers/MediaController.svelte"
    import { prompts } from "$lib/controllers/PromptController"
    import type { TagExtended } from "$lib/controllers/TagsController.svelte"
    import { controller } from "$lib/stores.svelte"
    import Popup from "$reusables/Popup.svelte"

    import ImportPopupImportablesSelection from "./ImportPopupImportablesSelection.svelte"
    import ImportPopupTransmissionSection from "./ImportPopupTransmissionSection.svelte"
    import {
        TransmissionImportSource,
        UploadImportSource,
        UrlImportSource,
        type ImportSource
    } from "./ImportSources.svelte"

    let queue: ImportSource[] = $state([])
    let tags: TagExtended[] = $state(mediaController.selectedTags)

    let mainPopupContent: "home" | "importables" | "transmission" =
        $state("home")
    let fileInputElement: HTMLInputElement
</script>

<input
    bind:this={fileInputElement}
    type="file"
    multiple
    style="
        position: absolute;
        left: 999vw;
        opacity: 0
    "
    accept="image/*, video/*"
    oninput={e => {
        const files: File[] = Array.from((e.target as any).files)
        for (const file of files) {
            queue.push(new UploadImportSource(file))
        }
    }}
/>

<Popup title="Import" onclose={() => $controller.setPopup(null)}>
    {#snippet sidebar()}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
            class="sidebar"
            ondrop={e => {
                e.preventDefault()
                if (!e.dataTransfer?.types.includes("Files")) return

                const items = Array.from(e.dataTransfer?.items || [])
                for (const item of items) {
                    if (item.kind != "file")
                        throw "Selected Element is not a file: " + item.kind
                    const file = item.getAsFile()
                    if (!file) continue
                    queue.push(new UploadImportSource(file))
                }
            }}
            ondragover={e => e.preventDefault()}
        >
            <div class="sidebar-header">
                <Button
                    card
                    icon="mdiUpload"
                    onclick={() => fileInputElement.click()}
                >
                    Upload
                </Button>
                <Button
                    card
                    icon="mdiImport"
                    onclick={() => {
                        mainPopupContent = "importables"
                    }}
                >
                    Import
                </Button>
                <Button
                    card
                    icon="mdiLink"
                    onclick={async () => {
                        const url = await prompts.text(
                            "Enter URL to import from"
                        )
                        if (url) {
                            queue.push(new UrlImportSource(url))
                        }
                    }}
                >
                    URL
                </Button>
                <Button
                    card
                    icon="mdiTransmissionTower"
                    onclick={() => {
                        mainPopupContent = "transmission"
                    }}
                >
                    Transfer
                </Button>
            </div>

            <div class="sidebar-queue-entries">
                {#each queue as queueEntry}
                    {@const isEditableTorrent =
                        queueEntry instanceof TransmissionImportSource &&
                        queueEntry.isMultiFile}
                    <!-- svelte-ignore a11y_click_events_have_key_events -->
                    <!-- svelte-ignore a11y_no_static_element_interactions -->
                    <div
                        class="sidebar-queue-entry"
                        class:editable={isEditableTorrent}
                        title={isEditableTorrent
                            ? "Click to edit selected files"
                            : undefined}
                        onclick={async () => {
                            if (!isEditableTorrent) return
                            await queueEntry.select()
                            if (queueEntry.selected.length === 0) {
                                queue.splice(queue.indexOf(queueEntry), 1)
                            }
                        }}
                        style={queueEntry.error
                            ? "background: var(--color-danger-bg); border-color: var(--color-danger)"
                            : queueEntry.progress
                              ? `background: linear-gradient(to right, var(--accent-soft) 0%, var(--accent-soft) ${queueEntry.progress}%, transparent ${queueEntry.progress}%, transparent 100%)`
                              : ""}
                    >
                        <Icon name={queueEntry.icon} size={0.9} />
                        <span>
                            {queueEntry.name || queueEntry.filename}
                            {#if isEditableTorrent}
                                ({queueEntry.selected
                                    .length}/{queueEntry.totalFiles}
                                files{#if queueEntry.size}, {prettyBytes(
                                        queueEntry.size
                                    )}{/if})
                            {:else if queueEntry.size}
                                ({prettyBytes(queueEntry.size)})
                            {/if}
                        </span>
                        <Button
                            noMargin
                            icon="mdiClose"
                            onclick={e => {
                                e.stopPropagation()
                                queue.splice(queue.indexOf(queueEntry), 1)
                            }}
                            styleOverride="outline: none"
                        />
                    </div>
                {/each}
            </div>
        </div>
    {/snippet}

    <main>
        {#if mainPopupContent === "home"}
            <div class="tags">
                <div class="tagsHeader">
                    <b>Tags</b>
                    <div>
                        <Key key="shift" />
                        <Key key="T" />
                    </div>
                </div>
                <TagInputField
                    alwaysExpanded
                    onselected={tag => (tags = tags.concat(tag))}
                />
                <div class="tagsList">
                    {#each tags as tag}
                        <!-- svelte-ignore a11y_no_static_element_interactions -->
                        <span
                            class="tag"
                            oncontextmenu={e => {
                                e.preventDefault()
                                tags = tags.filter(t => t != tag)
                            }}
                        >
                            <TagChip show="both" tag={tag.id} />
                        </span>
                    {/each}
                    {#if !tags.length}
                        <span>No Tag</span>
                    {/if}
                </div>
            </div>
        {:else if mainPopupContent === "importables"}
            <Button
                card
                icon="mdiArrowLeft"
                onclick={() => {
                    mainPopupContent = "home"
                }}
            >
                Back
            </Button>

            <ImportPopupImportablesSelection bind:queue />
        {:else if mainPopupContent === "transmission"}
            <Button
                card
                icon="mdiArrowLeft"
                onclick={() => {
                    mainPopupContent = "home"
                }}
            >
                Back
            </Button>

            <ImportPopupTransmissionSection bind:queue />
        {/if}
    </main>

    {#snippet actionsRight()}
        <Button
            card
            highlighted
            disabled={!queue.length}
            icon="mdiUpload"
            onclick={async () => {
                for (const queueEntry of queue) {
                    await queueEntry.process({
                        cluster: page.params.cluster || "", // Handle undefined
                        tags
                    })
                }

                if (!queue.some(e => e.error)) {
                    while (
                        await query(
                            "areThereUpdateMediaMetadataFromFileJobs",
                            {}
                        )
                    ) {
                        await new Promise(resolve => setTimeout(resolve, 100))
                    }
                    $controller.setPopup(null)
                    mediaController.updateMedia()
                }
            }}
            shortcut={{ modifier: "meta", key: "enter" }}
        >
            Import
        </Button>
    {/snippet}
</Popup>

<style lang="scss">
    .sidebar {
        display: flex;
        flex-direction: column;
        flex-grow: 1;
        gap: var(--space-sm);

        width: 396px;

        .sidebar-header {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-xs);
        }

        .sidebar-queue-entries {
            display: flex;
            flex-direction: column;
            gap: var(--space-xs);

            .sidebar-queue-entry {
                display: flex;
                gap: var(--space-xs);
                align-items: center;

                max-width: 100%;
                padding: var(--space-2xs) var(--space-xs) var(--space-2xs) var(--space-sm);
                border: 1px solid var(--border-color-base);
                border-radius: var(--radius-md);

                background: var(--color-dark-level-1);

                transition:
                    background var(--transition-fast),
                    border-color var(--transition-fast);

                span {
                    overflow: hidden;
                    flex: 1;

                    font-size: var(--text-sm);
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }

                &:hover {
                    border-color: var(--border-color-1-hover);
                    background: var(--color-dark-level-1-hover);
                }

                &.editable {
                    cursor: pointer;
                }
            }
        }
    }

    main {
        width: 400px;
        padding: var(--space-xs);

        .tags {
            display: grid;
            gap: var(--space-sm);

            b {
                font-size: var(--text-md);
                font-weight: var(--weight-semibold);
            }

            .tagsHeader {
                display: flex;
                align-items: center;
                justify-content: space-between;

                div {
                    display: flex;
                    gap: var(--space-2xs);
                    align-items: center;
                }
            }

            .tagsList {
                display: flex;
                flex-wrap: wrap;
                gap: var(--space-xs);
                align-items: center;

                > span:not(.tag) {
                    font-size: var(--text-sm);
                    color: var(--color-text-muted);
                }
            }
        }
    }
</style>
