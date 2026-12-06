import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import { Writable } from "stream";

const mockPrisma = {
  job: {
    findFirst: mock(),
    create: mock(),
    update: mock(),
  },
  media: {
    findFirst: mock(),
    findMany: mock(),
    findUniqueOrThrow: mock(),
    create: mock(),
    update: mock(),
  },
  smartTag: {
    findMany: mock(),
    findUnique: mock(),
    findFirst: mock(),
    update: mock(),
  },
  tags: {
    create: mock(),
    update: mock(),
  },
  mediaSourceReference: {
    findUnique: mock(),
    create: mock(),
  },
};

const writtenChunks: Buffer[] = [];
const fileCloseMock = mock(async () => {});
const fsOpenMock = mock(async () => ({
  createWriteStream: () =>
    new Writable({
      write(chunk, _encoding, cb) {
        writtenChunks.push(Buffer.from(chunk));
        cb();
      },
    }),
  close: fileCloseMock,
}));

const updateMediaMetadataOfFileMock = mock(async () => {});

mock.module("../../../_worker/prisma", () => ({
  default: mockPrisma,
}));

mock.module("fs/promises", () => ({
  default: {
    open: fsOpenMock,
  },
  open: fsOpenMock,
  realpath: mock(),
  stat: mock(),
  readFile: mock(),
  writeFile: mock(),
  readdir: mock(),
  copyFile: mock(),
  unlink: mock(),
  mkdir: mock(),
  rm: mock(),
  symlink: mock(),
}));

mock.module("../../../_worker/jobs/media/updateMediaMetadataFromFile", () => ({
  updateMediaMetadataOfFile: updateMediaMetadataOfFileMock,
}));

const { execute: executeCurlFromUrl } = await import(
  "../../../_worker/jobs/media/curlFromUrl"
);
const { execute: executeTriggerSmartTagSyncs } = await import(
  "../../../_worker/jobs/media/triggerSmartTagSyncs"
);
const { execute: executeSmartTagSync } = await import(
  "../../../_worker/jobs/media/smartTagSync"
);
const { execute: executeRegenerateAllMediaData } = await import(
  "../../../_worker/jobs/media/regenerateAllMediaData"
);

const originalFetch = globalThis.fetch;
const originalSetTimeout = globalThis.setTimeout;

const makeJob = (data: string, id = 1) =>
  ({
    id,
    name: "testJob",
    data,
    status: "running",
    priority: 0,
    debugMessages: [],
    completionPercentage: 0,
  }) as any;

const resetAllMocks = () => {
  for (const model of Object.values(mockPrisma)) {
    for (const fn of Object.values(model)) {
      fn.mockReset();
    }
  }
  writtenChunks.length = 0;
  fileCloseMock.mockClear();
  fsOpenMock.mockClear();
  updateMediaMetadataOfFileMock.mockReset();
};

