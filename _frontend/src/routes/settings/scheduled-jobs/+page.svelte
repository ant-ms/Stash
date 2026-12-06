<script lang="ts">
    import Button from "$components/elements/Button.svelte"
    import SettingsPageContent from "$components/Layouts/SettingsPageContent.svelte"
    import query from "$lib/client/call"

    import type { PageData } from "./$types"
    import JobCard from "./JobCard.svelte"
    import ScheduledJobCard from "./ScheduledJobCard.svelte"

    let { data }: { data: PageData } = $props()
</script>

<SettingsPageContent title="Scheduled Jobs">
    <main>
        <ScheduledJobCard
            title="Rebuild Symlinks"
            icon="mdiLinkVariant"
            jobName="rebuildSymlinks"
            initialEnabled={data.rebuildSymlinks.enabled}
            initialCron={data.rebuildSymlinks.cronExpression}
        />

        <ScheduledJobCard
            title="Smart Tag Syncs"
            icon="mdiCloudDownload"
            jobName="triggerSmartTagSyncs"
            initialEnabled={data.triggerSmartTagSyncs.enabled}
            initialCron={data.triggerSmartTagSyncs.cronExpression}
        />

        <JobCard
            title="Automatic Tag Suggestions"
            icon="mdiTagMultiple"
            itemsAwaitingProcessing={data.aiTagMatching.idsStillUnprocessed}
            countProcessed={data.aiTagMatching.countProcessed}
            countScheduled={data.aiTagMatching.countScheduled}
            countApplicable={data.aiTagMatching.countApplicable}
            onCreate={async itemsToProcess => {
                for (const { id } of itemsToProcess) {
                    await query("createJob", {
                        name: "attemptManualTagging",
                        data: JSON.stringify({ id }),
                        priority: -10
                    })
                }
            }}
        />

        <JobCard
            title="Gather Perceived Loudness"
            icon="mdiVolumeHigh"
            itemsAwaitingProcessing={data.gatherPerceivedLoudness
                .idsStillUnprocessed}
            countProcessed={data.gatherPerceivedLoudness.countProcessed}
            countScheduled={data.gatherPerceivedLoudness.countScheduled}
            countApplicable={data.gatherPerceivedLoudness.countApplicable}
            onCreate={async idsToProcess => {
                for (const { id } of idsToProcess) {
                    await query("createJob", {
                        name: "gatherPerceivedLoudness",
                        data: JSON.stringify({ id }),
                        priority: -10
                    })
                }
            }}
        />

        <JobCard
            title="Create Media Thumbnail"
            icon="mdiImage"
            itemsAwaitingProcessing={data.createMediaThumbnail
                .idsStillUnprocessed}
            countProcessed={Promise.all([
                data.createMediaThumbnail.countApplicable,
                data.createMediaThumbnail.countScheduled
            ]).then(
                ([countApplicable, countScheduled]) =>
                    countApplicable - countScheduled
            )}
            countScheduled={data.createMediaThumbnail.countScheduled}
            countApplicable={data.createMediaThumbnail.countApplicable}
            onCreate={async idsToProcess => {
                for (const id of idsToProcess) {
                    await query("createJob", {
                        name: "createMediaThumbnail",
                        data: JSON.stringify({ id }),
                        priority: -10
                    })
                }
            }}
        />

        <JobCard
            title="Update Media Metadata"
            icon="mdiFileDocumentEdit"
            itemsAwaitingProcessing={data.updateMediaMetadataFromFile
                .idsStillUnprocessed}
            countProcessed={data.updateMediaMetadataFromFile.countProcessed}
            countScheduled={data.updateMediaMetadataFromFile.countScheduled}
            countApplicable={data.updateMediaMetadataFromFile.countApplicable}
            onCreate={async idsToProcess => {
                for (const { id } of idsToProcess) {
                    await query("createJob", {
                        name: "updateMediaMetadataFromFile",
                        data: JSON.stringify({ id, initial: true }),
                        priority: -10
                    })
                }
            }}
        />

        <!-- <span>Regenerate all media Data</span>
        <Button
            card
            noMargin
            icon="mdiPlay"
            onclick={async () => {
                await query("createJob", {
                    name: "regenerateAllMediaData",
                    data: JSON.stringify({}),
                    priority: -10
                })
            }}
        >
            Process remaining
        </Button> -->
    </main>
</SettingsPageContent>

<style lang="scss">
    main {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 360px), 1fr));
        gap: var(--space-lg);
    }
</style>
