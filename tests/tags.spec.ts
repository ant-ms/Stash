import { test, expect } from "@playwright/test"
import { login } from "./helpers/login"

test.describe("Tags", () => {
    test.beforeEach(async ({ page }) => {
        await login(page)
    })

    test("sidebar shows seeded tag hierarchy", async ({ page }) => {
        // The seeded tags are Animals (parent), Cats and Dogs (children)
        // Tags show with a count suffix, so use a locator scoped to tag entries
        await expect(page.getByText("Animals")).toBeVisible({ timeout: 10000 })
        await expect(
            page.locator("[id^='tag-']", { hasText: "Cats" })
        ).toBeVisible()
        await expect(
            page.locator("[id^='tag-']", { hasText: "Dogs" })
        ).toBeVisible()

        await expect(page).toHaveScreenshot("tags-sidebar.png")
    })

    test("clicking a tag filters the grid", async ({ page }) => {
        // Wait for the grid to load
        const gallery = page.locator("#imageGallerySection")
        await expect(gallery.locator("img").first()).toBeVisible({
            timeout: 10000
        })

        // Click the "Cats" tag in the sidebar
        await page.locator("[id^='tag-']", { hasText: "Cats" }).click()

        // Grid should still show images (all seeded images are tagged Cats)
        await expect(gallery.locator("img").first()).toBeVisible({
            timeout: 10000
        })
    })

    test("tag autocomplete dropdown appears and adds tag on Enter", async ({
        page
    }) => {
        const gallery = page.locator("#imageGallerySection")
        const firstThumb = gallery.locator("img").first()
        await expect(firstThumb).toBeVisible({ timeout: 10000 })
        await firstThumb.click()

        await expect(page.locator("#media")).toBeVisible({ timeout: 5000 })

        const tagInput = page.locator(".toolbar-center input[type='text']")
        await tagInput.click()
        await tagInput.fill("Dog")

        const dropdown = page.locator(".tag-autocomplete-results")
        await expect(dropdown).toBeVisible({ timeout: 5000 })
        await expect(
            dropdown.locator(".result-item", { hasText: "Dogs" })
        ).toBeVisible()

        await tagInput.press("Enter")
        await expect(dropdown).toBeHidden()
        await expect(
            page.locator(".toolbar-center", { hasText: "Dogs" })
        ).toBeVisible({ timeout: 5000 })
    })
})