describe("_worker/jobs/media", () => {
  let fetchMock: ReturnType<typeof mock>;

  beforeEach(() => {
    resetAllMocks();
    fetchMock = mock();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    globalThis.setTimeout = ((fn: (...args: any[]) => void) => {
      fn();
      return 0 as any;
    }) as typeof setTimeout;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    globalThis.setTimeout = originalSetTimeout;
  });

  describe("curlFromUrl", () => {
    it("fails job and throws on invalid JSON, missing id, missing url, or missing media", async () => {
      await expect(executeCurlFromUrl(makeJob("{bad-json"))).rejects.toThrow(
        "Invalid job data",
      );
      expect(mockPrisma.job.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({ status: "failed" }),
        }),
      );

      await expect(
        executeCurlFromUrl(makeJob(JSON.stringify({ url: "https://x.test/a.jpg" }))),
      ).rejects.toThrow("Invalid job data: missing id");

      await expect(
        executeCurlFromUrl(makeJob(JSON.stringify({ id: "m1" }))),
      ).rejects.toThrow("Invalid job data: missing url");

      mockPrisma.media.findFirst.mockResolvedValueOnce(null);
      await expect(
        executeCurlFromUrl(
          makeJob(JSON.stringify({ id: "m1", url: "https://x.test/a.jpg" })),
        ),
      ).rejects.toThrow("No media with given id");
    });

    it("fails job on non-OK HTTP response or text/html content-type", async () => {
      mockPrisma.media.findFirst.mockResolvedValue({ id: "m1" });
      mockPrisma.media.findUniqueOrThrow.mockResolvedValue({
        id: "m1",
        type: "image/jpeg",
      });

      fetchMock.mockResolvedValueOnce(
        new Response("Not Found", { status: 404, statusText: "Not Found" }),
      );
      await expect(
        executeCurlFromUrl(
          makeJob(JSON.stringify({ id: "m1", url: "https://x.test/missing.jpg" })),
        ),
      ).rejects.toThrow("HTTP fetch failed: 404");

      fetchMock.mockResolvedValueOnce(
        new Response("<html>login</html>", {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
      await expect(
        executeCurlFromUrl(
          makeJob(JSON.stringify({ id: "m1", url: "https://x.test/page" })),
        ),
      ).rejects.toThrow("Cannot import an HTML page as media.");
    });

    it("downloads media, updates media type when content-type differs, and queues metadata job", async () => {
      mockPrisma.media.findFirst.mockResolvedValueOnce({ id: "media-42" });
      mockPrisma.media.findUniqueOrThrow.mockResolvedValueOnce({
        id: "media-42",
        type: "image/jpeg",
      });

      fetchMock.mockResolvedValueOnce(
        new Response("binary-png-bytes", {
          status: 200,
          headers: { "content-type": "image/png; charset=binary" },
        }),
      );

      await executeCurlFromUrl(
        makeJob(
          JSON.stringify({ id: "media-42", url: "https://cdn.test/img.png" }),
          10,
        ),
      );

      expect(mockPrisma.media.update).toHaveBeenCalledWith({
        where: { id: "media-42" },
        data: { type: "image/png" },
      });
      expect(Buffer.concat(writtenChunks).toString()).toBe("binary-png-bytes");
      expect(fileCloseMock).toHaveBeenCalledTimes(1);
      expect(mockPrisma.job.create).toHaveBeenCalledWith({
        data: {
          name: "updateMediaMetadataFromFile",
          data: JSON.stringify({ id: "media-42", initial: true }),
          priority: 15,
        },
      });
    });
  });

  describe("triggerSmartTagSyncs", () => {
    it("queues smartTagSync for non-pool tags when no active job exists and skips duplicates", async () => {
      mockPrisma.smartTag.findMany.mockResolvedValueOnce([
        { id: 1, tagId: 10, isPool: false, lastSyncAt: null },
        { id: 2, tagId: 20, isPool: false, lastSyncAt: null },
      ]);
      mockPrisma.job.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 99, status: "running" });

      await executeTriggerSmartTagSyncs(makeJob("{}"));

      expect(mockPrisma.job.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.job.create).toHaveBeenCalledWith({
        data: {
          name: "smartTagSync",
          data: JSON.stringify({ smartTagId: 1 }),
          priority: 0,
        },
      });
    });

    it("throttles stale pool smartTags (>2 months old) unless today matches (id % 28) + 1", async () => {
      const todayDay = new Date().getDate();
      // Pick an id whose targetDay matches todayDay (if todayDay <= 28) and one that doesn't
      const mismatchId = todayDay === 1 ? 1 : 0; // (1 % 28)+1 = 2 !== 1; (0 % 28)+1 = 1 !== todayDay
      const threeMonthsAgo = new Date(Date.now() - 95 * 24 * 60 * 60 * 1000);
      const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

      mockPrisma.smartTag.findMany.mockResolvedValueOnce([
        { id: mismatchId, tagId: 100, isPool: true, lastSyncAt: null },
        { id: 50, tagId: 101, isPool: true, lastSyncAt: null },
        { id: mismatchId, tagId: 102, isPool: true, lastSyncAt: threeMonthsAgo },
      ]);

      mockPrisma.media.findFirst
        .mockResolvedValueOnce({ date: threeMonthsAgo }) // stale -> skipped
        .mockResolvedValueOnce({ date: twoDaysAgo }) // recent -> synced
        .mockResolvedValueOnce(null); // no media, stale lastSyncAt -> skipped

      mockPrisma.job.findFirst.mockResolvedValue(null);

      await executeTriggerSmartTagSyncs(makeJob("{}"));

      expect(mockPrisma.job.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.job.create).toHaveBeenCalledWith({
        data: {
          name: "smartTagSync",
          data: JSON.stringify({ smartTagId: 50 }),
          priority: 0,
        },
      });
    });
  });

  describe("smartTagSync", () => {
    const baseSmartTag = {
      id: 7,
      tagId: 70,
      mediaSourceId: 3,
      query: "nature",
      isPool: false,
      tag: {
        id: 70,
        tag: "nature",
        clusters: [{ id: 5 }],
      },
      mediaSource: {
        id: 3,
        name: "TestSource",
        baseUrl: "https://source.test",
        searchEndpoint: "/posts.json",
        queryParam: "q",
        authType: "none",
        mapping: JSON.stringify({
          idPath: "id",
          urlPath: "url",
          previewUrlPath: "preview",
          tagsPath: "tags",
          tagsFormat: "array",
          poolsPath: "pools",
          md5Path: "md5",
          widthPath: "w",
          heightPath: "h",
          pageParam: "page",
          pageStart: 1,
          poolNameEndpoint: "/pools/{id}.json",
          poolNamePath: "name",
        }),
      },
    };

    it("throws on invalid job JSON or missing SmartTag", async () => {
      await expect(executeSmartTagSync(makeJob("not-json"))).rejects.toThrow(
        "Invalid job data: missing smartTagId",
      );

      mockPrisma.smartTag.findUnique.mockResolvedValueOnce(null);
      await expect(
        executeSmartTagSync(makeJob(JSON.stringify({ smartTagId: 999 }))),
      ).rejects.toThrow("SmartTag not found");
    });

    it("syncs new media, deduplicates by md5, resolves pool tags, and transitions syncing -> idle", async () => {
      mockPrisma.smartTag.findUnique.mockResolvedValueOnce(baseSmartTag);

      // Page 1 returns two items (one brand new with pool, one existing by md5); Page 2 returns empty
      fetchMock
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify([
              {
                id: "1001",
                url: "https://cdn.test/1001.mp4",
                preview: "https://cdn.test/1001_p.jpg",
                tags: ["nature"],
                pools: ["99"],
                md5: "hash-new",
                w: 1280,
                h: 720,
              },
              {
                id: "1002",
                url: "https://cdn.test/1002.png",
                preview: "https://cdn.test/1002_p.jpg",
                tags: ["nature"],
                pools: [],
                md5: "hash-existing",
                w: 800,
                h: 600,
              },
            ]),
            { status: 200 },
          ),
        )
        // Pool name resolution for pool 99
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ name: "Forest_Series" }), {
            status: 200,
          }),
        )
        // Page 2 empty -> stops pagination
        .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));

      mockPrisma.mediaSourceReference.findUnique.mockResolvedValue(null);
      mockPrisma.smartTag.findFirst.mockResolvedValueOnce(null);
      mockPrisma.tags.create.mockResolvedValueOnce({ id: 701 });

      mockPrisma.media.findFirst
        .mockResolvedValueOnce(null) // hash-new not in DB
        .mockResolvedValueOnce({ id: "existing-media-id" }); // hash-existing already in DB

      mockPrisma.media.create.mockResolvedValueOnce({ id: "new-media-id" });

      await executeSmartTagSync(makeJob(JSON.stringify({ smartTagId: 7 })));

      // Status transitions: syncing -> idle
      expect(mockPrisma.smartTag.update).toHaveBeenNthCalledWith(1, {
        where: { id: 7 },
        data: { status: "syncing", lastError: null },
      });
      expect(mockPrisma.smartTag.update).toHaveBeenNthCalledWith(2, {
        where: { id: 7 },
        data: expect.objectContaining({
          status: "idle",
          lastError: null,
          lastSyncAt: expect.any(Date),
        }),
      });

      // Created pool tag with resolved name
      expect(mockPrisma.tags.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tag: "Forest Series",
            parentId: 70,
          }),
        }),
      );

      // Created new media with video/mp4 type and queued curlFromUrl only for new media
      expect(mockPrisma.media.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.media.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: "TestSource - 1001",
            type: "video/mp4",
            clustersId: 5,
          }),
        }),
      );
      expect(mockPrisma.job.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.job.create).toHaveBeenCalledWith({
        data: {
          name: "curlFromUrl",
          data: JSON.stringify({
            id: "new-media-id",
            url: "https://cdn.test/1001.mp4",
          }),
          priority: 5,
        },
      });
      expect(mockPrisma.mediaSourceReference.create).toHaveBeenCalledTimes(2);
    });

    it("sets status to error with lastError and rethrows when fetch fails", async () => {
      mockPrisma.smartTag.findUnique.mockResolvedValueOnce(baseSmartTag);
      fetchMock.mockResolvedValueOnce(
        new Response("Bad Gateway", { status: 502, statusText: "Bad Gateway" }),
      );

      await expect(
        executeSmartTagSync(makeJob(JSON.stringify({ smartTagId: 7 }))),
      ).rejects.toThrow("Fetch failed: 502 Bad Gateway");

      expect(mockPrisma.smartTag.update).toHaveBeenLastCalledWith({
        where: { id: 7 },
        data: {
          status: "error",
          lastError: "Fetch failed: 502 Bad Gateway",
        },
      });
    });
  });

  describe("regenerateAllMediaData", () => {
    it("updates metadata for all media, records per-item errors, and updates completion percentage", async () => {
      mockPrisma.media.findMany.mockResolvedValueOnce([
        { id: "m1" },
        { id: "m2" },
      ]);
      updateMediaMetadataOfFileMock
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error("corrupt file"));

      await executeRegenerateAllMediaData(makeJob("{}", 42));

      expect(updateMediaMetadataOfFileMock).toHaveBeenCalledTimes(2);
      expect(mockPrisma.job.update).toHaveBeenCalledWith({
        where: { id: 42 },
        data: {
          debugMessages: {
            push: ["Could not update metadata for media ID m2: corrupt file"],
          },
        },
      });
      expect(mockPrisma.job.update).toHaveBeenCalledWith({
        where: { id: 42 },
        data: { completionPercentage: 100 },
      });
    });
  });
});
