<script lang="ts">
    import Button from "$components/elements/Button.svelte"
    import RangeSlider from "$components/elements/RangeSlider.svelte"
    import Select from "$components/elements/Select.svelte"
    import { refreshFilters } from "$lib/client/QuickSwitchHelpers/filters.svelte"
    import { SUBJECT_TYPES } from "$lib/constants"
    import { layout } from "$lib/context"
    import { mediaController } from "$lib/controllers/MediaController.svelte"
    import vars from "$lib/vars.svelte"

    import { sortingMethods } from "../../types"

    const durationMarks = [
        { value: 0, label: "0" },
        { value: 1, label: "1m" },
        { value: 3, label: "3m" },
        { value: 7, label: "7m" },
        { value: 15, label: "15m" },
        { value: 30, label: "30m" },
        { value: 60, label: "60+" }
    ]

    const update = () => {
        refreshFilters()
    }
</script>

<div class="filter-bar" class:mobile={layout.current == "mobile"}>
    <div class="group">
        <RangeSlider
            marks={durationMarks}
            min={mediaController.filters.durationMin}
            max={mediaController.filters.durationMax}
            onchange={(min, max) => {
                mediaController.filters.durationMin = min
                mediaController.filters.durationMax = max
                update()
            }}
        />
        <Select
            value={mediaController.filters.activeSortingMethod}
            options={sortingMethods.map((s, i) => ({
                value: i,
                name: s.title,
                icon: s.icon
            }))}
            onchange={v => {
                if (
                    v == mediaController.filters.activeSortingMethod &&
                    sortingMethods[v].id == "Random"
                ) {
                    mediaController.filters.seed = Math.random()
                } else {
                    mediaController.filters.activeSortingMethod = v
                }
                update()
            }}
            width={180}
        />
    </div>

    <div class="group">
        <Select
            value={mediaController.filters.minResolution}
            prefix="Res"
            options={[
                { value: null, name: "Any", icon: "mdiAllInclusive" },
                { value: 720, name: "720p+", icon: "mdiStandardDefinition" },
                { value: 1080, name: "1080p+", icon: "mdiHighDefinition" },
                { value: 2160, name: "4K+", icon: "mdiVideo4kBox" }
            ]}
            onchange={v => {
                mediaController.filters.minResolution = v
                update()
            }}
            width={120}
        />
        <Select
            value={mediaController.filters.specialFilterAttribute}
            prefix="Subject"
            options={SUBJECT_TYPES.map(s => ({
                value: s.value,
                name: s.value || "Any",
                icon: s.icon
            }))}
            onchange={v => {
                mediaController.filters.specialFilterAttribute = v
                update()
            }}
            width={130}
        />
        <Select
            value={mediaController.filters.orientation}
            prefix="Format"
            options={[
                { value: "both", name: "Any", icon: "mdiAllInclusive" },
                {
                    value: "vertical",
                    name: "Vertical",
                    icon: "mdiCropPortrait"
                },
                {
                    value: "horizontal",
                    name: "Horizontal",
                    icon: "mdiCropLandscape"
                }
            ]}
            onchange={v => {
                mediaController.filters.orientation = v
                update()
            }}
            width={130}
        />
        <Select
            value={mediaController.filters.countOfTags}
            prefix="Tags"
            options={[
                { value: -1, name: "Any", icon: "mdiAllInclusive" },
                { value: 0, name: "0", icon: "mdiNumeric0" },
                { value: 1, name: "1", icon: "mdiNumeric1" },
                { value: 2, name: "2", icon: "mdiNumeric2" },
                { value: 3, name: "3", icon: "mdiNumeric3" }
            ]}
            onchange={v => {
                mediaController.filters.countOfTags = v
                update()
            }}
            width={110}
        />
    </div>

    <div class="group toggles">
        <Button
            icon={vars.layout.viewMode == "collections"
                ? "mdiFolderMultipleImage"
                : "mdiViewGridOutline"}
            active={vars.layout.viewMode == "collections"}
            onclick={() => {
                vars.layout.viewMode =
                    vars.layout.viewMode == "collections"
                        ? "grid"
                        : "collections"
            }}
            title={vars.layout.viewMode == "collections"
                ? "Exit Collections view"
                : "Collections view"}
            card
            noMargin
        />
        <Button
            icon={mediaController.filters.favouritesOnly
                ? "mdiStar"
                : "mdiStarOutline"}
            active={mediaController.filters.favouritesOnly}
            onclick={() => {
                mediaController.filters.favouritesOnly =
                    !mediaController.filters.favouritesOnly
                update()
            }}
            title="Favourites Only"
            card
            noMargin
        />
        <Button
            icon={mediaController.filters.traverse
                ? "mdiGraph"
                : "mdiGraphOutline"}
            active={mediaController.filters.traverse}
            onclick={() => {
                mediaController.filters.traverse =
                    !mediaController.filters.traverse
                update()
            }}
            title="Traverse"
            card
            noMargin
        />
        <Button
            icon={mediaController.filters.includeTaggedTags
                ? "mdiTagMultiple"
                : "mdiTag"}
            active={mediaController.filters.includeTaggedTags}
            onclick={() => {
                mediaController.filters.includeTaggedTags =
                    !mediaController.filters.includeTaggedTags
                update()
            }}
            title="Include Tagged Tags"
            card
            noMargin
        />
    </div>
</div>

<style lang="scss">
    .filter-bar {
        position: sticky;
        z-index: 10;
        top: 0;

        display: flex;
        flex-wrap: wrap;
        gap: var(--space-md);
        align-items: center;
        justify-content: space-between;

        margin-top: calc(var(--space-lg) * -1);
        margin-right: calc(var(--space-lg) * -1);
        margin-bottom: var(--space-lg);
        margin-left: calc(var(--space-lg) * -1);
        padding: var(--space-sm) var(--space-lg);
        border-bottom: 1px solid var(--divider-color);

        background: var(--surface-glass);
        backdrop-filter: blur(12px);
        box-shadow: var(--shadow-xs);

        transition:
            background var(--transition-fast),
            border-color var(--transition-fast);

        .group {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-sm);
            align-items: center;
        }

        .group.toggles {
            gap: var(--space-xs);
        }

        &.mobile {
            position: relative;
            top: unset;

            flex-direction: column;
            gap: var(--space-xl);
            align-items: stretch;

            margin: 0;
            padding: var(--space-sm) 0;
            border: none;
            border-radius: 0;

            background: transparent;
            backdrop-filter: none;
            box-shadow: none;

            .group {
                display: flex;
                flex-direction: column;
                gap: var(--space-md);
                align-items: stretch;

                width: 100%;

                /* stylelint-disable-next-line selector-pseudo-class-no-unknown */

                :global(main) {
                    width: 100% !important;
                }
            }

            .group.toggles {
                flex-direction: row;
                justify-content: space-around;
            }
        }
    }
</style>
