<script lang="ts">
    import { PressedKeys } from "runed"
    import { onMount } from "svelte"

    import { browser } from "$app/environment"
    import { goto } from "$app/navigation"
    import { page } from "$app/state"
    import MediaViewerMobile from "$components/Mobile/MediaViewerMobile.svelte"
    import CreateStoryPopup from "$components/Popups/CreateStoryPopup.svelte"
    import ImportPopup from "$components/Popups/ImportPopup/ImportPopup.svelte"
    import MediaDetailsPopup from "$components/Popups/MediaDetailsPopup.svelte"
    import QuickSwitch from "$components/Popups/QuickSwitch.svelte"
    import MasonaryView from "$components/Popups/views/MasonaryView.svelte"
    import { layout } from "$lib/context"
    import {
        mediaController,
        type MediaType
    } from "$lib/controllers/MediaController.svelte"
    import tagsController from "$lib/controllers/TagsController.svelte"
    import { selectedMediaIds } from "$lib/stores.svelte"
    import vars from "$lib/vars.svelte"

    import type { PageData } from "./[cluster]/$types"

    let pageData = page.data as PageData

    $effect(() => {
        vars.clusterName = page.params.cluster
    })

    onMount(() => {
        const cleanup = $effect.root(() => {
            mediaController.init()
            tagsController.init()
        })
        if (browser) {
            // @ts-ignore
            window.mediaController = mediaController
        }
        return cleanup
    })

    $effect(() => {
        if (layout.current == "mobile") {
            setPopup(
                mediaController.visibleMedium ? "Media Viewer Mobile" : null
            )
        }
    })

    const popups = {
        "Quick Switch": QuickSwitch,
        "Create Story": CreateStoryPopup,
        "Media Viewer Mobile": MediaViewerMobile,
        "Media Details": MediaDetailsPopup,
        "Masonary View": MasonaryView,
        Import: ImportPopup
    } as const

    let popup: keyof typeof popups | null = $state(null)
    let Popup = $derived(popup ? popups[popup] : null) as any
    export const setPopup = (newPopup: typeof popup) => (popup = newPopup)

    vars.layout.windowControlsSpacerVisible =
        page.data.userAgent?.includes("Electron")

    onMount(() => {
        vars.layout.isElectron = page.data.userAgent?.includes("Electron")
        // @ts-ignore
        window.fullscreenChanged = (state: boolean) => {
            vars.layout.windowControlsSpacerVisible = !state
            vars.layout.isElectron = state ? "fullscreen" : true
        }
        // @ts-ignore
        window.getSelectedMediaIds = () => $selectedMediaIds

        const keys = new PressedKeys()
        for (const mod of ["meta", "control"] as const) {
            keys.onKeys([mod, "o"], () => {
                popup = "Quick Switch"
            })
            keys.onKeys([mod, "k"], () => {
                popup = "Quick Switch"
            })
            keys.onKeys([mod, "/"], () => {
                popup = "Quick Switch"
            })
            keys.onKeys([mod, ","], () => goto("/settings/general"))
        }

        const handleGlobalShortcut = (e: KeyboardEvent) => {
            if (!(e.metaKey || e.ctrlKey) || e.altKey) return
            const key = e.key.toLowerCase()
            if (key === "k" || key === "o" || key === "/") {
                e.preventDefault()
                popup = "Quick Switch"
            } else if (key === ",") {
                e.preventDefault()
                goto("/settings/general")
            }
        }
        window.addEventListener("keydown", handleGlobalShortcut)

        // TODO: These don't seem to work all that well
        keys.onKeys(["shift", "ArrowUp"], () => {
            const currentClusterIndex = pageData.clusters.findIndex(
                c => c.id == pageData.cluster.id
            )
            if (currentClusterIndex == 0) return
            const newCluster = pageData.clusters[currentClusterIndex - 1]
            goto(`/${newCluster.name}`)
        })
        keys.onKeys(["shift", "ArrowDown"], () => {
            const currentClusterIndex = pageData.clusters.findIndex(
                c => c.id == pageData.cluster.id
            )
            if (currentClusterIndex >= pageData.clusters.length - 1) return
            const cluster = pageData.clusters[currentClusterIndex + 1]
            goto(`/${cluster.name}`)
        })

        return () => {
            window.removeEventListener("keydown", handleGlobalShortcut)
        }
    })
</script>

{#if Popup}
    <Popup />
{/if}

<!-- TODO: Make toggle for less bandwith usage -->
<svelte:head>
    {#if mediaController.prefetchedQueryForTagId}
        {#key mediaController.prefetchedQueryForTagId[0]}
            {#await mediaController.prefetchedQueryForTagId[1] then mediaToPreload: MediaType[]}
                {#each mediaToPreload as { id }}
                    <link
                        rel="preload"
                        as="image"
                        href="{pageData.serverURL}/thumb/{id}.webp?session={page
                            .data.session}"
                    />
                {/each}
            {/await}
        {/key}
    {/if}
</svelte:head>
