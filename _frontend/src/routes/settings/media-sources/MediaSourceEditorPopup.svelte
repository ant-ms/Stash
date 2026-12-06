<script lang="ts">
    import { invalidateAll } from "$app/navigation"
    import Button from "$components/elements/Button.svelte"
    import Popup from "$reusables/Popup.svelte"

    interface MappingConfig {
        dataPath?: string
        idPath?: string
        urlPath?: string
        previewUrlPath?: string
        tagsPath?: string
        tagsFormat?: "string" | "array" | "object"
        poolsPath?: string
        md5Path?: string
        widthPath?: string
        heightPath?: string
        createdAtPath?: string
        poolNameEndpoint?: string
        poolNamePath?: string
        pageParam?: string
        pageStart?: number
        limitParam?: string
        limit?: number
        negativeTags?: string[]
        [key: string]: unknown
    }

    export interface MediaSourceRecord {
        id: number
        name: string
        baseUrl: string
        searchEndpoint: string
        queryParam: string
        pageParam: string
        limitParam: string
        authType: string | null
        username: string | null
        apiKey: string | null
        mapping: string
        enabled: boolean
    }

    interface Props {
        source?: MediaSourceRecord | null
        close: () => void
    }
    let { source = null, close }: Props = $props()

    const isEditing = $derived(source !== null)

    const parseInitialMapping = (raw?: string): MappingConfig => {
        if (!raw) return {}
        try {
            const parsed = JSON.parse(raw)
            return parsed && typeof parsed === "object" ? parsed : {}
        } catch {
            return {}
        }
    }

    const initialMapping = parseInitialMapping(source?.mapping)

    // General / Request config
    let name = $state(source?.name ?? "")
    let baseUrl = $state(source?.baseUrl ?? "")
    let searchEndpoint = $state(source?.searchEndpoint ?? "/posts.json")
    let queryParam = $state(source?.queryParam ?? "tags")
    let enabled = $state(source?.enabled ?? true)

    // Auth
    let authType = $state(source?.authType ?? "")
    let username = $state(source?.username ?? "")
    let apiKey = $state(source?.apiKey ?? "")

    // Mapping fields
    let dataPath = $state(initialMapping.dataPath ?? "")
    let idPath = $state(initialMapping.idPath ?? "")
    let urlPath = $state(initialMapping.urlPath ?? "")
    let previewUrlPath = $state(initialMapping.previewUrlPath ?? "")
    let tagsPath = $state(initialMapping.tagsPath ?? "")
    let tagsFormat = $state<"string" | "array" | "object">(
        initialMapping.tagsFormat === "array" ||
            initialMapping.tagsFormat === "object"
            ? initialMapping.tagsFormat
            : "string"
    )
    let poolsPath = $state(initialMapping.poolsPath ?? "")
    let md5Path = $state(initialMapping.md5Path ?? "")
    let widthPath = $state(initialMapping.widthPath ?? "")
    let heightPath = $state(initialMapping.heightPath ?? "")
    let createdAtPath = $state(initialMapping.createdAtPath ?? "")

    // Pagination & Pools
    let pageParam = $state(
        initialMapping.pageParam ?? source?.pageParam ?? "page"
    )
    let pageStart = $state(
        initialMapping.pageStart !== undefined
            ? String(initialMapping.pageStart)
            : ""
    )
    let limitParam = $state(
        initialMapping.limitParam ?? source?.limitParam ?? "limit"
    )
    let limit = $state(
        initialMapping.limit !== undefined ? String(initialMapping.limit) : ""
    )
    let poolNameEndpoint = $state(initialMapping.poolNameEndpoint ?? "")
    let poolNamePath = $state(initialMapping.poolNamePath ?? "")

    // Global negative tags
    let negativeTags = $state<string[]>(
        Array.isArray(initialMapping.negativeTags)
            ? initialMapping.negativeTags
                  .map(t => String(t).trim().replace(/^-+/, ""))
                  .filter(Boolean)
            : []
    )
    let negativeTagInput = $state("")

    // Copy / Paste JSON state
    let copied = $state(false)
    let showPasteBox = $state(false)
    let pasteJsonText = $state("")
    let jsonStatus = $state<string | null>(null)
    let jsonError = $state<string | null>(null)

    const addNegativeTags = () => {
        const parts = negativeTagInput
            .split(/[\s,]+/)
            .map(t => t.trim().replace(/^-+/, ""))
            .filter(Boolean)
        if (!parts.length) return
        const existing = new Set(negativeTags)
        for (const tag of parts) {
            if (!existing.has(tag)) {
                negativeTags = [...negativeTags, tag]
                existing.add(tag)
            }
        }
        negativeTagInput = ""
    }

    const removeNegativeTag = (tag: string) => {
        negativeTags = negativeTags.filter(t => t !== tag)
    }

    const buildMappingObject = (): MappingConfig => {
        const result: MappingConfig = {}
        const setStr = (key: keyof MappingConfig, val: string) => {
            const trimmed = val.trim()
            if (trimmed) result[key] = trimmed
        }
        const setNum = (key: keyof MappingConfig, val: string) => {
            const trimmed = val.trim()
            if (trimmed !== "") {
                const n = Number(trimmed)
                if (Number.isFinite(n)) result[key] = n
            }
        }

        setStr("dataPath", dataPath)
        setStr("idPath", idPath)
        setStr("urlPath", urlPath)
        setStr("previewUrlPath", previewUrlPath)
        setStr("tagsPath", tagsPath)
        result.tagsFormat = tagsFormat
        setStr("poolsPath", poolsPath)
        setStr("md5Path", md5Path)
        setStr("widthPath", widthPath)
        setStr("heightPath", heightPath)
        setStr("createdAtPath", createdAtPath)
        setStr("poolNameEndpoint", poolNameEndpoint)
        setStr("poolNamePath", poolNamePath)
        setStr("pageParam", pageParam)
        setNum("pageStart", pageStart)
        setStr("limitParam", limitParam)
        setNum("limit", limit)

        if (negativeTags.length > 0) {
            result.negativeTags = [...negativeTags]
        }

        return result
    }

    const buildExportObject = () => ({
        name: name.trim(),
        baseUrl: baseUrl.trim(),
        searchEndpoint: searchEndpoint.trim(),
        queryParam: queryParam.trim() || "tags",
        authType: authType || null,
        username: username.trim() || null,
        apiKey: apiKey || null,
        enabled,
        mapping: buildMappingObject()
    })

    const applyMappingObject = (m: MappingConfig) => {
        if (m.dataPath !== undefined) dataPath = String(m.dataPath ?? "")
        if (m.idPath !== undefined) idPath = String(m.idPath ?? "")
        if (m.urlPath !== undefined) urlPath = String(m.urlPath ?? "")
        if (m.previewUrlPath !== undefined)
            previewUrlPath = String(m.previewUrlPath ?? "")
        if (m.tagsPath !== undefined) tagsPath = String(m.tagsPath ?? "")
        if (
            m.tagsFormat === "string" ||
            m.tagsFormat === "array" ||
            m.tagsFormat === "object"
        ) {
            tagsFormat = m.tagsFormat
        }
        if (m.poolsPath !== undefined) poolsPath = String(m.poolsPath ?? "")
        if (m.md5Path !== undefined) md5Path = String(m.md5Path ?? "")
        if (m.widthPath !== undefined) widthPath = String(m.widthPath ?? "")
        if (m.heightPath !== undefined) heightPath = String(m.heightPath ?? "")
        if (m.createdAtPath !== undefined)
            createdAtPath = String(m.createdAtPath ?? "")
        if (m.poolNameEndpoint !== undefined)
            poolNameEndpoint = String(m.poolNameEndpoint ?? "")
        if (m.poolNamePath !== undefined)
            poolNamePath = String(m.poolNamePath ?? "")
        if (m.pageParam !== undefined) pageParam = String(m.pageParam ?? "")
        if (m.pageStart !== undefined)
            pageStart = m.pageStart === null ? "" : String(m.pageStart)
        if (m.limitParam !== undefined) limitParam = String(m.limitParam ?? "")
        if (m.limit !== undefined)
            limit = m.limit === null ? "" : String(m.limit)
        if (Array.isArray(m.negativeTags)) {
            negativeTags = m.negativeTags
                .map(t => String(t).trim().replace(/^-+/, ""))
                .filter(Boolean)
        }
    }

    const applyJsonText = (raw: string): boolean => {
        jsonError = null
        jsonStatus = null
        try {
            const parsed = JSON.parse(raw)
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
                jsonError = "JSON must be an object."
                return false
            }

            const hasSourceFields =
                "baseUrl" in parsed ||
                "searchEndpoint" in parsed ||
                "mapping" in parsed

            if (hasSourceFields) {
                if (typeof parsed.name === "string") name = parsed.name
                if (typeof parsed.baseUrl === "string") baseUrl = parsed.baseUrl
                if (typeof parsed.searchEndpoint === "string")
                    searchEndpoint = parsed.searchEndpoint
                if (typeof parsed.queryParam === "string")
                    queryParam = parsed.queryParam
                if (typeof parsed.authType === "string")
                    authType = parsed.authType
                else if (parsed.authType === null) authType = ""
                if (typeof parsed.username === "string")
                    username = parsed.username
                else if (parsed.username === null) username = ""
                if (typeof parsed.apiKey === "string") apiKey = parsed.apiKey
                else if (parsed.apiKey === null) apiKey = ""
                if (typeof parsed.enabled === "boolean")
                    enabled = parsed.enabled

                if (typeof parsed.mapping === "string") {
                    applyMappingObject(parseInitialMapping(parsed.mapping))
                } else if (
                    parsed.mapping &&
                    typeof parsed.mapping === "object"
                ) {
                    applyMappingObject(parsed.mapping as MappingConfig)
                }
            } else {
                applyMappingObject(parsed as MappingConfig)
            }

            jsonStatus = "Imported from JSON."
            setTimeout(() => {
                jsonStatus = null
            }, 2500)
            return true
        } catch {
            jsonError = "Invalid JSON."
            return false
        }
    }

    const copyAsJson = async () => {
        jsonError = null
        const text = JSON.stringify(buildExportObject(), null, 2)
        try {
            await navigator.clipboard.writeText(text)
            copied = true
            setTimeout(() => {
                copied = false
            }, 2000)
        } catch {
            jsonError = "Could not access clipboard."
        }
    }

    const pasteFromJson = async () => {
        jsonError = null
        try {
            const text = await navigator.clipboard.readText()
            if (text && text.trim()) {
                if (applyJsonText(text)) {
                    showPasteBox = false
                    return
                }
            }
        } catch {
            // Fall through to manual paste box
        }
        showPasteBox = true
    }

    const submit = async () => {
        if (!name.trim() || !baseUrl.trim() || !searchEndpoint.trim()) return

        const mappingStr = JSON.stringify(buildMappingObject())
        const payload = {
            ...(source ? { id: source.id } : {}),
            name: name.trim(),
            baseUrl: baseUrl.trim(),
            searchEndpoint: searchEndpoint.trim(),
            queryParam: queryParam.trim() || "tags",
            pageParam: pageParam.trim() || "page",
            limitParam: limitParam.trim() || "limit",
            authType: authType || null,
            username: username.trim() || null,
            apiKey: apiKey || null,
            mapping: mappingStr,
            enabled
        }

        const endpoint = isEditing
            ? "/settings/media-sources/edit"
            : "/settings/media-sources/create"

        const response = await fetch(endpoint, {
            method: "POST",
            body: JSON.stringify(payload)
        })
        if (!response.ok) {
            window.alert(`Error: ${response.status}`)
            return
        }
        invalidateAll()
        close()
    }
