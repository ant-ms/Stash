<script lang="ts">
    import Icon from "$components/elements/Icon.svelte"

    interface Props {
        key: string
        compact?: boolean
    }

    let { key, compact = false }: Props = $props()

    const iconOverwrites: any = {
        escape: "mdiKeyboardEsc",
        f1: "mdiKeyboardF1",
        f2: "mdiKeyboardF2",
        f3: "mdiKeyboardF3",
        f4: "mdiKeyboardF4",
        f5: "mdiKeyboardF5",
        f6: "mdiKeyboardF6",
        f7: "mdiKeyboardF7",
        f8: "mdiKeyboardF8",
        f9: "mdiKeyboardF9",
        f10: "mdiKeyboardF10",
        f11: "mdiKeyboardF11",
        f12: "mdiKeyboardF12",
        backspace: "mdiBackspaceOutline",
        tab: "mdiKeyboardTab",
        caps: "mdiKeyboardCaps",
        enter: "mdiKeyboardReturn",
        shift: "mdiAppleKeyboardShift",
        shiftR: "mdiAppleKeyboardShift",
        control: "mdiAppleKeyboardControl",
        option: "mdiAppleKeyboardOption",
        command: "mdiAppleKeyboardCommand",
        meta: "mdiAppleKeyboardCommand",
        space: "mdiKeyboardSpace",
        arrowLeft: "mdiArrowLeft",
        arrowUp: "mdiArrowUp",
        arrowDown: "mdiArrowDown",
        arrowRight: "mdiArrowRight"
    }
</script>

<main class:compact>
    {#if iconOverwrites[key]}
        <Icon name={iconOverwrites[key]} size={compact ? 0.55 : 0.7} />
    {:else}
        <span>{key}</span>
    {/if}
</main>

<style lang="scss">
    main {
        display: flex;
        align-items: center;
        justify-content: center;

        width: 1.75em;
        height: 1.75em;
        margin-left: var(--space-xs);
        border: 1px solid var(--border-color-1);
        border-radius: var(--radius-xs);

        font-family: var(--font-mono);
        font-size: var(--text-xs);
        font-weight: var(--weight-medium);
        color: var(--color-text);

        background: var(--color-dark-level-2);
        box-shadow: var(--shadow-xs);

        &.compact {
            width: 1.35em;
            height: 1.35em;
            margin-left: var(--space-2xs);
            border-radius: var(--radius-xs);
        }
    }
</style>
