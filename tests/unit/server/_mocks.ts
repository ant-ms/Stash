import path from "node:path"
import { mock } from "bun:test"

import {
    MEDIA_ROOT,
    PAGE_SIZE,
    SUBJECT_TYPES,
    THUMBNAIL_ROOT,
    TORRENT_ROOT
} from "../../../_frontend/src/lib/constants"

const FRONTEND_SRC = path.resolve(
    import.meta.dir,
    "../../../_frontend/src"
)

export const mockPrisma = {
    clusters: {
        findFirst: mock(async () => null as any),
        findMany: mock(async () => [] as any[])
    },
    credentials: {
        findFirst: mock(async () => null as any),
        create: mock(async (args: any) => args.data)
    },
    session: {
        create: mock(async (args: any) => ({
            token: args.data.token,
            expiresAt: args.data.expiresAt
        }))
    },
    groupedIntoNames: {
        findFirst: mock(async () => null as any),
        findUniqueOrThrow: mock(async () => ({ id: 1, name: "old" }) as any),
        create: mock(async (args: any) => args.data),
        update: mock(async (args: any) => args.data)
    },
    job: {
        update: mock(async () => ({}) as any),
        create: mock(async () => ({}) as any),
        findFirst: mock(async () => null as any),
        deleteMany: mock(async () => ({ count: 0 }) as any)
    },
    settingsKeyValuePairs: {
        upsert: mock(async (args: any) => args.create),
        findUniqueOrThrow: mock(async () => ({ key: "", value: "" }) as any)
    },
    scheduledJob: {
        findUnique: mock(async () => null as any),
        upsert: mock(async (args: any) => args.create)
    },
    story: {
        findUnique: mock(async () => null as any),
        findMany: mock(async () => [] as any[]),
        create: mock(async (args: any) => ({ id: 101, ...args.data }))
    },
    tags: {
        findUnique: mock(async () => null as any),
        update: mock(async () => ({}) as any),
        create: mock(async () => ({ id: 42 }) as any),
        delete: mock(async () => ({}) as any)
    },
    collapsedTags: {
        findMany: mock(async () => [] as any[]),
        create: mock(async (args: any) => args.data),
        delete: mock(async () => ({}) as any)
    },
    customIcon: {
        findMany: mock(async () => [] as any[]),
        create: mock(async (args: any) => ({ id: 1, ...args.data })),
        update: mock(async (args: any) => ({ id: args.where.id, ...args.data })),
        delete: mock(async () => ({}) as any)
    },
    smartTag: {
        findFirst: mock(async () => null as any),
        upsert: mock(async () => ({}) as any),
        delete: mock(async () => ({}) as any)
    },
    media: {
        findUnique: mock(async () => null as any),
        findUniqueOrThrow: mock(async () => ({ id: "m1", type: "image/png" }) as any),
        findMany: mock(async () => [] as any[]),
        create: mock(async (args: any) => args.data),
        update: mock(async () => ({}) as any),
        delete: mock(async () => ({}) as any)
    },
    $queryRaw: mock(async () => [] as any[]),
    $queryRawUnsafe: mock(async () => [] as any[]),
    $executeRawUnsafe: mock(async () => 0)
}

export const mockFs = {
    rm: mock(async () => undefined),
    symlink: mock(async () => undefined),
    readFile: mock(async () => Buffer.from("")),
    writeFile: mock(async () => undefined),
    rename: mock(async () => undefined),
    readdir: mock(async () => [] as any[]),
    copyFile: mock(async () => undefined),
    open: mock(async () => undefined as any),
    realpath: mock(async (p: string) => p),
    stat: mock(async () => ({ size: 0 }) as any),
    unlink: mock(async () => undefined),
    mkdir: mock(async () => undefined)
}

export const mockCreatePostUploadJobs = mock(async () => undefined)
export const mockCreatePreUploadMediaEntry = mock(async () => ({
    id: "pre-upload-1"
}))

export const mockBcrypt = mock(
    async ({ password, salt }: { costFactor: number; password: string; salt: any }) =>
        `bcrypt:${password}:${String(salt)}`
)

const MIME_MAP: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".mp4": "video/mp4",
    ".webm": "video/webm"
}

