<script lang="ts">
    type Props = {
        marks: { value: number; label: string }[]
        min?: number
        max?: number
        onchange?: (min: number, max: number) => void
    }

    let {
        marks,
        min = 0,
        max = marks[marks.length - 1].value,
        onchange = () => {}
    }: Props = $props()

    let track: HTMLElement
    let dragging: "min" | "max" | null = $state(null)
    let wasOverlappingAtStart = false

    // Local state used during drag — syncs from props when idle
    let localMin = $state(min)
    let localMax = $state(max)

    $effect(() => {
        if (!dragging) {
            localMin = min
            localMax = max
        }
    })

    const getClosestValueIndex = (val: number) => {
        const exact = marks.findIndex(m => m.value === val)
        if (exact !== -1) return exact
        let bestIdx = 0
        let bestDist = Infinity
        for (let i = 0; i < marks.length; i++) {
            const dist = Math.abs(marks[i].value - val)
            if (dist < bestDist) {
                bestDist = dist
                bestIdx = i
            }
        }
        return bestIdx
    }

    const getMinIndex = () => getClosestValueIndex(localMin)
    const getMaxIndex = () => getClosestValueIndex(localMax)

    const getClosestMarkIndex = (clientX: number) => {
        if (!track) return 0
        const rect = track.getBoundingClientRect()
        if (rect.width <= 0) return 0
        const ratio = Math.max(
            0,
            Math.min(1, (clientX - rect.left) / rect.width)
        )
        const index = Math.round(ratio * (marks.length - 1))
        return index
    }

    const onpointerdown = (e: PointerEvent, handle: "min" | "max") => {
        e.preventDefault()
        e.stopPropagation()
        dragging = handle
        wasOverlappingAtStart = getMinIndex() === getMaxIndex()
        try {
            ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
        } catch {
            // Synthetic pointer events may not have an active pointerId
        }
    }

    const ontrackpointerdown = (e: PointerEvent) => {
        if (dragging) return
        e.preventDefault()
        const index = getClosestMarkIndex(e.clientX)
        const minIdx = getMinIndex()
        const maxIdx = getMaxIndex()

        const distToMin = Math.abs(index - minIdx)
        const distToMax = Math.abs(index - maxIdx)

        let handle: "min" | "max"
        if (minIdx === maxIdx) {
            handle = index < minIdx ? "min" : "max"
        } else if (distToMin <= distToMax) {
            handle = "min"
        } else {
            handle = "max"
        }

        dragging = handle
        wasOverlappingAtStart = false
        if (handle === "min") {
            localMin = marks[Math.min(index, maxIdx)].value
        } else {
            localMax = marks[Math.max(index, minIdx)].value
        }
    }

    const onpointermove = (e: PointerEvent) => {
        if (!dragging) return
        const index = getClosestMarkIndex(e.clientX)
        const minIdx = getMinIndex()
        const maxIdx = getMaxIndex()

        // When both handles started overlapping, auto-switch based on drag direction
        if (wasOverlappingAtStart && minIdx === maxIdx) {
            if (index < minIdx) {
                dragging = "min"
                wasOverlappingAtStart = false
            } else if (index > maxIdx) {
                dragging = "max"
                wasOverlappingAtStart = false
            }
        }

        if (dragging === "min") {
            const clampedIndex = Math.min(index, maxIdx)
            localMin = marks[clampedIndex].value
        } else {
            const clampedIndex = Math.max(index, minIdx)
            localMax = marks[clampedIndex].value
        }
    }

    const onpointerup = () => {
        if (dragging) {
            dragging = null
            wasOverlappingAtStart = false
            onchange(localMin, localMax)
        }
    }

    const onpointercancel = () => {
        if (dragging) {
            dragging = null
            wasOverlappingAtStart = false
            localMin = min
            localMax = max
        }
    }

    const onkeydown = (e: KeyboardEvent, handle: "min" | "max") => {
        const minIdx = getMinIndex()
        const maxIdx = getMaxIndex()
        let nextIdx = handle === "min" ? minIdx : maxIdx

        if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            nextIdx -= 1
        } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            nextIdx += 1
        } else if (e.key === "Home") {
            nextIdx = 0
        } else if (e.key === "End") {
            nextIdx = marks.length - 1
        } else {
            return
        }

        e.preventDefault()
        if (handle === "min") {
            const clamped = Math.max(0, Math.min(nextIdx, maxIdx))
            localMin = marks[clamped].value
        } else {
            const clamped = Math.min(marks.length - 1, Math.max(nextIdx, minIdx))
            localMax = marks[clamped].value
        }
        onchange(localMin, localMax)
    }

    const getPercent = (index: number) => {
        return (index / (marks.length - 1)) * 100
    }

    const minPercent = $derived(getPercent(getMinIndex()))
    const maxPercent = $derived(getPercent(getMaxIndex()))
