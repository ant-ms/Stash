<script lang="ts">
    import Button from "$components/elements/Button.svelte"
    import Icon from "$components/elements/Icon.svelte"
    import Toggle from "$components/elements/Toggle.svelte"
    import query from "$lib/client/call"
    import { type IconName } from "$lib/possibleIcons.svelte"

    let {
        title,
        icon,
        jobName,
        initialEnabled,
        initialCron,
        onRun
    }: {
        title: string
        icon: IconName
        jobName: string
        initialEnabled: boolean
        initialCron: string
        onRun?: () => Promise<void>
    } = $props()

    let enabled = $state(initialEnabled)
    let cronExpression = $state(initialCron)
    let running = $state(false)

    async function saveEnabled(value: boolean) {
        await query("updateScheduledJob", { name: jobName, enabled: value })
    }

    async function saveCron() {
        await query("updateScheduledJob", {
            name: jobName,
            cronExpression
        })
    }

    async function runNow() {
        running = true
        try {
            if (onRun) {
                await onRun()
            } else {
                await query("createJob", {
                    name: jobName,
                    data: "{}",
                    priority: 0
                })
            }
        } finally {
            running = false
        }
    }
</script>

<main>
    <div class="header">
        <Icon name={icon} />
        <b>{title}</b>
    </div>

    <div class="row">
        <span>Enabled</span>
        <Toggle bind:state={enabled} toggle={saveEnabled} />
    </div>

    <div class="row">
        <span>Cron schedule</span>
        <input
            type="text"
            bind:value={cronExpression}
            onblur={saveCron}
            placeholder="e.g. 0 * * * *"
            disabled={!enabled}
        />
    </div>

    <div class="footer">
        <Button
            card
            noMargin
            icon="mdiPlay"
            onclick={runNow}
            disabled={running}
        >
            Run now
        </Button>
    </div>
</main>

<style lang="scss">
    main {
        display: flex;
        flex-direction: column;
        gap: var(--space-md);

        padding: var(--space-lg);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-lg);

        background: var(--color-dark-level-1);
        box-shadow: var(--shadow-xs);

        .header {
            display: flex;
            gap: var(--space-sm);
            align-items: center;

            padding-bottom: var(--space-sm);
            border-bottom: 1px solid var(--divider-color);

            font-size: var(--text-md);

            b {
                font-weight: var(--weight-semibold);
            }
        }

        .row {
            display: flex;
            gap: var(--space-sm);
            align-items: center;

            span {
                flex-grow: 1;
                font-size: var(--text-sm);
                color: var(--color-text-muted);
            }

            input {
                width: 10.5rem;
                padding: var(--space-xs) var(--space-sm);
                border: 1px solid var(--border-color-1);
                border-radius: var(--radius-sm);

                font-family: var(--font-mono);
                font-size: var(--text-xs);
                color: inherit;

                background: var(--color-dark-level-lower);

                &:disabled {
                    opacity: 0.45;
                }
            }
        }

        .footer {
            display: flex;
            gap: var(--space-sm);
            align-items: center;
            justify-content: flex-end;

            margin-top: auto;
            padding-top: var(--space-xs);
        }
    }
</style>
