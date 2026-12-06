<script lang="ts">
    import { fade } from "svelte/transition"

    import { page } from "$app/state"
    import Icon from "$components/elements/Icon.svelte"
    import imageRetry from "$lib/client/actions/imageRetry.svelte"
    import { setSpecialFilterAttribute } from "$lib/client/actions/mediaActions.svelte"
    import { SUBJECT_TYPES } from "$lib/constants"
    import {
        mediaController,
        type MediaType
    } from "$lib/controllers/MediaController.svelte"
    import vars from "$lib/vars.svelte"
    import varsSvelte from "$lib/vars.svelte"
    import IntersectionObserver from "$reusables/IntersectionObserver.svelte"

    interface Props {
        medium: MediaType
        disableActive?: boolean
        disableIntersectionDetection?: boolean
        rigidAspectRatio?: boolean
        disableZoom?: boolean
        isParent?: boolean
        onclick?: (e: MouseEvent) => void
    }

    let {
        medium,
        disableActive = false,
        disableIntersectionDetection = false,
        rigidAspectRatio = false,
        disableZoom = false,
        isParent: parent = false,
        onclick = undefined
    }: Props = $props()

    const dragStartHandler = (e: DragEvent) => {
        e.stopPropagation()
        e.dataTransfer?.setData("text/plain", `mediaId_${medium.id}`)
    }

    let element: HTMLDivElement = $state() as any

    $effect(() => {
        if (mediaController.visibleMedium?.id == medium.id) {
            element.scrollIntoView({
                block: "nearest",
                behavior: "smooth"
            })
            setTimeout(() => {
                element.scrollIntoView({
                    block: "nearest",
                    behavior: "smooth"
                })
            }, 150)
        }
    })

    const leftClick = (e: MouseEvent) => {
        if (e.metaKey) {
            mediaController.visibleMedium = null
            if (varsSvelte.selectedMedias.some(m => m.id === medium.id)) {
                // If includes media already, remove
                varsSvelte.selectedMedias = varsSvelte.selectedMedias.filter(
                    j => j.id != medium.id
                )
            } else {
                // If not already selected, select
                let toBeSelected = [medium]

                // If shift key is pressed and there is exactly one selected media, selectall in between
                if (e.shiftKey && varsSvelte.selectedMedias.length == 1) {
                    const startIndex = mediaController.media.findIndex(
                        m => m.id === varsSvelte.selectedMedias[0].id
                    )
                    const endIndex = mediaController.media.findIndex(
                        m => m.id === medium.id
                    )
                    toBeSelected = mediaController.media.slice(
                        Math.min(startIndex, endIndex),
                        Math.max(startIndex, endIndex) + 1
                    )
                }

                varsSvelte.selectedMedias = [
                    ...varsSvelte.selectedMedias,
                    ...toBeSelected
                ]
            }
        } else {
            varsSvelte.selectedMedias = []
            mediaController.visibleMedium = medium
        }
    }

    let suffix = $derived(
        vars.thumbnailSuffixParameter &&
            vars.thumbnailSuffixParameter.mediaId == medium.id
            ? `&${vars.thumbnailSuffixParameter.suffix}`
            : ""
    )

    // TODO: Move to a separate file (with the use directive?)
    let showSeekPreview = $state(false)
    let thumbElement: HTMLDivElement = $state() as any
    let seekVideo: HTMLVideoElement | null = $state(null)
    const processSeeking = (e: MouseEvent | TouchEvent) => {
        showSeekPreview = e.shiftKey
        if (showSeekPreview && seekVideo && isFinite(seekVideo.duration)) {
            const rect = thumbElement.getBoundingClientRect()
            const startX = rect.left
            const endX = rect.right
            const width = endX - startX

            if (width > 0) {
                // @ts-ignore
                const clientX = e.clientX || e.touches?.[0]?.clientX
                if (clientX !== undefined) {
                    const playbackPercentage =
                        ((clientX - startX) / width) * 100
                    const newTime =
                        (seekVideo.duration / 100) * playbackPercentage
                    if (isFinite(newTime)) {
                        seekVideo.currentTime = newTime
                    }
                }
            }
        }
    }

    let isBeingHovered = $state(false)

    const captureKeydownEventWhenHovering = (e: KeyboardEvent) => {
        if (isBeingHovered && varsSvelte.isInSubjectEditingMode) {
            let newValue: (typeof SUBJECT_TYPES)[number]["value"] | null = null

            if (e.key == "1") newValue = "solo"
            else if (e.key == "2") newValue = "two"
            else if (e.key == "3") newValue = "three"
            else if (e.key == "4") newValue = "group"
            else throw "Invalid special filter attribute"

            setSpecialFilterAttribute(medium, newValue)
        }
    }

    let src = $derived(
        `${page.data.serverURL}/thumb/${medium.id}.webp?session=${page.data.session}${suffix}`
    )
</script>

<svelte:document onkeydown={captureKeydownEventWhenHovering} />

<svelte:head>
    <link
        rel="preload"
        as="image"
        href="{page.data.serverURL}/thumb/{medium.id}.webp?session={page.data
            .session}"
    />
</svelte:head>

<IntersectionObserver
    data-navigable
    on:click={e => {
        if (onclick) onclick(e.detail)
        else leftClick(e.detail)
    }}
    once
    top={500}
    style="position: relative; overflow: hidden; border-radius: var(--radius-md); box-shadow: var(--shadow-xs);"
