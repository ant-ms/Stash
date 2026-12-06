<script lang="ts">
    type Section = {
        count: number
        color?: string
    }

    let { sections = [] as Section[], total } = $props<{
        sections?: Section[]
        total?: number
    }>()

    const computedTotal = $derived(
        total ??
            sections.reduce(
                (sum: number, s: Section) => sum + Math.max(0, s.count || 0),
                0
            )
    )

    const normalized = $derived(
        (() => {
            const parts = sections.map((s: Section) => ({
                count: Math.max(0, s.count || 0),
                color: s.color
            }))
            return parts.map((p: Section) => ({
                ...p,
                pct: (p.count * 100) / (computedTotal || 1)
            }))
        })()
    )
</script>

<div class="segmented-progress">
    {#if normalized.length === 0}
        <div class="track empty"></div>
    {:else}
        <div class="track">
            {#each normalized as seg, i}
                <div
                    class="seg"
                    style={`width:${seg.pct}%; background:${seg.color ?? "var(--accent)"};`}
                ></div>
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">
    .segmented-progress {

        .track {
            overflow: hidden;
            display: flex;
            flex-direction: row;
            gap: var(--space-2xs);
            align-items: center;

            height: 10px;
            border: 1px solid var(--border-color-base);
            border-radius: var(--radius-pill);

            background: var(--color-dark-level-2);
        }

        .seg {
            height: 100%;
            border-radius: var(--radius-pill);
            transition: width var(--duration-slow) var(--ease-standard);
        }

        .empty {
            background: var(--color-dark-level-2);
            animation: pulse 1.6s var(--ease-standard) infinite;
        }
    }

    @keyframes pulse {

        0%,
        100% {
            opacity: 0.6;
        }

        50% {
            opacity: 1;
        }
    }
</style>