</script>

<svelte:window {onpointermove} {onpointerup} {onpointercancel} />

<div class="range-slider">
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="track" bind:this={track} onpointerdown={ontrackpointerdown}>
        <div class="track-bg"></div>
        <div
            class="track-fill"
            style:left="{minPercent}%"
            style:width="{maxPercent - minPercent}%"
        ></div>

        <!-- Min thumb -->
        <div
            class="thumb"
            class:active={dragging === "min"}
            style:left="{minPercent}%"
            onpointerdown={e => onpointerdown(e, "min")}
            onkeydown={e => onkeydown(e, "min")}
            role="slider"
            aria-label="Minimum duration"
            tabindex="0"
            aria-valuemin={marks[0].value}
            aria-valuemax={localMax}
            aria-valuenow={localMin}
        ></div>

        <!-- Max thumb -->
        <div
            class="thumb"
            class:active={dragging === "max"}
            style:left="{maxPercent}%"
            onpointerdown={e => onpointerdown(e, "max")}
            onkeydown={e => onkeydown(e, "max")}
            role="slider"
            aria-label="Maximum duration"
            tabindex="0"
            aria-valuemin={localMin}
            aria-valuemax={marks[marks.length - 1].value}
            aria-valuenow={localMax}
        ></div>
    </div>

    <div class="marks">
        {#each marks as mark, i}
            <span
                class="mark"
                class:active={i >= getMinIndex() && i <= getMaxIndex()}
                style:left="{getPercent(i)}%"
            >
                {mark.label}
            </span>
        {/each}
    </div>
</div>

<style lang="scss">
    .range-slider {
        user-select: none;

        position: relative;

        width: 180px;
        padding: var(--space-xs) var(--space-sm);

        -webkit-app-region: no-drag;
    }

    .track {
        position: relative;
        display: flex;
        align-items: center;
        height: 18px;
    }

    .track-bg {
        position: absolute;
        right: 0;
        left: 0;

        height: 4px;
        border-radius: var(--radius-pill);

        background: var(--border-color-base);
    }

    .track-fill {
        position: absolute;

        height: 4px;
        border-radius: var(--radius-pill);

        background: var(--accent);
    }

    .thumb {
        touch-action: none;
        cursor: grab;

        position: absolute;
        transform: translateX(-50%);

        width: 14px;
        height: 14px;
        border: 2px solid var(--accent);
        border-radius: var(--radius-pill);

        background: var(--color-dark-level-base);
        box-shadow: var(--shadow-xs);
        outline: none;

        transition:
            border-color var(--transition-fast),
            box-shadow var(--transition-fast),
            transform var(--duration-fast) var(--ease-spring);

        &:hover,
        &.active {
            transform: translateX(-50%) scale(1.18);
            border-color: var(--accent-hover);
            box-shadow: var(--shadow-sm);
        }

        &:focus-visible {
            border-color: var(--accent-hover);
            box-shadow: var(--focus-ring);
        }

        &.active {
            cursor: grabbing;
        }
    }

    .marks {
        position: relative;
        height: 16px;
        margin-top: var(--space-2xs);

        .mark {
            position: absolute;
            transform: translateX(-50%);

            font-size: 10px;
            font-weight: var(--weight-medium);
            color: var(--color-text-subtle);

            transition: color var(--transition-fast);

            &.active {
                color: var(--color-text-muted);
            }
        }
    }
</style>
