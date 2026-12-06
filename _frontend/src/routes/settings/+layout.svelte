<script lang="ts">
    import { goto } from "$app/navigation"
    import Button from "$components/elements/Button.svelte"
    import MobileBottomBar from "$components/MobileBottomBar.svelte"
    import SidebarSection from "$components/SidebarSection.svelte"
    import { layout } from "$lib/context.js"
    import varsSvelte from "$lib/vars.svelte.js"

    let { children, data } = $props()
</script>

<main class:mobile={layout.current == "mobile"}>
    <section class="sidebar">
        {#if layout.current != "mobile"}
            <div
                class="sidebar-top"
                style:justify-content={varsSvelte.layout.isElectron
                    ? "flex-end"
                    : "flex-start"}
            >
                <Button icon="mdiArrowLeft" onclick={() => goto("/")}
                    >Library</Button
                >
            </div>
        {/if}

        <SidebarSection title="Personal">
            <Button icon="mdiToggleSwitch" href="/settings/general"
                >General</Button
            >
        </SidebarSection>

        <SidebarSection title="Content">
            <Button icon="mdiRhombusSplit" href="/settings/clusters">
                Clusters
            </Button>
            <Button icon="mdiTagMultiple" href="/settings/tags">Tags</Button>
            <Button icon="mdiVectorPolyline" href="/settings/icons"
                >Custom Icons</Button
            >
        </SidebarSection>

        <SidebarSection title="Administration">
            <Button icon="mdiSync" href="/settings/jobs">Jobs</Button>
            <Button icon="mdiTimelapse" href="/settings/scheduled-jobs"
                >Scheduled Jobs</Button
            >
            <Button icon="mdiPassport" href="/settings/credentials">
                Credentials
            </Button>
        </SidebarSection>

        <SidebarSection title="Integrations">
            <Button icon="mdiTransmissionTower" href="/settings/transmission">
                Transmission
            </Button>
            <Button icon="mdiWeb" href="/settings/media-sources">
                Media Sources
            </Button>
        </SidebarSection>

        <SidebarSection title="Tasks">
            <Button
                icon="mdiFileFind"
                href="/settings/orphaned"
                count={data.unimported_count}
            >
                Orphaned Files
            </Button>
            <Button
                icon="mdiContentDuplicate"
                href="/settings/duplicates"
                count={data.duplicates_count}
            >
                Duplicates
            </Button>
            <Button
                icon="mdiTrashCanOutline"
                href="/settings/trash-bin"
                count={data.trash_count}
            >
                Trash Bin
            </Button>
        </SidebarSection>

        <div class="divider"></div>

        <div class="sidebar-footer">
            <Button icon="mdiChartBar" href="/settings/statistics"
                >Statistics</Button
            >
            <Button icon="mdiInformationOutline" href="/settings/about"
                >About</Button
            >
        </div>
    </section>

    <div class="content">
        {@render children()}
    </div>

    {#if layout.current == "mobile"}
        <div class="mobileBottomBar">
            <MobileBottomBar />
        </div>
    {/if}
</main>

<style lang="scss">
    main {
        display: grid;
        grid-template-columns: 248px 1fr;
        height: 100vh;
        height: 100dvh;

        .sidebar {
            overflow-y: auto;
            display: flex;
            flex-direction: column;

            padding: var(--space-sm) 0;
            border-right: 1px solid var(--divider-color);

            background: var(--color-dark-level-lower);

            .sidebar-top {
                display: flex;

                margin-bottom: var(--space-sm);
                padding: 0 var(--space-xs) var(--space-sm);
                border-bottom: 1px solid var(--divider-color);

                -webkit-app-region: drag;
            }

            .divider {
                flex-grow: 1;
            }

            .sidebar-footer {
                display: flex;
                flex-direction: column;
                gap: var(--space-2xs);

                margin-top: var(--space-sm);
                padding-top: var(--space-sm);
                border-top: 1px solid var(--divider-color);
            }
        }

        .content {
            overflow: hidden;
            flex-grow: 1;
            min-width: 0;
            background: var(--color-dark-level-base);
        }

        &.mobile {
            grid-template-columns: 1fr;
            grid-template-rows: auto 1fr;

            .sidebar {
                overflow-x: auto;
                overflow-y: hidden;
                flex-direction: row;
                gap: var(--space-xs);
                align-items: center;

                padding: var(--space-xs) var(--space-sm);
                border-right: none;
                border-bottom: 1px solid var(--divider-color);

                :global(.sidebar-section),
                .sidebar-footer {
                    display: contents;
                }

                :global(.section-title),
                .divider {
                    display: none;
                }

                :global(a) {
                    flex-shrink: 0;
                    margin: 0 !important;
                }
            }

            .content {
                height: 100%;
            }
        }
    }
</style>
