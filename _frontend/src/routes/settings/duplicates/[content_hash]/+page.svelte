<script lang="ts">
    import type { Media } from "@prisma/client/wasm"
    import { goto, invalidateAll } from "$app/navigation"
    import { page } from "$app/state"
    import Button from "$components/elements/Button.svelte"
    import Toggle from "$components/elements/Toggle.svelte"
    import TagChip from "$components/Tags/TagChip.svelte"
    import { MediaType } from "$lib/controllers/MediaController.svelte"
    import Popup from "$reusables/Popup.svelte"

    import type { PageData } from "./$types"
    import type { DuplicatesMergeServerPutRequestData } from "./merge/+server"

    type ExtendedMedia = Media & MediaType

    interface Props {
        data: PageData
    }

    let { data }: Props = $props()

    const dateFormatter = (input: string) =>
        new Date(input)
            .toLocaleString("en-ca", { hour12: false })
            .replace(",", "")

    const attributesToTransfer: {
        attr: keyof ExtendedMedia
        name: string
        selectedIndex: number
        formatter?: (value: any) => string
    }[] = $state([
        { attr: "id", name: "ID / File", selectedIndex: 0 },
        { attr: "name", name: "Name", selectedIndex: -1 },
        { attr: "clustersId", name: "Clusters ID", selectedIndex: -1 },
        { attr: "favourited", name: "Favourited", selectedIndex: -1 },
        {
            attr: "createdDate",
            name: "Created Date",
            selectedIndex: -1,
            formatter: dateFormatter
        },
        {
            attr: "date",
            name: "Date",
            selectedIndex: -1,
            formatter: dateFormatter
        },
        {
            attr: "groupedIntoNamesId",
            name: "Grouped Into Names ID",
            selectedIndex: -1
        },
        {
            attr: "specialFilterAttribute",
            name: "Special Filter Attribute",
            selectedIndex: -1
        }
    ])

    let tags = $derived(
        [
            ...new Set(
                data.duplicate_media
                    .flatMap(m => m.tags.map(t => ({ id: t.id, tag: t.tag })))
                    .map(o => JSON.stringify(o))
            )
        ].map(s => JSON.parse(s))
    )

    $effect.pre(() => {
        const oldestIndex = data.duplicate_media.reduce((oldestIdx, currentMedia, currentIdx) => {
            let oldestDate = new Date(data.duplicate_media[oldestIdx].createdDate || data.duplicate_media[oldestIdx].date);
            let currentDate = new Date(currentMedia.createdDate || currentMedia.date);

            if (oldestDate.getFullYear() < 1980) oldestDate = new Date("9999-12-31");
            if (currentDate.getFullYear() < 1980) currentDate = new Date("9999-12-31");

            return currentDate < oldestDate ? currentIdx : oldestIdx;
        }, 0);

        attributesToTransfer.forEach((a, i) => {
            if (
                (data.duplicate_media as ExtendedMedia[]).every(
                    m =>
                        m[a.attr] ===
                        (data.duplicate_media[0] as ExtendedMedia)[a.attr]
                )
            ) {
                attributesToTransfer[i].selectedIndex = 0
            } else {
                attributesToTransfer[i].selectedIndex = oldestIndex
            }
        })
    })

    const getValueToKeep = (
        attribute: (typeof attributesToTransfer)[number]["attr"]
    ) => {
        try {
            const dominantObject = attributesToTransfer.find(
                a => a.attr === attribute
            )
            if (!dominantObject) throw new Error("Attribute not found!")
            return (
                (
                    data.duplicate_media[
                        dominantObject.selectedIndex
                    ] as ExtendedMedia
                )[attribute] || null
            )
        } catch {
            return null
        }
    }

    let attributesToKeep = $derived({
        createdDate: getValueToKeep("createdDate"),
        date: getValueToKeep("date"),
        favourited: getValueToKeep("favourited"),
        groupedIntoNamesId: getValueToKeep("groupedIntoNamesId"),
        name: getValueToKeep("name"),
        specialFilterAttribute: getValueToKeep("specialFilterAttribute"),
        tags: tags.map(t => t.id)
    })

    let loading = $state(false)
</script>

