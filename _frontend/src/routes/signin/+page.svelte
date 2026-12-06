<script lang="ts">
    import Button from "$components/elements/Button.svelte"
    import Popup from "$reusables/Popup.svelte"

    const login = async () => {
        const request = await fetch(`/signin`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username: (
                    document.getElementById("username") as HTMLInputElement
                ).value,
                password: (
                    document.getElementById("password") as HTMLInputElement
                ).value
            })
        })

        if (request.ok) {
            window.location.href = "/Secret"
        } else {
            window.alert(await request.text())
        }
    }
</script>

<Popup hideHeader disableMobileFullscreen>
    <div class="signin-card">
        <div class="brand">
            <img src="/icons/web/icon-512-maskable.png" alt="Stash" />
            <div>
                <h1>Sign in to Stash</h1>
                <p>Enter your credentials to access your library</p>
            </div>
        </div>

        <div class="inputs">
            <div class="field">
                <label for="username">Username</label>
                <input
                    type="text"
                    id="username"
                    autocomplete="username"
                    placeholder="Username"
                />
            </div>
            <div class="field">
                <label for="password">Password</label>
                <input
                    type="password"
                    id="password"
                    autocomplete="current-password"
                    placeholder="Password"
                    onkeydown={e => {
                        if (e.key === "Enter") {
                            login()
                        }
                    }}
                />
            </div>
        </div>
    </div>

    {#snippet actionsRight()}
        <Button card icon="mdiLogin" highlighted onclick={login}>Login</Button>
    {/snippet}
</Popup>

<style lang="scss">
    .signin-card {
        display: flex;
        flex-direction: column;
        gap: var(--space-lg);
        min-width: min(340px, 80vw);
    }

    .brand {
        display: flex;
        gap: var(--space-md);
        align-items: center;

        img {
            width: 44px;
            height: 44px;
            border: 1px solid var(--border-color-base);
            border-radius: var(--radius-md);

            box-shadow: var(--shadow-xs);
        }

        h1 {
            margin: 0;
            font-size: var(--text-lg);
            font-weight: var(--weight-semibold);
            line-height: var(--leading-tight);
        }

        p {
            margin: var(--space-2xs) 0 0;
            font-size: var(--text-xs);
            color: var(--color-text-muted);
        }
    }

    .inputs {
        display: flex;
        flex-direction: column;
        gap: var(--space-md);

        .field {
            display: flex;
            flex-direction: column;
            gap: var(--space-xs);

            label {
                font-size: var(--text-xs);
                font-weight: var(--weight-medium);
                color: var(--color-text-muted);
            }

            input {
                box-sizing: border-box;
                width: 100%;
                padding: var(--space-sm) var(--space-md);
                font-size: var(--text-sm);
            }
        }
    }
</style>
