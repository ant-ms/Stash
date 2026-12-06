import { expect, test } from "@playwright/test"
import { login } from "./helpers/login"

test.describe("Media filters", () => {
    test.beforeEach(async ({ page }) => {
        await login(page)
        const gallery = page.locator("#imageGallerySection")
        await expect(gallery.locator("img").first()).toBeVisible({
            timeout: 10000
        })

        // Open the filter bar via the sidebar filter toggle button
        const sidebarButtons = page.locator(
            "aside .header button, main .header button, aside .header [role='button'], main .header [role='button']"
        )
        await sidebarButtons.first().click()
        await expect(page.locator(".filter-bar")).toBeVisible({ timeout: 5000 })
    })

    test("duration slider supports keyboard navigation and triggers media query", async ({
        page
    }) => {
        const minSlider = page.getByRole("slider", {
            name: "Minimum duration"
        })
        const maxSlider = page.getByRole("slider", {
            name: "Maximum duration"
        })

        await expect(minSlider).toHaveAttribute("aria-valuenow", "0")
        await expect(maxSlider).toHaveAttribute("aria-valuenow", "60")

        // Move max slider to 0 (images only) using Home key
        const rpcPromise = page.waitForResponse(
            res =>
                res.url().includes("/api/rpc") &&
                res.request().postData()?.includes("media_query_from_database") ===
                    true
        )
        await maxSlider.focus()
        await page.keyboard.press("Home")
        const rpcRes = await rpcPromise
        expect(rpcRes.ok()).toBe(true)
        await expect(maxSlider).toHaveAttribute("aria-valuenow", "0")

        // Seeded cat images should still be visible for (0, 0)
        const gallery = page.locator("#imageGallerySection")
        await expect(gallery.locator("img").first()).toBeVisible({
            timeout: 10000
        })
    })

    test("duration slider dragging min handle past max does not hijack max", async ({
        page
    }) => {
        const minSlider = page.getByRole("slider", {
            name: "Minimum duration"
        })
        const maxSlider = page.getByRole("slider", {
            name: "Maximum duration"
        })
        const track = page.locator(".filter-bar .range-slider .track")

        // First move max slider left by 2 steps (60 -> 15)
        await maxSlider.focus()
        await page.keyboard.press("ArrowLeft")
        await page.keyboard.press("ArrowLeft")
        await expect(maxSlider).toHaveAttribute("aria-valuenow", "15")

        const minBox = await minSlider.boundingBox()
        const trackBox = await track.boundingBox()
        expect(minBox).not.toBeNull()
        expect(trackBox).not.toBeNull()

        // Drag min thumb all the way to the right end of the track (past max)
        await page.mouse.move(
            minBox!.x + minBox!.width / 2,
            minBox!.y + minBox!.height / 2
        )
        await page.mouse.down()
        await page.mouse.move(trackBox!.x + trackBox!.width, trackBox!.y + 5, {
            steps: 10
        })
        await page.mouse.up()

        // Max should remain 15 and min should clamp at 15
        await expect(maxSlider).toHaveAttribute("aria-valuenow", "15")
        await expect(minSlider).toHaveAttribute("aria-valuenow", "15")
    })

    test("dropdown and toggle filters update grid without dropping rapid changes", async ({
        page
    }) => {
        const filterBar = page.locator(".filter-bar")
        const gallery = page.locator("#imageGallerySection")

        // Seeded cat images are 600x400 (horizontal, 1 tag)
        // Select Format: Horizontal
        await filterBar.getByText("Format:").click()
        await page.locator(".options span", { hasText: "Horizontal" }).click()
        await expect(gallery.locator("img").first()).toBeVisible({
            timeout: 10000
        })

        // Select Format: Vertical (should yield 0 images since seeded cats are 600x400)
        await filterBar.getByText("Format:").click()
        await page.locator(".options span", { hasText: "Vertical" }).click()
        await expect(gallery.locator("img")).toHaveCount(0, { timeout: 10000 })

        // Rapidly switch back to Format: Any and Tags: 1
        await filterBar.getByText("Format:").click()
        await page.locator(".options span", { hasText: "Any" }).click()
        await expect(page.locator(".options")).toBeHidden()
        await filterBar.getByText("Tags:").click()
        await page.locator(".options").getByText("1", { exact: true }).click()

        // Seeded cat images should reappear reliably
        await expect(gallery.locator("img").first()).toBeVisible({
            timeout: 10000
        })
    })
})
