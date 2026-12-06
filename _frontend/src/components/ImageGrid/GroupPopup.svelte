<script lang="ts">
    import { fade, scale } from "svelte/transition"

    let { onclose, startX, endX, children } = $props()
</script>

<div
    class="wrapper"
    transition:fade={{ duration: 120 }}
    style="left: {startX - 16}px; width: {endX - startX - 24}px"
>
    <main
        transition:scale={{ start: 0.97, duration: 150 }}
        oncontextmenu={e => {
            e.preventDefault()
            onclose()
        }}
    >
        {@render children()}
    </main>
</div>

<style lang="scss">
    .wrapper {
        position: fixed;
        z-index: 20;
        top: 0;
        bottom: 0;

        display: flex;

        padding: var(--space-xl);

        main {
            overflow-y: auto;
            flex-grow: 1;

            padding: var(--space-lg);
            border: 1px solid var(--border-color-1);
            border-radius: var(--radius-xl);

            background: var(--color-dark-level-base);
            box-shadow: var(--shadow-lg);
        }
    }
</style>
