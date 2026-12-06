<script lang="ts">
    import { goto, invalidateAll } from "$app/navigation"
    import { page } from "$app/state"
    import Button from "$components/elements/Button.svelte"
    import Icon from "$components/elements/Icon.svelte"
    import Key from "$components/elements/Key.svelte"
    import Toggle from "$components/elements/Toggle.svelte"
    import TagChip from "$components/Tags/TagChip.svelte"
    import ImageCompare from "$reusables/ImageCompare.svelte"
    import Popup from "$reusables/Popup.svelte"

    import {
        areAllValuesIdentical,
        computeSmartDefaults,
        type DuplicateCandidate,
        formatBytes,
        formatDate,
        formatDuration,
        formatMediaType,
        formatResolution,
        mergeUniqueTagIds,
        pickBestFileIndex,
        toIsoString,
        type TransferableAttr
    } from "../helpers"
    import type { PageData } from "./$types"
    import type { DuplicatesMergeServerPutRequestData } from "./merge/+server"

    interface Props {
        data: PageData
    }

    let { data }: Props = $props()

    type ClusterSummary = { id: number; name: string; icon?: string | null }

    const candidates = $derived(
        (data.duplicate_media ?? []) as DuplicateCandidate[]
    )

    const duplicatesQueue = $derived(
        (page.data.duplicates as { content_hash: string }[]) ?? []
    )

    const currentIndex = $derived(
        duplicatesQueue.findIndex(
            d => d.content_hash === page.params.content_hash
        )
    )

    const totalCount = $derived(
        Math.max(
            (page.data.totalDuplicates as number | undefined) ??
                duplicatesQueue.length,
            duplicatesQueue.length
        )
    )

    const hasNextInQueue = $derived(
        duplicatesQueue.some(d => d.content_hash !== page.params.content_hash)
    )

    const getClusterName = (clusterId: unknown): string => {
        if (clusterId === null || clusterId === undefined) return "None"
        const numericId = Number(clusterId)
        const layoutClusters =
            (page.data.clusters as ClusterSummary[] | undefined) ?? []
        const fromLayout = layoutClusters.find(c => c.id === numericId)
        if (fromLayout?.name) return fromLayout.name

        const fromMedia = candidates.find(c => c.cluster?.id === numericId)
        if (fromMedia?.cluster?.name) return fromMedia.cluster.name

        return `Cluster #${numericId}`
    }

    const formatBoolean = (value: unknown): string =>
        value ? "Yes" : "No"

    const formatNullable = (value: unknown): string =>
        value === null || value === undefined || value === ""
            ? "None"
            : String(value)

    const attributesToTransfer: {
        attr: TransferableAttr
        name: string
        selectedIndex: number
        formatter?: (value: unknown) => string
    }[] = $state([
        { attr: "id", name: "ID / File", selectedIndex: 0 },
        { attr: "name", name: "Name", selectedIndex: 0 },
        {
            attr: "clustersId",
            name: "Cluster",
            selectedIndex: 0,
            formatter: getClusterName
        },
        {
            attr: "favourited",
            name: "Favourited",
            selectedIndex: 0,
            formatter: formatBoolean
        },
        {
            attr: "createdDate",
            name: "Created Date",
            selectedIndex: 0,
            formatter: v => formatDate(v as Date | string | null | undefined)
        },
        {
            attr: "date",
            name: "Date",
            selectedIndex: 0,
            formatter: v => formatDate(v as Date | string | null | undefined)
        },
        {
            attr: "groupedIntoNamesId",
            name: "Group ID",
            selectedIndex: 0,
            formatter: formatNullable
        },
        {
            attr: "specialFilterAttribute",
            name: "Special Filter",
            selectedIndex: 0,
            formatter: formatNullable
        }
    ])

    let showUnchanged = $state(false)
    let compareMode = $state(false)
    let compareSwapped = $state(false)
    let loading = $state(false)

    const bestFileIndex = $derived(pickBestFileIndex(candidates))

    const canCompareImages = $derived(
        candidates.length === 2 &&
            candidates.every(m => m.type?.startsWith("image"))
    )

    const conflictingAttributes = $derived(
        attributesToTransfer
            .map((item, idx) => ({ item, idx }))
            .filter(({ item }) => !areAllValuesIdentical(candidates, item.attr))
    )

    const identicalAttributes = $derived(
        attributesToTransfer
            .map((item, idx) => ({ item, idx }))
            .filter(({ item }) => areAllValuesIdentical(candidates, item.attr))
    )

    const uniqueTagIds = $derived(mergeUniqueTagIds(candidates))

    $effect.pre(() => {
        const list = candidates
        if (list.length === 0) return

        const defaults = computeSmartDefaults(list)
        attributesToTransfer.forEach((a, i) => {
            attributesToTransfer[i].selectedIndex = defaults[a.attr]
        })
        showUnchanged = false
        compareMode = false
        compareSwapped = false
    })

    const getValueToKeep = <K extends TransferableAttr>(
        attribute: K
    ): DuplicateCandidate[K] | null => {
        const entry = attributesToTransfer.find(a => a.attr === attribute)
        if (!entry || entry.selectedIndex < 0) return null
        const candidate = candidates[entry.selectedIndex]
        if (!candidate) return null
        return candidate[attribute] ?? null
    }

    const formatAttributeValue = (
        attr: TransferableAttr,
        value: unknown,
        formatter?: (value: unknown) => string
    ): string => {
        if (formatter) return formatter(value)
        if (value === null || value === undefined || value === "") return "None"
        return String(value)
    }

    const mediaFileUrl = (id: string) =>
        `${page.data.serverURL}/file/${id}?session=${page.data.session}`

    const findNextHashAfterMutation = (
        currentHash: string,
        preferredNextHash: string | null
    ): string | null => {
        const freshQueue =
            (page.data.duplicates as { content_hash: string }[]) ?? []
        if (
            preferredNextHash &&
            freshQueue.some(d => d.content_hash === preferredNextHash)
        ) {
            return preferredNextHash
        }
        const fallback = freshQueue.find(d => d.content_hash !== currentHash)
        return fallback?.content_hash ?? null
    }

    const handleMerge = async () => {
        if (loading || candidates.length === 0) return

        const idToKeep = getValueToKeep("id")
        if (!idToKeep) {
            window.alert("Please select a primary file to keep.")
            return
        }

        loading = true
        const currentHash = page.params.content_hash
        const preferredNextHash =
            currentIndex >= 0
                ? (duplicatesQueue[currentIndex + 1]?.content_hash ?? null)
                : null

        try {
            const payload: DuplicatesMergeServerPutRequestData = {
                idToKeep,
                idsToRemove: candidates
                    .filter((_, i) => i !== attributesToTransfer[0].selectedIndex)
                    .map(m => m.id),
                attributesToKeep: {
                    name: String(getValueToKeep("name") ?? candidates[0].name),
                    favourited: Boolean(getValueToKeep("favourited")),
                    createdDate: toIsoString(
                        (getValueToKeep("createdDate") ??
                            candidates[0].createdDate) as Date | string
                    ),
                    date: toIsoString(
                        (getValueToKeep("date") ?? candidates[0].date) as
                            | Date
                            | string
                    ),
                    groupedIntoNamesId:
                        (getValueToKeep("groupedIntoNamesId") as
                            | number
                            | null) ?? null,
                    specialFilterAttribute:
                        (getValueToKeep("specialFilterAttribute") as
                            | string
                            | null) ?? null,
                    tags: uniqueTagIds
                }
            }

            const res = await fetch(
                `/settings/duplicates/${encodeURIComponent(currentHash)}/merge`,
                {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                }
            )
            if (!res.ok) {
                throw new Error(await res.text())
            }

            await invalidateAll()

            const nextHash = findNextHashAfterMutation(
                currentHash,
                preferredNextHash
            )
            if (nextHash) {
                await goto(`/settings/duplicates/${nextHash}`)
            } else {
                await goto("/settings/duplicates")
            }
        } catch (e) {
            console.error(e)
            window.alert("An error occurred while merging!")
        } finally {
            loading = false
        }
    }

    const handleIgnore = async () => {
        if (loading) return
        loading = true
        const currentHash = page.params.content_hash
        const preferredNextHash =
            currentIndex >= 0
                ? (duplicatesQueue[currentIndex + 1]?.content_hash ?? null)
                : null

        try {
            const res = await fetch(
                `/settings/duplicates/${encodeURIComponent(currentHash)}/ignore`,
                { method: "PUT" }
            )
            if (!res.ok) {
                throw new Error(await res.text())
            }

            await invalidateAll()

            const nextHash = findNextHashAfterMutation(
                currentHash,
                preferredNextHash
            )
            if (nextHash) {
                await goto(`/settings/duplicates/${nextHash}`)
            } else {
                await goto("/settings/duplicates")
            }
        } catch (e) {
            console.error(e)
            window.alert("An error occurred!")
        } finally {
            loading = false
        }
    }

    const handleSkip = async () => {
        if (loading || duplicatesQueue.length <= 1) return
        const nextIdx =
            currentIndex >= 0
                ? (currentIndex + 1) % duplicatesQueue.length
                : 0
        const next = duplicatesQueue[nextIdx]
        if (next && next.content_hash !== page.params.content_hash) {
            await goto(`/settings/duplicates/${next.content_hash}`)
        }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
        if (loading) return
        if (e.metaKey || e.ctrlKey || e.altKey) return

        const target = e.target as HTMLElement | null
        if (
            target &&
            (target.tagName === "INPUT" ||
                target.tagName === "TEXTAREA" ||
                target.tagName === "SELECT" ||
                target.isContentEditable)
        ) {
            return
        }

        if (e.key >= "1" && e.key <= "9") {
            const idx = Number(e.key) - 1
            if (idx < candidates.length) {
                e.preventDefault()
                attributesToTransfer[0].selectedIndex = idx
            }
            return
        }

        if (e.key === "Enter") {
            e.preventDefault()
            handleMerge()
            return
        }

        const lower = e.key.toLowerCase()
        if (lower === "i") {
            e.preventDefault()
            handleIgnore()
            return
        }

        if (lower === "s") {
            e.preventDefault()
            handleSkip()
            return
        }
    }

    const maxPixels = $derived(
        Math.max(
            0,
            ...candidates.map(c => (Number(c.width) || 0) * (Number(c.height) || 0))
        )
    )

    const maxSizeBytes = $derived(
        Math.max(0, ...candidates.map(c => Number(c.sizeBytes ?? 0)))
    )