</script>

<Popup
    title={isEditing ? `Edit media source: ${source?.name}` : "Add new media source"}
    onclose={close}
>
    <div class="editor">
        <div class="json-toolbar">
            <Button
                card
                size="small"
                icon={copied ? "mdiCheck" : "mdiContentCopy"}
                onclick={copyAsJson}
            >
                {copied ? "Copied!" : "Copy as JSON"}
            </Button>
            <Button
                card
                size="small"
                icon="mdiContentPaste"
                onclick={pasteFromJson}
            >
                Paste from JSON
            </Button>
            {#if jsonStatus}
                <span class="status-ok">{jsonStatus}</span>
            {/if}
            {#if jsonError}
                <span class="status-err">{jsonError}</span>
            {/if}
        </div>

        {#if showPasteBox}
            <div class="paste-box">
                <textarea
                    bind:value={pasteJsonText}
                    rows="5"
                    placeholder="Paste Media Source or Mapping JSON here..."
                ></textarea>
                <div class="paste-actions">
                    <Button
                        card
                        size="small"
                        onclick={() => {
                            showPasteBox = false
                            pasteJsonText = ""
                        }}
                    >
                        Cancel
                    </Button>
                    <Button
                        card
                        size="small"
                        highlighted
                        onclick={() => {
                            if (applyJsonText(pasteJsonText)) {
                                showPasteBox = false
                                pasteJsonText = ""
                            }
                        }}
                    >
                        Apply JSON
                    </Button>
                </div>
            </div>
        {/if}

        <div class="form-section">
            <h3 class="section-title">General & Request</h3>
            <div class="section-card">
            <div class="grid">
                <label for="ms-name">Name</label>
                <input
                    id="ms-name"
                    type="text"
                    bind:value={name}
                    placeholder="e.g. e621"
                />

                <label for="ms-baseUrl">Base URL</label>
                <input
                    id="ms-baseUrl"
                    type="text"
                    bind:value={baseUrl}
                    placeholder="e.g. https://e621.net"
                />

                <label for="ms-endpoint">Search Endpoint</label>
                <input
                    id="ms-endpoint"
                    type="text"
                    bind:value={searchEndpoint}
                    placeholder="e.g. /posts.json"
                />

                <label for="ms-queryParam">Query Param</label>
                <input
                    id="ms-queryParam"
                    type="text"
                    bind:value={queryParam}
                    placeholder="e.g. tags"
                />

                <label for="ms-enabled">Enabled</label>
                <div class="checkbox-row">
                    <input
                        id="ms-enabled"
                        type="checkbox"
                        bind:checked={enabled}
                    />
                    <span>Allow Smart Tag syncs from this source</span>
                </div>
            </div>
            </div>
        </div>

        <div class="form-section">
            <h3 class="section-title">Authentication</h3>
            <div class="section-card">
            <div class="grid">
                <label for="ms-authType">Auth Type</label>
                <select id="ms-authType" bind:value={authType}>
                    <option value="">None</option>
                    <option value="basic">Basic</option>
                </select>

                {#if authType}
                    <label for="ms-username">Username</label>
                    <input
                        id="ms-username"
                        type="text"
                        bind:value={username}
                        placeholder="Username"
                    />

                    <label for="ms-apiKey">API Key</label>
                    <input
                        id="ms-apiKey"
                        type="password"
                        bind:value={apiKey}
                        placeholder="API Key"
                    />
                {/if}
            </div>
            </div>
        </div>

        <div class="form-section">
            <h3 class="section-title">Global Negative Tags</h3>
            <div class="section-card">
            <p class="hint">
                Tags excluded from all queries to this media source (appended as
                <code>-tag</code>).
            </p>
            <div class="negative-input-row">
                <input
                    type="text"
                    bind:value={negativeTagInput}
                    placeholder="Enter tag(s), space or comma separated"
                    onkeydown={e => {
                        if (e.key === "Enter") {
                            e.preventDefault()
                            addNegativeTags()
                        }
                    }}
                />
                <Button card size="small" icon="mdiPlus" onclick={addNegativeTags}>
                    Add
                </Button>
            </div>
            {#if negativeTags.length > 0}
                <div class="tag-chips">
                    {#each negativeTags as tag (tag)}
                        <span class="chip">
                            -{tag}
                            <button
                                type="button"
                                class="chip-remove"
                                aria-label="Remove {tag}"
                                onclick={() => removeNegativeTag(tag)}
                            >
                                ×
                            </button>
                        </span>
                    {/each}
                </div>
            {/if}
            </div>
        </div>

        <div class="form-section">
            <h3 class="section-title">Response Mapping</h3>
            <div class="section-card">
            <div class="grid">
                <label for="ms-dataPath">Data Path</label>
                <input
                    id="ms-dataPath"
                    type="text"
                    bind:value={dataPath}
                    placeholder="e.g. posts (empty if root is array)"
                />

                <label for="ms-idPath">ID Path</label>
                <input
                    id="ms-idPath"
                    type="text"
                    bind:value={idPath}
                    placeholder="e.g. id"
                />

                <label for="ms-urlPath">URL Path</label>
                <input
                    id="ms-urlPath"
                    type="text"
                    bind:value={urlPath}
                    placeholder="e.g. file.url"
                />

                <label for="ms-previewUrlPath">Preview URL Path</label>
                <input
                    id="ms-previewUrlPath"
                    type="text"
                    bind:value={previewUrlPath}
                    placeholder="e.g. preview.url"
                />

                <label for="ms-tagsPath">Tags Path</label>
                <input
                    id="ms-tagsPath"
                    type="text"
                    bind:value={tagsPath}
                    placeholder="e.g. tags"
                />

                <label for="ms-tagsFormat">Tags Format</label>
                <select id="ms-tagsFormat" bind:value={tagsFormat}>
                    <option value="string">string (space-separated)</option>
                    <option value="array">array (string[])</option>
                    <option value="object">object (categorized lists)</option>
                </select>

                <label for="ms-poolsPath">Pools Path</label>
                <input
                    id="ms-poolsPath"
                    type="text"
                    bind:value={poolsPath}
                    placeholder="e.g. pools"
                />

                <label for="ms-md5Path">MD5 Path</label>
                <input
                    id="ms-md5Path"
                    type="text"
                    bind:value={md5Path}
                    placeholder="e.g. file.md5"
                />

                <label for="ms-widthPath">Width Path</label>
                <input
                    id="ms-widthPath"
                    type="text"
                    bind:value={widthPath}
                    placeholder="e.g. file.width"
                />

                <label for="ms-heightPath">Height Path</label>
                <input
                    id="ms-heightPath"
                    type="text"
                    bind:value={heightPath}
                    placeholder="e.g. file.height"
                />

                <label for="ms-createdAtPath">Created At Path</label>
                <input
                    id="ms-createdAtPath"
                    type="text"
                    bind:value={createdAtPath}
                    placeholder="e.g. created_at"
                />
            </div>
            </div>
        </div>

        <div class="form-section">
            <h3 class="section-title">Pagination & Pools</h3>
            <div class="section-card">
            <div class="grid">
                <label for="ms-pageParam">Page Param</label>
                <input
                    id="ms-pageParam"
                    type="text"
                    bind:value={pageParam}
                    placeholder="e.g. page"
                />

                <label for="ms-pageStart">Page Start</label>
                <input
                    id="ms-pageStart"
                    type="number"
                    bind:value={pageStart}
                    placeholder="e.g. 1"
                />

                <label for="ms-limitParam">Limit Param</label>
                <input
                    id="ms-limitParam"
                    type="text"
                    bind:value={limitParam}
                    placeholder="e.g. limit"
                />

                <label for="ms-limit">Limit</label>
                <input
                    id="ms-limit"
                    type="number"
                    bind:value={limit}
                    placeholder="e.g. 100"
                />

                <label for="ms-poolNameEndpoint">Pool Name Endpoint</label>
                <input
                    id="ms-poolNameEndpoint"
                    type="text"
                    bind:value={poolNameEndpoint}
                    placeholder="e.g. /pools/&#123;id&#125;.json"
                />

                <label for="ms-poolNamePath">Pool Name Path</label>
                <input
                    id="ms-poolNamePath"
                    type="text"
                    bind:value={poolNamePath}
                    placeholder="e.g. name"
                />
            </div>
            </div>
        </div>
    </div>

    {#snippet actionsLeft()}
        <Button card onclick={close}>Cancel</Button>
    {/snippet}

    {#snippet actionsRight()}
        <Button
            card
            highlighted
            icon={isEditing ? "mdiContentSave" : "mdiPlus"}
            onclick={submit}
        >
            {isEditing ? "Save" : "Create"}
        </Button>
    {/snippet}
</Popup>

<style lang="scss">
    .editor {
        display: flex;
        flex-direction: column;
        gap: var(--space-md);

        width: min(600px, 85vw);
        max-height: 70vh;
        overflow-y: auto;
        padding-right: var(--space-xs);
    }

    .json-toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-xs);
        align-items: center;

        .status-ok {
            font-size: var(--text-xs);
            color: var(--accent-foreground);
        }

        .status-err {
            font-size: var(--text-xs);
            color: var(--color-danger, #e5534b);
        }
    }

    .paste-box {
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);

        textarea {
            box-sizing: border-box;
            width: 100%;
            padding: var(--space-xs) var(--space-sm);
            border: 1px solid var(--border-color-base);
            border-radius: var(--radius-sm);

            font-family: var(--font-mono);
            font-size: var(--text-xs);
            color: inherit;
            background: var(--color-dark-level-1);
        }

        .paste-actions {
            display: flex;
            gap: var(--space-xs);
            justify-content: flex-end;
        }
    }

    .form-section {
        display: flex;
        flex-direction: column;
        gap: var(--space-xs);

        .section-title {
            margin: 0;
            padding-left: var(--space-2xs);

            font-size: var(--text-xs);
            font-weight: var(--weight-semibold);
            color: var(--color-text-muted);
            text-transform: uppercase;
            letter-spacing: 0.04em;
        }

        .section-card {
            padding: var(--space-sm) var(--space-md);
            border: 1px solid var(--border-color-base);
            border-radius: var(--radius-md);
            background: var(--color-dark-level-1);
        }
    }

    .grid {
        display: grid;
        grid-template-columns: 150px 1fr;
        gap: var(--space-xs) var(--space-md);
        align-items: center;

        label {
            font-size: var(--text-sm);
            font-weight: var(--weight-medium);
            color: var(--color-text-muted);
        }

        input[type="text"],
        input[type="password"],
        input[type="number"],
        select {
            box-sizing: border-box;
            width: 100%;
            padding: var(--space-xs) var(--space-sm);
        }

        .checkbox-row {
            display: flex;
            gap: var(--space-xs);
            align-items: center;
            font-size: var(--text-sm);
        }
    }

    .hint {
        margin: 0 0 var(--space-xs);
        font-size: var(--text-xs);
        color: var(--color-text-muted);

        code {
            font-family: var(--font-mono);
        }
    }

    .negative-input-row {
        display: flex;
        gap: var(--space-xs);
        align-items: center;

        input {
            flex: 1;
            box-sizing: border-box;
            padding: var(--space-xs) var(--space-sm);
        }
    }

    .tag-chips {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-2xs);
        margin-top: var(--space-xs);

        .chip {
            display: inline-flex;
            gap: var(--space-2xs);
            align-items: center;

            padding: 2px var(--space-xs);
            border: 1px solid var(--border-color-base);
            border-radius: var(--radius-sm);

            font-family: var(--font-mono);
            font-size: var(--text-xs);
            background: var(--color-dark-level-2, var(--color-dark-level-lower));

            .chip-remove {
                cursor: pointer;
                padding: 0 2px;
                border: none;
                background: transparent;
                color: var(--color-text-muted);
                font-size: var(--text-sm);
                line-height: 1;

                &:hover {
                    color: inherit;
                }
            }
        }
    }
</style>