export const mockMimeLookup = mock((filePath: string) => {
    const ext = path.extname(filePath).toLowerCase()
    return MIME_MAP[ext] ?? false
})

// Register module mocks for local modules (absolute + $lib aliases)
mock.module(path.join(FRONTEND_SRC, "lib/server/prisma.ts"), () => ({
    default: mockPrisma
}))
mock.module("$lib/server/prisma", () => ({
    default: mockPrisma
}))
mock.module("$lib/constants", () => ({
    SUBJECT_TYPES,
    PAGE_SIZE,
    MEDIA_ROOT,
    THUMBNAIL_ROOT,
    TORRENT_ROOT
}))
mock.module(
    path.join(FRONTEND_SRC, "lib/server/actions/create-post-upload-jobs.ts"),
    () => ({
        createPostUploadJobs: mockCreatePostUploadJobs
    })
)
mock.module("$lib/server/actions/create-post-upload-jobs", () => ({
    createPostUploadJobs: mockCreatePostUploadJobs
}))
mock.module(
    path.join(FRONTEND_SRC, "lib/server/actions/create-pre-upload-media-entry.ts"),
    () => ({
        createPreUploadMediaEntry: mockCreatePreUploadMediaEntry
    })
)
mock.module("$lib/server/actions/create-pre-upload-media-entry", () => ({
    createPreUploadMediaEntry: mockCreatePreUploadMediaEntry
}))
const JOB_STATUS_MOCK = {
    JobStatus: {
        created: "created",
        running: "running",
        completed: "completed",
        failed: "failed"
    }
}
mock.module(path.join(FRONTEND_SRC, "generated/prisma/client.ts"), () => JOB_STATUS_MOCK)
mock.module(path.join(FRONTEND_SRC, "generated/prisma/client"), () => JOB_STATUS_MOCK)
mock.module("../../../generated/prisma/client", () => JOB_STATUS_MOCK)

// External package mocks so unit tests run without node_modules
mock.module("@sveltejs/kit", () => ({
    json: (data: unknown, init?: ResponseInit) =>
        new Response(JSON.stringify(data), {
            ...init,
            headers: {
                "content-type": "application/json",
                ...(init?.headers ?? {})
            }
        }),
    error: (status: number, body?: string | { message: string }) => {
        const message =
            typeof body === "string"
                ? body
                : (body?.message ?? `Error ${status}`)
        const err: any = new Error(message)
        err.status = status
        err.body = typeof body === "string" ? { message: body } : body
        return err
    }
}))
mock.module("hash-wasm", () => ({
    bcrypt: mockBcrypt
}))
mock.module("mime-types", () => ({
    default: { lookup: mockMimeLookup },
    lookup: mockMimeLookup
}))
mock.module("fs/promises", () => ({
    default: mockFs,
    ...mockFs
}))

export function resetAllMocks() {
    for (const value of Object.values(mockPrisma)) {
        if (typeof value === "function" && "mockClear" in value) {
            ;(value as any).mockClear()
        } else if (value && typeof value === "object") {
            for (const fn of Object.values(value)) {
                if (typeof fn === "function" && "mockClear" in fn) {
                    ;(fn as any).mockClear()
                }
            }
        }
    }
    for (const fn of Object.values(mockFs)) {
        if (typeof fn === "function" && "mockClear" in fn) {
            ;(fn as any).mockClear()
        }
    }
    mockCreatePostUploadJobs.mockClear()
    mockCreatePreUploadMediaEntry.mockClear()
    mockBcrypt.mockClear()
    mockMimeLookup.mockClear()
}

export function createMockCookies(initial: Record<string, string> = {}) {
    const store = new Map<string, string>(Object.entries(initial))
    const get = mock((name: string) => store.get(name))
    const set = mock((name: string, value: string, _opts?: any) => {
        store.set(name, value)
    })
    const del = mock((name: string, _opts?: any) => {
        store.delete(name)
    })

    return {
        cookies: {
            get,
            set,
            delete: del,
            getAll: mock(() =>
                Array.from(store.entries()).map(([name, value]) => ({
                    name,
                    value
                }))
            ),
            serialize: mock(() => "")
        } as any,
        store,
        get,
        set,
        delete: del
    }
}

export function createJsonRequest(body: unknown, url = "http://localhost/test") {
    return new Request(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    })
}
