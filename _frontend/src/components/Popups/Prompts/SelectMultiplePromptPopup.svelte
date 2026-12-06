<script lang="ts">
    import PromptFramework from "./_PromptFramework.svelte"

    interface Props {
        question: string
        options: { value: string; name: string }[]
        selected: string[]
        onresult: (value: string[] | null) => void
    }

    let {
        question,
        options,
        selected = $bindable(),
        onresult
    }: Props = $props()
</script>

<PromptFramework
    oncancel={() => onresult(null)}
    onok={() => onresult(selected)}
>
    <span>{question}:</span>

    <section>
        {#each options as { value, name }}
            <label>
                <input type="checkbox" {value} bind:group={selected} />
                {name}
            </label>
        {/each}
    </section>
</PromptFramework>

<style lang="scss">
    span {
        display: block;

        margin-bottom: var(--space-sm);

        font-size: var(--text-sm);
        font-weight: var(--weight-medium);
        color: var(--color-text-muted);
    }

    section {
        overflow-y: auto;
        display: grid;
        gap: var(--space-xs);

        min-width: 300px;
        max-height: 500px;
        padding-top: var(--space-xs);
    }

    label {
        cursor: pointer;

        display: flex;
        gap: var(--space-sm);
        align-items: center;

        padding: var(--space-xs) var(--space-sm);
        border-radius: var(--radius-sm);

        transition: background var(--transition-fast);

        &:hover {
            background: var(--color-dark-level-1-hover);
        }
    }

    input[type="checkbox"] {
        width: 16px;
        height: 16px;
        border: 1px solid var(--border-color-1);
        border-radius: var(--radius-xs);

        background: var(--color-dark-level-1);

        transition:
            background var(--transition-fast),
            border-color var(--transition-fast);

        &:checked {
            border-color: var(--accent-foreground);
            background-color: var(--accent);
        }

        &:focus-visible {
            box-shadow: var(--focus-ring);
        }
    }
</style>