<Popup title="Merge" onclose={() => goto("/settings/duplicates")}>
    {#snippet actionsLeft()}
        <Button
            card
            icon="mdiDebugStepOver"
            onclick={async () => {
                if (loading) return
                loading = true
                try {
                    await fetch(`${page.url.href}/ignore`, { method: "PUT" })
                    
                    const currentDuplicates = (page.data.duplicates as {content_hash: string}[]) || []
                    const nextDuplicate = currentDuplicates.find(d => d.content_hash !== page.params.content_hash)
                    
                    await invalidateAll()
                    
                    if (nextDuplicate) {
                        goto(`/settings/duplicates/${nextDuplicate.content_hash}`)
                    } else {
                        goto("/settings/duplicates")
                    }
                } catch (e) {
                    console.error(e)
                    window.alert("An error occurred!")
                } finally {
                    loading = false
                }
            }}
        >
            Ignore
        </Button>
    {/snippet}

    {#snippet actionsRight()}
        {#key attributesToTransfer}
            <Button
                card
                icon="mdiSourceMerge"
                highlighted
                onclick={async () => {
                    if (loading) return
                    loading = true
                    try {
                        await fetch(`${page.url.href}/merge`, {
                            method: "PUT",
                            body: JSON.stringify({
                                idToKeep: getValueToKeep("id"),
                                idsToRemove: data.duplicate_media
                                    .filter((_, i) => i != attributesToTransfer[0].selectedIndex)
                                    .map(m => m.id),
                                attributesToKeep
                            } satisfies DuplicatesMergeServerPutRequestData)
                        })

                        const currentDuplicates = (page.data.duplicates as {content_hash: string}[]) || []
                        const nextDuplicate = currentDuplicates.find(d => d.content_hash !== page.params.content_hash)
                        
                        await invalidateAll()
                        
                        if (nextDuplicate) {
                            goto(`/settings/duplicates/${nextDuplicate.content_hash}`)
                        } else {
                            goto("/settings/duplicates")
                        }
                    } catch (e) {
                        console.error(e)
                        window.alert("An error occurred!")
                    } finally {
                        loading = false
                    }
                }}
            >
                Merge
            </Button>
        {/key}
    {/snippet}

    {#snippet sidebar()}
        <h2>Result</h2>
        <div class="attributesToKeepInSidebar">
            <!-- {#each Object.entries(attributesToKeep) as [attr, value]}
                {#if value instanceof Date}

                    <span>{attr}: {dateFormatter(value as any)}</span>
                {:else}
                    <span>{attr}: {String(value)}</span>
                    {/if}
            {/each} -->
            {#each attributesToTransfer as { attr, name, selectedIndex, formatter }, j}
                {#if !data.duplicate_media.every((m: ExtendedMedia) => (m as ExtendedMedia)[attr] === (data.duplicate_media[0] as ExtendedMedia)[attr])}
                    <div class="row">
                        <span>{name}</span>
                        {#if formatter}
                            <span>
                                {formatter(
                                    attr === "id" ? getValueToKeep("id") : (attributesToKeep as ExtendedMedia)[attr]
                                )}
                            </span>
                        {:else}
                            <span>
                                {(attr === "id" ? getValueToKeep("id") : (attributesToKeep as ExtendedMedia)[attr]) ||
                                    "False / TODO"}
                            </span>
                        {/if}
                    </div>
                {/if}
            {/each}
            <div class="row">
                <span>Tags</span>
                {#each attributesToKeep.tags as tag}
                    <TagChip {tag} show="both" />
                {/each}
            </div>
        </div>
    {/snippet}

    <main>
        {#each data.duplicate_media as entry: ExtendedMedia, i}
            <div class="duplicateEntry">
                <div class="left">
                    {#if entry.type.startsWith("image")}
                        <img
                            src={`${page.data.serverURL}/file/${entry.id}?session=${page.data.session}`}
                            alt={entry.id}
                        />
                    {:else if entry.type.startsWith("video")}
                        <video controls>
                            <source
                                src={`${page.data.serverURL}/file/${entry.id}?session=${page.data.sessionId}`}
                                type={entry.type}
                            />
                        </video>
                    {:else}
                        <span>ERROR: Unknown format!</span>
                    {/if}
                </div>
                <div class="right">
                    {#each attributesToTransfer as { attr, name, selectedIndex, formatter }, j}
                        {#if !data.duplicate_media.every((m: ExtendedMedia) => (m as ExtendedMedia)[attr] === (data.duplicate_media[0] as ExtendedMedia)[attr])}
                            <div class="row">
                                <span class:disabled={selectedIndex != -1}
                                    >{name}</span
                                >
                                {#if formatter}
                                    <span class:disabled={selectedIndex != -1}
                                        >{formatter(entry[attr])}</span
                                    >
                                {:else}
                                    <span class:disabled={selectedIndex != -1}
                                        >{entry[attr]}</span
                                    >
                                {/if}
                                <div class="div">
                                    <Toggle
                                        state={selectedIndex == i}
                                        enable={() => {
                                            attributesToTransfer[
                                                j
                                            ].selectedIndex = i
                                        }}
                                        disable={() => {
                                            attributesToTransfer[
                                                j
                                            ].selectedIndex = -1
                                        }}
                                    />
                                </div>
                            </div>
                        {/if}
                    {/each}
                </div>
            </div>
        {/each}
    </main>
</Popup>

<style lang="scss">
    h2 {
        margin: 0 0 var(--space-sm);
        font-size: var(--text-md);
        font-weight: var(--weight-semibold);
    }

    main {
        overflow-y: auto;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: var(--space-lg);

        max-height: 70vh;
    }

    .duplicateEntry {
        display: flex;
        flex-direction: column;
        gap: var(--space-md);

        padding: var(--space-md);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-md);

        background: var(--color-dark-level-1);
    }

    img,
    video {
        width: 100%;
        max-height: 220px;
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-sm);

        object-fit: contain;
        background: var(--color-lowest);
    }

    .right {
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);
    }

    .row {
        display: grid;
        grid-template-columns: 120px 1fr auto;
        gap: var(--space-sm);
        align-items: center;

        padding: var(--space-2xs) 0;
        border-bottom: 1px solid var(--divider-color);

        font-size: var(--text-xs);

        &:last-child {
            border-bottom: none;
        }

        .disabled {
            pointer-events: none;
            opacity: 0.3;
            transition: opacity var(--transition-fast);
        }
    }

    .attributesToKeepInSidebar {
        display: grid;
        gap: var(--space-xs);
        width: 300px;
        padding: var(--space-xs);

        .row {
            grid-template-columns: 110px 1fr;
        }
    }

    .left {
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);
    }
</style>
