import { page } from "$app/state"
import query from "$lib/client/call"
import { prompts } from "$lib/controllers/PromptController"
import type { TagExtended } from "$lib/controllers/TagsController.svelte"
import { type IconName } from "$lib/possibleIcons.svelte"

import type { TorrentFileEntry } from "./torrentFileTree"

interface importParams {
    cluster: string
    tags: TagExtended[]
}

export abstract class ImportSource {
    abstract icon: IconName

    protected abstract import(p: importParams): Promise<void>
    protected cleanup?(): Promise<void>

    filename: string
    name?: string
    size = $state(0)
    progress = $state(0)
    error = $state("")
    selected = $state<string[]>([])

    constructor(
        public params: {
            filename: string
            size?: number
            name?: string
        }
    ) {
        this.filename = params.filename
        this.size = params.size || 0
        this.name = params.name
    }

    async select(): Promise<void> {
        this.selected = [this.filename]
    }

    async process(p: importParams): Promise<void> {
        try {
            this.progress = 1
            await this.import(p)
            this.progress = 100
        } catch (error: any) {
            console.error(error)
            this.error = error.message
        }
    }
}

export class UploadImportSource extends ImportSource {
    public icon = "mdiUpload" as const

    private file: File

    constructor(file: File) {
        if (!file) throw new Error("File is required")
        if (!file.name) throw new Error("File name is required")

        super({
            filename: file.name,
            size: file.size || 0
        })

        this.file = file
    }

    async import(p: importParams): Promise<void> {
        this.progress = 0

        const data = new FormData()
        data.append("file", this.file)
        data.append("selectedTags", JSON.stringify(p.tags.map(t => t.id)))

        await new Promise((resolve, reject) => {
            let ajax = new XMLHttpRequest()
            ajax.addEventListener(
                "progress",
                e => (this.progress = Math.round((e.loaded / e.total) * 100)),
                false
            )
            ajax.addEventListener("load", resolve, false)
            ajax.addEventListener("error", reject, false)
            ajax.addEventListener("abort", reject, false)
            ajax.open(
                "POST",
                `${page.data.serverURL}/api/cluster/${p.cluster}/media`
            )
            ajax.send(data)
        })
    }
}

export class ImportablesImportSource extends ImportSource {
    public icon = "mdiImport" as const

    constructor(filename: string) {
        super({ filename })
    }

    async import(p: importParams): Promise<void> {
        await fetch(
            `${page.data.serverURL}/api/cluster/${page.data.cluster.name}/import`,
            {
                method: "POST",
                body: JSON.stringify({
                    filename: this.filename,
                    selectedTags: p.tags.map(t => t.id)
                })
            }
        )
    }
}

export class TransmissionImportSource extends ImportSource {
    public icon = "mdiTransmissionTower" as const

    private torrentId: number
    private downloadDir: string
    private files: string[]
    private fileEntries: TorrentFileEntry[]

    constructor(
        torrentId: number,
        files: (string | TorrentFileEntry)[],
        downloadDir: string,
        name: string
    ) {
        const entries: TorrentFileEntry[] = files.map(f =>
            typeof f === "string" ? { name: f, length: 0 } : f
        )
        const fileNames = entries.map(f => f.name)

        if (entries.length > 1) {
            super({ filename: fileNames[0], name })
        } else {
            super({ filename: fileNames[0], size: entries[0]?.length ?? 0 })
        }
        this.torrentId = torrentId
        this.downloadDir = downloadDir
        this.files = fileNames
        this.fileEntries = entries
    }

    get isMultiFile(): boolean {
        return this.files.length > 1
    }

    get totalFiles(): number {
        return this.files.length
    }

    async select(): Promise<void> {
        if (this.files.length === 1) {
            this.selected = this.files
            this.size = this.fileEntries[0]?.length ?? 0
            return
        }
        const filesToImport = await prompts.selectTorrentFiles(
            this.name || "Select files to import",
            this.fileEntries,
            this.selected
        )
        if (filesToImport !== null) {
            this.selected = filesToImport
            const selectedSet = new Set(filesToImport)
            this.size = this.fileEntries.reduce(
                (sum, entry) =>
                    sum + (selectedSet.has(entry.name) ? entry.length : 0),
                0
            )
        }
    }

    async import(p: importParams): Promise<void> {
        if (this.files.length === 1) {
            return await this._import_single(p)
        }

        if (this.selected) {
            return await this._import_multiple(p, this.selected)
        }
    }

    async _import_single(p: importParams): Promise<void> {
        // Step 1: Generate file entry
        const mediaId = await query("transmissionCreatePreUploadMediaEntry", {
            name: this.filename,
            clusterName: p.cluster,
            tagIds: p.tags.map(t => t.id),
            downloadDir: this.downloadDir
        })

        // Step 2: Rename the torrent file
        await query("renameTorrentPath", {
            id: this.torrentId,
            oldFileName: this.filename,
            newFileName: mediaId
        })

        // Step 3: Move the torrent file to the media
        await query("moveTorrentPath", {
            id: this.torrentId
        })

        // Step 4: Create post upload jobs
        await query("createPostMoveJobs", {
            mediaId
        })
    }

    async _import_multiple(
        p: importParams,
        filesToImport: string[]
    ): Promise<void> {
        if (!this.name) {
            window.alert(
                "No name supplied to _import_multiple, this should never happen."
            )
            return
        }

        // Step 1: Create media database entries (MIME lookup uses old location)
        const mediaIds: string[] = []
        for (const file of filesToImport) {
            const mediaId = await query(
                "transmissionCreatePreUploadMediaEntry",
                {
                    name: file,
                    clusterName: p.cluster,
                    tagIds: p.tags.map(t => t.id),
                    downloadDir: this.downloadDir
                }
            )
            mediaIds.push(mediaId)
        }

        // Step 2: Move torrent to permanent seed location
        await query("moveTorrentPathToStashTorrentFolder", {
            id: this.torrentId
        })

        // Step 3: Disable all media files that were not selected
        await query("setFilesWantedForTorrent", {
            torrentId: this.torrentId,
            fileIndicies: filesToImport.map(f => this.files.indexOf(f))
        })

        // Step 4: Create Symlinks and Post-move jobs
        for (let i = 0; i < filesToImport.length; i++) {
            const file = filesToImport[i]
            const mediaId = mediaIds[i]

            await query("createSymlinkFromTorrentsToMedia", {
                torrentPath: file,
                mediaId
            })

            await query("createPostMoveJobs", {
                mediaId
            })
        }
    }
}

export class UrlImportSource extends ImportSource {
    public icon = "mdiLink" as const

    constructor(url: string) {
        super({ filename: url })
    }

    async import(p: importParams): Promise<void> {
        // Step 1: Generate file entry
        const mediaId = await query("urlCreatePreUploadMediaEntry", {
            url: this.filename,
            clusterName: p.cluster,
            tagIds: p.tags.map(t => t.id)
        })

        // Step 2: Create post upload jobs
        await query("createJob", {
            name: "importFromUrl",
            data: JSON.stringify({ id: mediaId, url: this.filename }),
            priority: 15
        })
    }
}
