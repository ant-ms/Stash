<script lang="ts">
    import Select from "$components/elements/Select.svelte"
    import SettingsPageContent from "$components/Layouts/SettingsPageContent.svelte"
    import { layout } from "$lib/context"
    import { settings } from "$lib/stores.svelte"
</script>

<SettingsPageContent title="General">
    <section class="settings-card">
        <div class="setting-row">
            <div class="label-group">
                <span class="label">Mobile Navigation Touch areas</span>
                <span class="hint">Action triggered by tapping edges in mobile viewer</span>
            </div>
            <Select
                options={[
                    { value: "navigate", name: "Navigate" },
                    { value: "zoom", name: "Zoom" },
                    { value: "seek", name: "Seek" },
                    { value: "off", name: "Off" }
                ]}
                bind:value={$settings.mediaTouchAction}
            />
        </div>

        <div class="setting-row">
            <div class="label-group">
                <span class="label">Layout</span>
                <span class="hint">Switch interface mode for desktop, mobile, or TV</span>
            </div>
            <Select
                options={[
                    { value: "desktop", name: "Desktop" },
                    { value: "mobile", name: "Mobile" },
                    { value: "tv", name: "TV" }
                ]}
                bind:value={layout.current}
            />
        </div>

        <div class="setting-row">
            <div class="label-group">
                <span class="label">Theme</span>
                <span class="hint">Choose your preferred colour appearance</span>
            </div>
            <Select
                options={[
                    { value: "default", name: "Default" },
                    { value: "light", name: "Light" },
                    { value: "amoled", name: "Amoled" }
                ]}
                bind:value={$settings.theme}
            />
        </div>
    </section>
</SettingsPageContent>

<style lang="scss">
    .settings-card {
        overflow: hidden;
        display: flex;
        flex-direction: column;

        max-width: 640px;
        border: 1px solid var(--border-color-base);
        border-radius: var(--radius-lg);

        background: var(--color-dark-level-1);
        box-shadow: var(--shadow-xs);

        .setting-row {
            display: flex;
            flex-wrap: wrap;
            gap: var(--space-md);
            align-items: center;
            justify-content: space-between;

            padding: var(--space-md) var(--space-lg);
            border-bottom: 1px solid var(--divider-color);

            transition: background var(--transition-fast);

            &:last-child {
                border-bottom: none;
            }

            .label-group {
                display: flex;
                flex-direction: column;
                gap: var(--space-2xs);

                .label {
                    font-size: var(--text-sm);
                    font-weight: var(--weight-medium);
                    color: var(--color-text);
                }

                .hint {
                    font-size: var(--text-xs);
                    color: var(--color-text-muted);
                }
            }

            @media (hover: hover) and (pointer: fine) {

                &:hover {
                    background: var(--color-dark-level-1-hover);
                }
            }
        }
    }
</style>
