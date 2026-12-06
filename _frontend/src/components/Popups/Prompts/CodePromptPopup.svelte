<script lang="ts">
    import PromptFramework from "./_PromptFramework.svelte"

    interface Props {
        text: string
        onresult: (result: boolean) => void
    }

    let { text, onresult }: Props = $props()
</script>

<PromptFramework oncancel={() => onresult(false)} onok={() => onresult(true)}>
    <pre><code>{text}</code></pre>
</PromptFramework>

<style lang="scss">
    pre {
        overflow: auto;

        max-width: 75vw;
        max-height: 60vh;
        margin: 0;
        padding: var(--space-md);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-md);

        font-family: var(--font-mono);
        font-size: var(--text-sm);
        line-height: var(--leading-normal);

        background: var(--color-dark-level-1);
    }
</style>
