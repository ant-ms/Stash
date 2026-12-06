<script lang="ts">
    import PromptFramework from "./_PromptFramework.svelte"

    interface Props {
        question: string
        options: string[]
        value: string
        onresult: (value: string | null) => void
    }

    let { question, options, value = $bindable(), onresult }: Props = $props()
</script>

<PromptFramework oncancel={() => onresult(null)} onok={() => onresult(value)}>
    <label>
        <span>{question}:</span>
        <select bind:value>
            {#each options as option}
                <option value={option}>{option}</option>
            {/each}
        </select>
    </label>
</PromptFramework>

<style lang="scss">
    label {
        display: grid;
        gap: var(--space-sm);
        min-width: 300px;

        span {
            font-size: var(--text-sm);
            font-weight: var(--weight-medium);
            color: var(--color-text-muted);
        }

        select {
            padding: var(--space-sm) var(--space-md);
            border: 1px solid var(--border-color-1);
            border-radius: var(--radius-md);
            background: var(--color-dark-level-1);

            &:focus-visible {
                box-shadow: var(--focus-ring);
            }
        }
    }
</style>
