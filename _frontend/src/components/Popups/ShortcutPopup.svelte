<script lang="ts">
    import Key from "$components/elements/Key.svelte"
    import { controller } from "$lib/stores.svelte"
    import Popup from "$reusables/Popup.svelte"
</script>

<Popup title="Shortcuts" onclose={() => $controller.setPopup(null)}>
    <main>
        <b>Global</b>
        <div>
            <span>Open Settings</span>
            <Key key="command" />
            <Key key="," />
        </div>
        <div>
            <span>Open Shortcuts</span>
            <Key key="command" />
            <Key key="/" />
        </div>

        <b>Navigation</b>
        <div>
            <span>Previous Cluster</span>
            <Key key="shift" />
            <Key key="option" />
            <Key key="arrowUp" />
        </div>
        <div>
            <span>Next Cluster</span>
            <Key key="shift" />
            <Key key="option" />
            <Key key="arrowDown" />
        </div>

        <b>Media Viewer</b>
        <div>
            <span>Toggle Fullscreen</span>
            <Key key="f" />
        </div>
        <div>
            <span>Show details</span>
            <Key key="meta" />
            <Key key="i" />
        </div>
        <div>
            <span>Toggle Serif (Stories)</span>
            <Key key="option" />
            <Key key="s" />
        </div>
    </main>
</Popup>

<style lang="scss">
    main {
        display: grid;
        gap: var(--space-xs);
        min-width: min(360px, 82vw);
        padding: var(--space-xs);

        b {
            font-size: var(--text-xs);
            font-weight: var(--weight-semibold);
            color: var(--color-text-muted);
            text-transform: uppercase;
            letter-spacing: 0.04em;

            &:not(:first-child) {
                margin-top: var(--space-md);
                padding-top: var(--space-sm);
                border-top: 1px solid var(--divider-color);
            }
        }

        div {
            display: flex;
            gap: var(--space-xs);
            align-items: center;

            padding: var(--space-xs) var(--space-sm);
            border-radius: var(--radius-sm);

            transition: background var(--transition-fast);

            &:hover {
                background: var(--color-dark-level-1);
            }

            span {
                flex-grow: 1;
                font-size: var(--text-sm);
            }
        }
    }
</style>
