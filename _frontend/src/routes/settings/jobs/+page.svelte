<script lang="ts">
    import { onMount } from "svelte"

    import { invalidateAll } from "$app/navigation"
    import Button from "$components/elements/Button.svelte"
    import Table from "$components/elements/Table.svelte"
    import SettingsPageContent from "$components/Layouts/SettingsPageContent.svelte"
    import query from "$lib/client/call.js"
    import Popup from "$reusables/Popup.svelte"

    let { data } = $props()

    const statusBadgeClass = {
        created: "status-created",
        running: "status-running",
        completed: "status-completed",
        failed: "status-failed",
        invalid: "status-invalid"
    } as const

    let jobDetails: null | (typeof data.jobs)[number] = $state(null)

    onMount(() => {
        // TODO
        const interval = setInterval(() => invalidateAll(), 1000)
        return () => clearInterval(interval)
    })
</script>

<SettingsPageContent title="Jobs">
    {#snippet headerActions()}
        <Button
            card
            icon="mdiDeleteAlert"
            onclick={async () => {
                await query("removeAllFailedJobs", {})
            }}
        >
            Remove all failed jobs
        </Button>
        <Button
            card
            icon="mdiSprayBottle"
            onclick={async () => {
                await query("removeAllCompletedJobs", {})
            }}
        >
            Remove all completed jobs
        </Button>
    {/snippet}

    <div class="table-scroll">
        <Table headers={["ID", "Name", "Status", ""]} data={data.jobs}>
            {#snippet children({ entry })}
                <td class="mono">{entry.id}</td>
                <td>{entry.name}</td>
                <td>
                    <span
                        class="status-badge {statusBadgeClass[
                            entry.status as keyof typeof statusBadgeClass
                        ] ?? ''}"
                    >
                        {entry.status}
                    </span>
                </td>
                <td class="actions-cell">
                    <Button
                        noMargin
                        icon="mdiInformation"
                        onclick={() => (jobDetails = entry)}
                    />
                </td>
            {/snippet}
        </Table>
    </div>
</SettingsPageContent>

{#if jobDetails}
    <Popup
        title="Job details for {jobDetails.id}"
        onclose={() => (jobDetails = null)}
    >
        <pre>{JSON.stringify(jobDetails, null, 2)
                .split("\n")
                .map(line =>
                    line.length > 120
                        ? line.replace(/(.{1,120})/g, "$1\n") // break into chunks
                        : line
                )
                .join("\n")}</pre>

        {#snippet actionsRight()}
            <Button
                card
                icon="mdiRefresh"
                onclick={async () => {
                    await query("setJobStatus", {
                        // @ts-ignore
                        id: jobDetails.id,
                        status: "created"
                    })
                    invalidateAll()
                }}
            >
                Retry
            </Button>
        {/snippet}
    </Popup>
{/if}

<style lang="scss">
    .table-scroll {
        overflow-x: auto;
    }

    .mono {
        font-family: var(--font-mono);
        font-size: var(--text-xs);
        color: var(--color-text-muted);
    }

    .status-badge {
        display: inline-flex;
        align-items: center;

        padding: var(--space-2xs) var(--space-sm);
        border-radius: var(--radius-pill);

        font-size: var(--text-xs);
        font-weight: var(--weight-medium);
        text-transform: capitalize;

        &.status-created {
            color: var(--color-warning);
            background: var(--color-warning-bg);
        }

        &.status-running {
            color: var(--accent-foreground);
            background: var(--accent-soft);
        }

        &.status-completed {
            color: var(--color-success);
            background: var(--color-success-bg);
        }

        &.status-failed,
        &.status-invalid {
            color: var(--color-danger);
            background: var(--color-danger-bg);
        }
    }

    .actions-cell {
        width: 1%;
        text-align: right;
    }

    pre {
        overflow: auto;

        margin: 0;
        padding: var(--space-md);
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-md);

        font-family: var(--font-mono);
        font-size: var(--text-xs);
        line-height: var(--leading-normal);

        background: var(--color-dark-level-lower);
    }
</style>