</script>

<svelte:window onkeydown={handleKeyDown} />

<Popup title="Merge Duplicates" onclose={() => goto("/settings/duplicates")}>
    {#snippet headerElement()}
        <div class="headerControls">
            {#if currentIndex >= 0 && totalCount > 0}
                <span class="progressBadge">
                    {currentIndex + 1} of {totalCount}
                </span>
            {/if}
            {#if canCompareImages}
                <Button
                    card
                    noMargin
                    size="small"
                    icon={compareMode ? "mdiViewGridOutline" : "mdiCompare"}
                    active={compareMode}
                    onclick={() => {
                        compareMode = !compareMode
                    }}
                >
                    {compareMode ? "Card View" : "Compare Slider"}
                </Button>
            {/if}
        </div>
    {/snippet}

    {#snippet actionsLeft()}
        <div class="footerGroup">
            <Button
                card
                noMargin
                icon="mdiDebugStepOver"
                disabled={loading}
                onclick={handleIgnore}
            >
                {hasNextInQueue ? "Ignore & Next" : "Ignore"}
            </Button>
            <Button
                card
                noMargin
                icon="mdiSkipNext"
                disabled={loading || duplicatesQueue.length <= 1}
                onclick={handleSkip}
            >
                Skip
            </Button>
        </div>
    {/snippet}

    {#snippet actionsRight()}
        <div class="footerGroup">
            <div class="shortcutHints" aria-label="Keyboard shortcuts">
                <span class="hint"><Key compact key="1" />–<Key compact key={String(Math.min(candidates.length || 2, 9))} /> File</span>
                <span class="hint"><Key compact key="enter" /> Merge</span>
                <span class="hint"><Key compact key="I" /> Ignore</span>
                <span class="hint"><Key compact key="S" /> Skip</span>
                <span class="hint"><Key compact key="escape" /> Close</span>
            </div>
            <Button
                card
                noMargin
                icon="mdiSourceMerge"
                highlighted
                disabled={loading || candidates.length === 0}
                onclick={handleMerge}
            >
                {hasNextInQueue ? "Merge & Next" : "Merge"}
            </Button>
        </div>
    {/snippet}

    {#snippet sidebar()}
        <h2>Result</h2>
        <div class="attributesToKeepInSidebar">
            {#each conflictingAttributes as { item: { attr, name, formatter } }}
                <div class="row conflicting">
                    <span class="label">{name}</span>
                    <span class="value">
                        {formatAttributeValue(
                            attr,
                            getValueToKeep(attr),
                            formatter
                        )}
                    </span>
                </div>
            {/each}

            {#if showUnchanged && identicalAttributes.length > 0}
                {#each identicalAttributes as { item: { attr, name, formatter } }}
                    <div class="row unchanged">
                        <span class="label">{name}</span>
                        <span class="value">
                            {formatAttributeValue(
                                attr,
                                getValueToKeep(attr),
                                formatter
                            )}
                        </span>
                    </div>
                {/each}
            {/if}

            <div class="row tagsRow">
                <span class="label">Tags ({uniqueTagIds.length})</span>
                <div class="tagList">
                    {#if uniqueTagIds.length === 0}
                        <span class="muted">None</span>
                    {:else}
                        {#each uniqueTagIds as tag}
                            <TagChip {tag} show="both" />
                        {/each}
                    {/if}
                </div>
            </div>
        </div>
    {/snippet}

    <div class="body">
        {#if compareMode && canCompareImages}
            {@const leftIdx = compareSwapped ? 1 : 0}
            {@const rightIdx = compareSwapped ? 0 : 1}
            {@const leftMedia = candidates[leftIdx]}
            {@const rightMedia = candidates[rightIdx]}
            <div class="comparePanel">
                <div class="compareBar">
                    <button
                        type="button"
                        class="compareSideBtn"
                        class:selected={attributesToTransfer[0].selectedIndex ===
                            leftIdx}
                        onclick={() => {
                            attributesToTransfer[0].selectedIndex = leftIdx
                        }}
                    >
                        <span class="keyTag">#{leftIdx + 1}</span>
                        <span>Left: {formatResolution(leftMedia.width, leftMedia.height)} · {formatBytes(leftMedia.sizeBytes)}</span>
                        {#if attributesToTransfer[0].selectedIndex === leftIdx}
                            <span class="primaryBadge">Primary</span>
                        {/if}
                    </button>

                    <Button
                        card
                        noMargin
                        size="small"
                        icon="mdiSwapHorizontal"
                        onclick={() => {
                            compareSwapped = !compareSwapped
                        }}
                    >
                        Swap
                    </Button>

                    <button
                        type="button"
                        class="compareSideBtn"
                        class:selected={attributesToTransfer[0].selectedIndex ===
                            rightIdx}
                        onclick={() => {
                            attributesToTransfer[0].selectedIndex = rightIdx
                        }}
                    >
                        <span class="keyTag">#{rightIdx + 1}</span>
                        <span>Right: {formatResolution(rightMedia.width, rightMedia.height)} · {formatBytes(rightMedia.sizeBytes)}</span>
                        {#if attributesToTransfer[0].selectedIndex === rightIdx}
                            <span class="primaryBadge">Primary</span>
                        {/if}
                    </button>
                </div>

                <div class="compareStage">
                    <ImageCompare
                        before={mediaFileUrl(leftMedia.id)}
                        after={mediaFileUrl(rightMedia.id)}
                        contain={true}
                    />
                </div>
            </div>
        {:else}
            <main>
                {#each candidates as entry, i}
                    {@const isPrimary =
                        attributesToTransfer[0].selectedIndex === i}
                    {@const pixels =
                        (Number(entry.width) || 0) * (Number(entry.height) || 0)}
                    {@const sizeNum = Number(entry.sizeBytes ?? 0)}
                    {@const durationText = formatDuration(entry.duration)}
                    <div class="duplicateEntry" class:primary={isPrimary}>
                        <div class="entryHeader">
                            <button
                                type="button"
                                class="primarySelector"
                                class:selected={isPrimary}
                                onclick={() => {
                                    attributesToTransfer[0].selectedIndex = i
                                }}
                            >
                                <span class="keyTag">#{i + 1}</span>
                                <span>
                                    {isPrimary
                                        ? "Primary File"
                                        : "Set as Primary"}
                                </span>
                            </button>
                            {#if i === bestFileIndex}
                                <span class="recommendedBadge">
                                    Recommended
                                </span>
                            {/if}
                        </div>

                        <div class="left">
                            {#if entry.type.startsWith("image")}
                                <img
                                    src={mediaFileUrl(entry.id)}
                                    alt={entry.name || entry.id}
                                />
                            {:else if entry.type.startsWith("video")}
                                <video controls>
                                    <source
                                        src={mediaFileUrl(entry.id)}
                                        type={entry.type}
                                    />
                                </video>
                            {:else}
                                <span>ERROR: Unknown format!</span>
                            {/if}

                            <div class="mediaMeta">
                                <span
                                    class="metaChip"
                                    class:highlight={pixels > 0 &&
                                        pixels === maxPixels &&
                                        candidates.some(
                                            c =>
                                                (Number(c.width) || 0) *
                                                    (Number(c.height) || 0) !==
                                                pixels
                                        )}
                                >
                                    {formatResolution(entry.width, entry.height)}
                                </span>
                                <span
                                    class="metaChip"
                                    class:highlight={sizeNum > 0 &&
                                        sizeNum === maxSizeBytes &&
                                        candidates.some(
                                            c =>
                                                Number(c.sizeBytes ?? 0) !==
                                                sizeNum
                                        )}
                                >
                                    {formatBytes(entry.sizeBytes)}
                                </span>
                                <span class="metaChip">
                                    {formatMediaType(entry.type)}
                                </span>
                                {#if durationText}
                                    <span class="metaChip">{durationText}</span>
                                {/if}
                            </div>
                        </div>

                        <div class="right">
                            {#each conflictingAttributes as { item: { attr, name, selectedIndex, formatter }, idx: j }}
                                <div class="row conflicting">
                                    <span
                                        class="label"
                                        class:disabled={selectedIndex !== -1 &&
                                            selectedIndex !== i}>{name}</span
                                    >
                                    <span
                                        class="value"
                                        class:disabled={selectedIndex !== -1 &&
                                            selectedIndex !== i}
                                    >
                                        {formatAttributeValue(
                                            attr,
                                            entry[attr],
                                            formatter
                                        )}
                                    </span>
                                    <div class="toggleWrap">
                                        <Toggle
                                            state={selectedIndex === i}
                                            enable={() => {
                                                attributesToTransfer[
                                                    j
                                                ].selectedIndex = i
                                            }}
                                            disable={() => {
                                                if (attr === "id") return
                                                attributesToTransfer[
                                                    j
                                                ].selectedIndex = -1
                                            }}
                                        />
                                    </div>
                                </div>
                            {/each}

                            {#if showUnchanged && identicalAttributes.length > 0}
                                <div class="unchangedSection">
                                    {#each identicalAttributes as { item: { attr, name, formatter } }}
                                        <div class="row unchanged">
                                            <span class="label">{name}</span>
                                            <span class="value">
                                                {formatAttributeValue(
                                                    attr,
                                                    entry[attr],
                                                    formatter
                                                )}
                                            </span>
                                        </div>
                                    {/each}
                                </div>
                            {/if}
                        </div>
                    </div>
                {/each}
            </main>
        {/if}

        {#if identicalAttributes.length > 0}
            <div class="unchangedToggleBar">
                <button
                    type="button"
                    class="unchangedToggle"
                    onclick={() => {
                        showUnchanged = !showUnchanged
                    }}
                >
                    <Icon
                        name={showUnchanged ? "mdiChevronUp" : "mdiChevronDown"}
                        size="1rem"
                    />
                    <span>
                        {showUnchanged
                            ? `Hide unchanged fields (${identicalAttributes.length})`
                            : `Show unchanged fields (${identicalAttributes.length})`}
                    </span>
                </button>
            </div>
        {/if}
    </div>
</Popup>

<style lang="scss">
    h2 {
        margin: 0 0 var(--space-sm);
        font-size: var(--text-md);
        font-weight: var(--weight-semibold);
    }

    .headerControls {
        display: flex;
        gap: var(--space-sm);
        align-items: center;
    }

    .progressBadge {
        display: inline-flex;
        align-items: center;

        padding: var(--space-2xs) var(--space-sm);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-pill);

        font-family: var(--font-mono);
        font-size: var(--text-xs);
        font-variant-numeric: tabular-nums;
        color: var(--color-text-muted);

        background: var(--color-dark-level-1);
    }

    .footerGroup {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-sm);
        align-items: center;
    }

    .shortcutHints {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-sm);
        align-items: center;

        margin-right: var(--space-sm);

        font-size: var(--text-xs);
        color: var(--color-text-subtle);

        .hint {
            display: inline-flex;
            gap: var(--space-2xs);
            align-items: center;
        }

        @media (max-width: 900px) {
            display: none;
        }
    }

    .body {
        display: flex;
        flex-direction: column;
        gap: var(--space-md);
    }

    main {
        overflow-y: auto;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
        gap: var(--space-lg);

        max-height: 66vh;
    }

    .duplicateEntry {
        display: flex;
        flex-direction: column;
        gap: var(--space-md);

        padding: var(--space-md);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-md);

        background: var(--color-dark-level-1);
        transition: border-color var(--transition-fast);

        &.primary {
            border-color: var(--accent);
        }
    }

    .entryHeader {
        display: flex;
        gap: var(--space-sm);
        align-items: center;
        justify-content: space-between;
    }

    .primarySelector {
        cursor: pointer;

        display: inline-flex;
        gap: var(--space-xs);
        align-items: center;

        padding: var(--space-2xs) var(--space-sm);
        border: 1px solid var(--border-color-1);
        border-radius: var(--radius-sm);

        font-size: var(--text-xs);
        font-weight: var(--weight-medium);
        color: var(--color-text-muted);

        background: var(--color-dark-level-2);
        transition:
            background var(--transition-fast),
            border-color var(--transition-fast),
            color var(--transition-fast);

        &:hover {
            border-color: var(--border-color-1-hover);
            color: var(--color-text);
        }

        &.selected {
            border-color: var(--accent);
            color: var(--accent-foreground);
            background: var(--accent-soft);
        }
    }

    .keyTag {
        display: inline-flex;
        align-items: center;
        justify-content: center;

        padding: 0 var(--space-xs);
        border-radius: var(--radius-xs);

        font-family: var(--font-mono);
        font-size: 0.7rem;
        font-weight: var(--weight-semibold);
        color: var(--color-text);

        background: var(--color-dark-level-base);
    }

    .recommendedBadge {
        padding: var(--space-2xs) var(--space-xs);
        border-radius: var(--radius-xs);

        font-size: 0.7rem;
        font-weight: var(--weight-medium);
        color: var(--color-success);

        background: var(--color-success-bg);
    }

    .primaryBadge {
        padding: 1px var(--space-xs);
        border-radius: var(--radius-xs);

        font-size: 0.7rem;
        font-weight: var(--weight-semibold);
        color: var(--accent-contrast);

        background: var(--accent);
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

    .left {
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);
    }

    .mediaMeta {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-xs);
        align-items: center;
    }

    .metaChip {
        display: inline-flex;
        align-items: center;

        padding: var(--space-2xs) var(--space-xs);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-xs);

        font-family: var(--font-mono);
        font-size: 0.7rem;
        font-variant-numeric: tabular-nums;
        color: var(--color-text-muted);

        background: var(--color-dark-level-base);

        &.highlight {
            border-color: var(--color-success);
            color: var(--color-success);
            background: var(--color-success-bg);
        }
    }

    .right {
        display: flex;
        flex-direction: column;
        gap: var(--space-2xs);
    }

    .unchangedSection {
        margin-top: var(--space-xs);
        padding-top: var(--space-xs);
        border-top: 1px dashed var(--divider-color);
    }

    .row {
        display: grid;
        grid-template-columns: 110px 1fr auto;
        gap: var(--space-sm);
        align-items: center;

        padding: var(--space-xs) var(--space-xs);
        border-bottom: 1px solid var(--divider-color);
        border-radius: var(--radius-xs);

        font-size: var(--text-xs);

        &:last-child {
            border-bottom: none;
        }

        &.conflicting {
            background: var(--color-warning-bg);
        }

        &.unchanged {
            grid-template-columns: 110px 1fr;
            opacity: 0.75;
        }

        .label {
            font-weight: var(--weight-medium);
            color: var(--color-text-muted);
        }

        .value {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .disabled {
            pointer-events: none;
            opacity: 0.35;
            transition: opacity var(--transition-fast);
        }
    }

    .attributesToKeepInSidebar {
        display: grid;
        gap: var(--space-xs);
        width: 280px;
        padding: var(--space-xs);

        .row {
            grid-template-columns: 100px 1fr;

            &.tagsRow {
                align-items: start;
            }
        }

        .tagList {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-2xs);
        }

        .muted {
            color: var(--color-text-subtle);
        }
    }

    .unchangedToggleBar {
        display: flex;
        justify-content: center;
    }

    .unchangedToggle {
        cursor: pointer;

        display: inline-flex;
        gap: var(--space-xs);
        align-items: center;

        padding: var(--space-xs) var(--space-md);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-pill);

        font-size: var(--text-xs);
        color: var(--color-text-muted);

        background: var(--color-dark-level-1);
        transition:
            background var(--transition-fast),
            color var(--transition-fast);

        &:hover {
            color: var(--color-text);
            background: var(--color-dark-level-2);
        }
    }

    .comparePanel {
        display: flex;
        flex-direction: column;
        gap: var(--space-sm);
        min-width: min(760px, 72vw);
    }

    .compareBar {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-sm);
        align-items: center;
        justify-content: space-between;
    }

    .compareSideBtn {
        cursor: pointer;

        display: inline-flex;
        gap: var(--space-xs);
        align-items: center;

        padding: var(--space-xs) var(--space-sm);
        border: 1px solid var(--border-color-1);
        border-radius: var(--radius-sm);

        font-size: var(--text-xs);
        color: var(--color-text-muted);

        background: var(--color-dark-level-1);

        &.selected {
            border-color: var(--accent);
            color: var(--color-text);
            background: var(--accent-soft);
        }
    }

    .compareStage {
        position: relative;

        overflow: hidden;

        width: 100%;
        height: 440px;
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-md);

        background: var(--color-lowest);
    }
</style>