>
    {#snippet children({ intersecting })}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
            ondragstart={dragStartHandler}
            bind:this={element}
            class="thumb-card"
            class:selectedExists={varsSvelte.selectedMedias.length != 0}
            class:selected={varsSvelte.selectedMedias.some(
                m => m.id === medium.id
            )}
            class:active={!disableActive &&
                mediaController.visibleMedium?.id == medium.id}
            class:rigidAspectRatio
            onmousemove={processSeeking}
            ontouchmove={processSeeking}
            onmouseenter={() => (isBeingHovered = true)}
            onmouseleave={() => (isBeingHovered = false)}
        >
            <svg
                viewBox={`0 0 ${medium.width} ${medium.height}`}
                xmlns="http://www.w3.org/2000/svg"
            >
                <rect
                    width={medium.width}
                    height={medium.height}
                    x="0"
                    y="0"
                    fill="var(--color-lowest)"
                />
            </svg>

            {#if intersecting || disableIntersectionDetection}
                <img
                    use:imageRetry
                    in:fade={{ duration: 100 }}
                    {src}
                    alt={medium.name}
                    class:active={!disableActive &&
                        mediaController.visibleMedium?.id == medium.id}
                    class:disableZoom
                    bind:this={thumbElement}
                />

                <div class="hover-overlay" aria-hidden="true"></div>

                {#if medium.type.startsWith("video") && showSeekPreview}
                    <video
                        src="{page.data
                            .serverURL}/thumb/{medium.id}_seek.webm?session={page
                            .data.session}"
                        bind:this={seekVideo}
                        muted
                        preload="auto"
                        class="seek-preview"
                    >
                        <track kind="captions" />
                    </video>
                {/if}

                {#if parent}
                    <div class="thumb-badge badge-parent">
                        <Icon name="mdiFolderMultiple" size={0.75} />
                    </div>
                {/if}

                {#if medium.favourited}
                    <div class="thumb-badge badge-fav">
                        <Icon name="mdiStar" size={0.75} />
                    </div>
                {/if}

                {#if varsSvelte.isInSubjectEditingMode}
                    <div class="thumb-badge badge-subject">
                        {#if SUBJECT_TYPES.some(s => s.value == medium.specialFilterAttribute || medium.specialFilterAttributeGuess)}
                            <Icon
                                nameAlt={SUBJECT_TYPES.find(
                                    s =>
                                        s.value == medium.specialFilterAttribute
                                )?.icon}
                                size={0.85}
                            />
                        {:else}
                            <Icon name="mdiHelp" size={0.85} />
                        {/if}
                    </div>
                {/if}
            {/if}
        </div>
    {/snippet}
</IntersectionObserver>

<style lang="scss">
    .thumb-card {
        user-select: none;
        scroll-margin: var(--space-md);

        position: relative;

        overflow: hidden;

        border-radius: var(--radius-md);

        transition:
            filter var(--transition-normal),
            opacity var(--transition-normal),
            box-shadow var(--transition-normal);

        -webkit-tap-highlight-color: transparent;

        svg {
            display: block;
            width: 100%;
            height: auto;
        }

        img {
            cursor: pointer;
            user-select: none;

            position: absolute;
            inset: 0;

            width: 100%;
            height: 100%;

            transition:
                filter var(--transition-normal),
                transform var(--transition-normal);

            &.active {
                transform: scale(1.03);
            }
        }

        .hover-overlay {
            pointer-events: none;

            position: absolute;
            z-index: 1;
            inset: 0;

            opacity: 0;
            background: linear-gradient(
                to top,
                rgba(0, 0, 0, 0.42) 0%,
                rgba(0, 0, 0, 0.08) 40%,
                transparent 100%
            );

            transition: opacity var(--transition-fast);
        }

        .seek-preview {
            position: absolute;
            z-index: 10;
            inset: 0;

            width: 100%;
            height: 100%;

            object-fit: cover;
        }

        .thumb-badge {
            pointer-events: none;

            position: absolute;
            z-index: 2;

            display: inline-flex;
            align-items: center;
            justify-content: center;

            padding: var(--space-2xs) var(--space-xs);
            border: 1px solid rgba(255, 255, 255, 0.14);
            border-radius: var(--radius-pill);

            color: #fff;

            background: rgba(12, 12, 14, 0.65);
            backdrop-filter: blur(8px);
            box-shadow: var(--shadow-xs);

            &.badge-parent {
                top: var(--space-xs);
                left: var(--space-xs);
            }

            &.badge-fav {
                right: var(--space-xs);
                bottom: var(--space-xs);
                color: var(--color-warning);
            }

            &.badge-subject {
                bottom: var(--space-xs);
                left: var(--space-xs);
            }
        }

        &.active {
            outline: 2px solid var(--accent-foreground);
            outline-offset: -2px;
        }

        &:not(.selected) {
            @media (hover: hover) and (pointer: fine) {

                &:hover {

                    .hover-overlay {
                        opacity: 1;
                    }

                    img:not(.disableZoom) {
                        transform: scale(1.04);
                        filter: brightness(0.92);
                    }
                }
            }
        }

        &.selectedExists {
            opacity: 0.55;
            filter: saturate(0.35);
        }

        &.selected {
            opacity: 1;
            filter: none;
            box-shadow: var(--shadow-md);

            img {
                outline: 3px solid var(--accent);
                outline-offset: -3px;
            }
        }

        &.rigidAspectRatio {
            aspect-ratio: 16/9;

            img {
                object-fit: cover;
            }
        }
    }
</style>
