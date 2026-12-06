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
    findUnique: mock(),
    findUniqueOrThrow: mock(),
    update: mock(),
  },
  clusters: {
    findFirstOrThrow: mock(),
  },
  tags: {
    findMany: mock(),
  },
  $queryRaw: mock(),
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
const fsRealpathMock = mock(async (p: string) => `/abs/${p.replace(/^\.\//, "")}`);
const fsStatMock = mock(async () => ({ size: 12345 }));
const fsReadFileMock = mock(async () => Buffer.from("fake-image-bytes"));
const fsReaddirMock = mock(async () => [] as string[]);
const fsCopyFileMock = mock(async () => {});
const fsUnlinkMock = mock(async () => {});
const fsMkdirMock = mock(async () => {});
const fsRmMock = mock(async () => {});
const fsSymlinkMock = mock(async () => {});

const fsMockObj = {
  open: fsOpenMock,
  realpath: fsRealpathMock,
  stat: fsStatMock,
  readFile: fsReadFileMock,
  readdir: fsReaddirMock,
  copyFile: fsCopyFileMock,
  unlink: fsUnlinkMock,
  mkdir: fsMkdirMock,
  rm: fsRmMock,
  symlink: fsSymlinkMock,
};

const execSyncMock = mock();

type HandlerMap = Record<string, (...args: any[]) => void>;
let ffmpegRunBehavior: (handlers: HandlerMap) => void = (h) => h.end?.();
let lastFfmpegChain: any = null;

const createFfmpegChain = () => {
  const handlers: HandlerMap = {};
  const chain: any = {
    calls: [] as Array<{ method: string; args: any[] }>,
    addOption(...args: any[]) {
      chain.calls.push({ method: "addOption", args });
      return chain;
    },
    input(val: string) {
      chain.calls.push({ method: "input", args: [val] });
      return chain;
    },
    noVideo() {
      chain.calls.push({ method: "noVideo", args: [] });
      return chain;
    },
    audioFilters(val: string) {
      chain.calls.push({ method: "audioFilters", args: [val] });
      return chain;
    },
    complexFilter(val: any) {
      chain.calls.push({ method: "complexFilter", args: [val] });
      return chain;
    },
    output(val: string) {
      chain.calls.push({ method: "output", args: [val] });
      return chain;
    },
    outputOptions(val: any) {
      chain.calls.push({ method: "outputOptions", args: [val] });
      return chain;
    },
    on(event: string, cb: (...args: any[]) => void) {
      handlers[event] = cb;
      return chain;
    },
    run() {
      chain.calls.push({ method: "run", args: [] });
      ffmpegRunBehavior(handlers);
      return chain;
    },
  };
  lastFfmpegChain = chain;
  return chain;
};

const ffprobeMock = mock((_path: string, cb: (err: any, meta: any) => void) => {
  cb(null, { streams: [{ codec_type: "audio" }] });
});

const ffmpegMock = Object.assign(
  mock((_input?: string) => createFfmpegChain()),
  { ffprobe: ffprobeMock },
);

const generateObjectMock = mock();
const openrouterMock = mock((model: string) => ({ provider: "openrouter", model }));

mock.module("../../../_worker/prisma", () => ({
  default: mockPrisma,
}));

mock.module("fs/promises", () => ({
  default: fsMockObj,
  ...fsMockObj,
}));

mock.module("node:fs/promises", () => ({
  default: fsMockObj,
  ...fsMockObj,
}));

mock.module("child_process", () => ({
  execSync: execSyncMock,
}));

mock.module("fluent-ffmpeg", () => ({
  default: ffmpegMock,
}));

mock.module("ai", () => ({
  generateObject: generateObjectMock,
  generateText: mock(),
}));

mock.module("@openrouter/ai-sdk-provider", () => ({
  openrouter: openrouterMock,
  createOpenRouter: mock(),
}));

const { execute: executeImportFromUrl } = await import(
  "../../../_worker/jobs/media/importFromUrl"
);
const { execute: executeCreateMediaThumbnail } = await import(
  "../../../_worker/jobs/media/createMediaThumbnail"
);
const { execute: executeCreateMediaSeekThumbnails } = await import(
  "../../../_worker/jobs/media/createMediaSeekThumbnails"
);
const { execute: executeGatherPerceivedLoudness } = await import(
  "../../../_worker/jobs/media/gatherPerceivedLoudness"
);
const { execute: executeRebuildSymlinks } = await import(
  "../../../_worker/jobs/media/rebuildSymlinks"
);
const {
  execute: executeUpdateMediaMetadataFromFile,
  updateMediaMetadataOfFile,
} = await import("../../../_worker/jobs/media/updateMediaMetadataFromFile?real=1");
const { execute: executeAttemptManualTagging } = await import(
  "../../../_worker/jobs/media/attemptManualTagging"
);

const originalFetch = globalThis.fetch;
const originalBunSpawn = Bun.spawn;
const originalVisualAiModel = process.env.VISUAL_AI_MODEL;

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
  for (const value of Object.values(mockPrisma)) {
    if (typeof value === "function" && "mockReset" in value) {
      (value as any).mockReset();
    } else if (value && typeof value === "object") {
      for (const fn of Object.values(value)) {
        if (typeof fn === "function" && "mockReset" in fn) {
          (fn as any).mockReset();
        }
      }
    }
  }
  writtenChunks.length = 0;
  fileCloseMock.mockClear();
  fsOpenMock.mockClear();
  fsRealpathMock.mockReset();
  fsRealpathMock.mockImplementation(async (p: string) => `/abs/${p.replace(/^\.\//, "")}`);
  fsStatMock.mockReset();
  fsStatMock.mockImplementation(async () => ({ size: 12345 }));
  fsReadFileMock.mockReset();
  fsReadFileMock.mockImplementation(async () => Buffer.from("fake-image-bytes"));
  fsReaddirMock.mockReset();
  fsReaddirMock.mockImplementation(async () => []);
  fsCopyFileMock.mockClear();
  fsUnlinkMock.mockClear();
  fsMkdirMock.mockClear();
  fsRmMock.mockClear();
  fsSymlinkMock.mockClear();
  execSyncMock.mockReset();
  ffmpegMock.mockClear();
  ffprobeMock.mockReset();
  ffprobeMock.mockImplementation((_p: string, cb: any) =>
    cb(null, { streams: [{ codec_type: "audio" }] }),
  );
  ffmpegRunBehavior = (h) => h.end?.();
  lastFfmpegChain = null;
  generateObjectMock.mockReset();
  openrouterMock.mockClear();
};

describe("_worker/jobs/media (remaining jobs)", () => {
  let fetchMock: ReturnType<typeof mock>;
  let spawnMock: ReturnType<typeof mock>;

  beforeEach(() => {
    resetAllMocks();
    fetchMock = mock();
    spawnMock = mock();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    (Bun as any).spawn = spawnMock;
    process.env.VISUAL_AI_MODEL = "openai/gpt-4o-mini";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    (Bun as any).spawn = originalBunSpawn;
    if (originalVisualAiModel === undefined) {
      delete process.env.VISUAL_AI_MODEL;
    } else {
      process.env.VISUAL_AI_MODEL = originalVisualAiModel;
    }
  });

  describe("importFromUrl", () => {
    it("fails job and throws on invalid JSON, missing id, missing url, or missing media", async () => {
      await expect(executeImportFromUrl(makeJob("{bad", 1))).rejects.toThrow(
        "Invalid job data",
      );
      await expect(
        executeImportFromUrl(makeJob(JSON.stringify({ url: "https://a.com" }), 2)),
      ).rejects.toThrow("missing id");
      await expect(
        executeImportFromUrl(makeJob(JSON.stringify({ id: "m1" }), 3)),
      ).rejects.toThrow("missing url");

      mockPrisma.media.findFirst.mockResolvedValueOnce(null);
      await expect(
        executeImportFromUrl(
          makeJob(JSON.stringify({ id: "m1", url: "https://a.com/v.mp4" }), 4),
        ),
      ).rejects.toThrow("No media with given id");

      expect(mockPrisma.job.update).toHaveBeenCalledTimes(4);
    });

    it("downloads via yt-dlp, updates title and detected type, and queues metadata job", async () => {
      mockPrisma.media.findFirst.mockResolvedValueOnce({ id: "m1" });
      mockPrisma.media.findUniqueOrThrow.mockResolvedValueOnce({
        id: "m1",
        name: "old-name",
        type: "application/octet-stream",
      });

      let capturedTmpPrefix = "";
      spawnMock.mockImplementation((cmd: string[]) => {
        if (cmd.includes("--print")) {
          return {
            stdout: new Response("Cool Video Title\n").body,
            stderr: new Response("").body,
            exited: Promise.resolve(0),
          };
        }
        const outIdx = cmd.indexOf("-o");
        const template = cmd[outIdx + 1]; // /tmp/<uuid>.%(ext)s
        capturedTmpPrefix = template.replace("/tmp/", "").replace(".%(ext)s", "");
        return {
          stdout: new Response("").body,
          stderr: new Response("").body,
          exited: Promise.resolve(0),
        };
      });

      fsReaddirMock.mockImplementationOnce(async () => [`${capturedTmpPrefix}.mp4`]);

      await executeImportFromUrl(
        makeJob(JSON.stringify({ id: "m1", url: "https://example.com/watch?v=1" }), 10),
      );

      expect(mockPrisma.media.update).toHaveBeenCalledWith({
        where: { id: "m1" },
        data: { name: "Cool Video Title" },
      });
      expect(fsCopyFileMock).toHaveBeenCalledWith(
        `/tmp/${capturedTmpPrefix}.mp4`,
        "media/m1",
      );
      expect(fsUnlinkMock).toHaveBeenCalledWith(`/tmp/${capturedTmpPrefix}.mp4`);
      expect(mockPrisma.media.update).toHaveBeenCalledWith({
        where: { id: "m1" },
        data: { type: "video/mp4" },
      });
      expect(mockPrisma.job.create).toHaveBeenCalledWith({
        data: {
          name: "updateMediaMetadataFromFile",
          data: JSON.stringify({ id: "m1", initial: true }),
          priority: 15,
        },
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("falls back to direct fetch when yt-dlp fails and streams body to disk", async () => {
      mockPrisma.media.findFirst.mockResolvedValueOnce({ id: "m2" });
      mockPrisma.media.findUniqueOrThrow.mockResolvedValueOnce({
        id: "m2",
        name: "pic",
        type: "application/octet-stream",
      });

      spawnMock.mockImplementation(() => {
        throw new Error("yt-dlp not installed");
      });

      fetchMock.mockResolvedValueOnce(
        new Response("image-data", {
          status: 200,
          headers: { "content-type": "image/png; charset=utf-8" },
        }),
      );

      await executeImportFromUrl(
        makeJob(JSON.stringify({ id: "m2", url: "https://example.com/pic.png" }), 11),
      );

      expect(mockPrisma.media.update).toHaveBeenCalledWith({
        where: { id: "m2" },
        data: { type: "image/png" },
      });
      expect(Buffer.concat(writtenChunks).toString()).toBe("image-data");
      expect(fileCloseMock).toHaveBeenCalledTimes(1);
      expect(mockPrisma.job.create).toHaveBeenCalledTimes(1);
    });

    it("fails job when direct fetch returns non-OK or text/html", async () => {
      spawnMock.mockImplementation(() => ({
        stdout: new Response("").body,
        stderr: new Response("fail").body,
        exited: Promise.resolve(1),
      }));

      mockPrisma.media.findFirst.mockResolvedValueOnce({ id: "m3" });
      mockPrisma.media.findUniqueOrThrow.mockResolvedValueOnce({
        id: "m3",
        name: "x",
        type: "video/mp4",
      });
      fetchMock.mockResolvedValueOnce(new Response("Not Found", { status: 404 }));

      await expect(
        executeImportFromUrl(
          makeJob(JSON.stringify({ id: "m3", url: "https://example.com/404" }), 12),
        ),
      ).rejects.toThrow("HTTP fetch failed: 404");

      mockPrisma.media.findFirst.mockResolvedValueOnce({ id: "m4" });
      mockPrisma.media.findUniqueOrThrow.mockResolvedValueOnce({
        id: "m4",
        name: "y",
        type: "video/mp4",
      });
      fetchMock.mockResolvedValueOnce(
        new Response("<html></html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
      );

      await expect(
        executeImportFromUrl(
          makeJob(JSON.stringify({ id: "m4", url: "https://example.com/page" }), 13),
        ),
      ).rejects.toThrow("Cannot import an HTML page as media.");
    });
  });

  describe("createMediaThumbnail", () => {
    it("fails job on missing id or missing media", async () => {
      await expect(
        executeCreateMediaThumbnail(makeJob(JSON.stringify({}), 20)),
      ).rejects.toThrow();
      mockPrisma.media.findFirst.mockResolvedValueOnce(null);
      await expect(
        executeCreateMediaThumbnail(makeJob(JSON.stringify({ id: "missing" }), 21)),
      ).rejects.toThrow();
      expect(mockPrisma.job.update).toHaveBeenCalledTimes(2);
    });

    it("generates thumbnail without -ss for images", async () => {
      mockPrisma.media.findFirst.mockResolvedValueOnce({ id: "img1" });
      mockPrisma.media.findUniqueOrThrow.mockResolvedValueOnce({
        id: "img1",
        type: "image/jpeg",
      });
      mockPrisma.clusters.findFirstOrThrow.mockResolvedValueOnce({ name: "Photos" });

      await executeCreateMediaThumbnail(makeJob(JSON.stringify({ id: "img1" }), 22));

      expect(lastFfmpegChain.calls).toContainEqual({
        method: "output",
        args: ["./thumbnails/img1.webp"],
      });
      expect(lastFfmpegChain.calls).toContainEqual({
        method: "outputOptions",
        args: [["-vframes 1"]],
      });
    });

    it("uses -ss 7 (or half duration) for normal cluster videos and -ss 30 for Studios", async () => {
      // Normal cluster, long video -> -ss 7
      mockPrisma.media.findFirst.mockResolvedValueOnce({ id: "v1" });
      mockPrisma.media.findUniqueOrThrow.mockResolvedValueOnce({
        id: "v1",
        type: "video/mp4",
      });
      mockPrisma.clusters.findFirstOrThrow.mockResolvedValueOnce({ name: "Clips" });
      execSyncMock.mockReturnValueOnce(
        Buffer.from(JSON.stringify([{ ImageWidth: 1920, ImageHeight: 1080, Duration: "00:01:00" }])),
      );

      await executeCreateMediaThumbnail(makeJob(JSON.stringify({ id: "v1" }), 23));
      expect(lastFfmpegChain.calls).toContainEqual({
        method: "outputOptions",
        args: [["-ss 7", "-vframes 1"]],
      });

      // Studios cluster, short video (20s < 30s) -> -ss 10.0
      mockPrisma.media.findFirst.mockResolvedValueOnce({ id: "v2" });
      mockPrisma.media.findUniqueOrThrow.mockResolvedValueOnce({
        id: "v2",
        type: "video/mp4",
      });
      mockPrisma.clusters.findFirstOrThrow.mockResolvedValueOnce({ name: "Studios" });
      execSyncMock.mockReturnValueOnce(
        Buffer.from(JSON.stringify([{ ImageWidth: 1920, ImageHeight: 1080, Duration: "00:00:20" }])),
      );

      await executeCreateMediaThumbnail(makeJob(JSON.stringify({ id: "v2" }), 24));
      expect(lastFfmpegChain.calls).toContainEqual({
        method: "outputOptions",
        args: [["-ss 10.0", "-vframes 1"]],
      });
    });
  });

  describe("createMediaSeekThumbnails", () => {
    it("fails job on missing id, missing media, or non-video media", async () => {
      await expect(
        executeCreateMediaSeekThumbnails(makeJob(JSON.stringify({}), 30)),
      ).rejects.toThrow();

      mockPrisma.media.findFirst.mockResolvedValueOnce(null);
      await expect(
        executeCreateMediaSeekThumbnails(makeJob(JSON.stringify({ id: "m1" }), 31)),
      ).rejects.toThrow();

      mockPrisma.media.findFirst.mockResolvedValueOnce({ id: "m2", type: "image/png" });
      await expect(
        executeCreateMediaSeekThumbnails(makeJob(JSON.stringify({ id: "m2" }), 32)),
      ).rejects.toThrow();

      expect(mockPrisma.job.update).toHaveBeenCalledTimes(3);
    });

    it("runs ffmpeg with vaapi options, reports progress, and resolves on end", async () => {
      mockPrisma.media.findFirst.mockResolvedValueOnce({ id: "vid1", type: "video/mp4" });
      ffmpegRunBehavior = (h) => {
        h.progress?.({ percent: 42 });
        h.end?.();
      };

      await executeCreateMediaSeekThumbnails(makeJob(JSON.stringify({ id: "vid1" }), 33));

      expect(lastFfmpegChain.calls).toContainEqual({
        method: "output",
        args: ["./thumbnails/vid1_seek.webm"],
      });
      expect(mockPrisma.job.update).toHaveBeenCalledWith({
        where: { id: 33 },
        data: { completionPercentage: 42 },
      });
    });

    it("marks job failed when ffmpeg emits error", async () => {
      mockPrisma.media.findFirst.mockResolvedValueOnce({ id: "vid2", type: "video/mp4" });
      ffmpegRunBehavior = (h) => {
        h.error?.(new Error("vaapi failed"));
      };

      await executeCreateMediaSeekThumbnails(makeJob(JSON.stringify({ id: "vid2" }), 34));

      expect(mockPrisma.job.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 34 },
          data: expect.objectContaining({ status: "failed" }),
        }),
      );
    });
  });

  describe("gatherPerceivedLoudness", () => {
    it("fails job and throws on invalid JSON, missing id, missing media, or non-video", async () => {
      await expect(executeGatherPerceivedLoudness(makeJob("{bad", 40))).rejects.toThrow(
        "Invalid job data",
      );
      await expect(
        executeGatherPerceivedLoudness(makeJob(JSON.stringify({}), 41)),
      ).rejects.toThrow("missing id");

      mockPrisma.media.findUnique.mockResolvedValueOnce(null);
      await expect(
        executeGatherPerceivedLoudness(makeJob(JSON.stringify({ id: "m1" }), 42)),
      ).rejects.toThrow("No media with given id");

      mockPrisma.media.findUnique.mockResolvedValueOnce({ id: "m2", type: "image/png" });
      await expect(
        executeGatherPerceivedLoudness(makeJob(JSON.stringify({ id: "m2" }), 43)),
      ).rejects.toThrow("Can only process videos");
    });

    it("sets suggestedVolumePercent to 100 and completes when no audio stream exists", async () => {
      mockPrisma.media.findUnique.mockResolvedValueOnce({ id: "v1", type: "video/mp4" });
      ffprobeMock.mockImplementationOnce((_p: string, cb: any) =>
        cb(null, { streams: [{ codec_type: "video" }] }),
      );

      await executeGatherPerceivedLoudness(makeJob(JSON.stringify({ id: "v1" }), 44));

      expect(mockPrisma.media.update).toHaveBeenCalledWith({
        where: { id: "v1" },
        data: { suggestedVolumePercent: 100 },
      });
      expect(mockPrisma.job.update).toHaveBeenCalledWith({
        where: { id: 44 },
        data: {
          status: "completed",
          debugMessages: ["No audio stream found. Skipping loudness analysis."],
        },
      });
    });

    it("parses loudnorm JSON from stderr, updates suggestedVolumePercent, and completes job", async () => {
      mockPrisma.media.findUnique.mockResolvedValueOnce({ id: "v2", type: "video/mp4" });
      ffmpegRunBehavior = (h) => {
        h.stderr?.(
          'some ffmpeg log\n{"input_i": "-24.0", "input_tp": "-4.0", "offset": "0.0"}\n',
        );
        h.end?.();
      };

      await executeGatherPerceivedLoudness(makeJob(JSON.stringify({ id: "v2" }), 45));

      expect(mockPrisma.media.update).toHaveBeenCalledWith({
        where: { id: "v2" },
        data: { suggestedVolumePercent: expect.any(Number) },
      });
      const updatedPercent = mockPrisma.media.update.mock.calls[0][0].data.suggestedVolumePercent;
      expect(updatedPercent).toBeGreaterThanOrEqual(0);
      expect(updatedPercent).toBeLessThanOrEqual(200);
      expect(mockPrisma.job.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 45 },
          data: expect.objectContaining({ status: "completed" }),
        }),
      );
    });

    it("fails job and throws when loudnorm JSON is missing from stderr", async () => {
      mockPrisma.media.findUnique.mockResolvedValueOnce({ id: "v3", type: "video/mp4" });
      ffmpegRunBehavior = (h) => {
        h.stderr?.("no json here");
        h.end?.();
      };

      await expect(
        executeGatherPerceivedLoudness(makeJob(JSON.stringify({ id: "v3" }), 46)),
      ).rejects.toThrow("Loudness data not found");
    });
  });

  describe("rebuildSymlinks", () => {
    it("clears old hierarchy and creates symlinks only for video rows", async () => {
      fsReaddirMock.mockResolvedValueOnce(["old_dir", "old_file"]);
      mockPrisma.$queryRaw.mockResolvedValueOnce([
        {
          tagId: 10,
          tagName: "Action",
          mediaId: "m1",
          mediaName: "Part 1/2",
          mediaType: "video/mp4",
        },
        {
          tagId: 10,
          tagName: "Action",
          mediaId: "m2",
          mediaName: "Poster",
          mediaType: "image/jpeg",
        },
      ]);

      await executeRebuildSymlinks(makeJob("{}", 50));

      expect(fsMkdirMock).toHaveBeenCalledWith("./hierarchy", { recursive: true });
      expect(fsRmMock).toHaveBeenCalledWith("hierarchy/old_dir", {
        recursive: true,
        force: true,
      });
      expect(fsRmMock).toHaveBeenCalledWith("hierarchy/old_file", {
        recursive: true,
        force: true,
      });
      expect(fsMkdirMock).toHaveBeenCalledWith("hierarchy/Action_10", {
        recursive: true,
      });
      expect(fsSymlinkMock).toHaveBeenCalledTimes(1);
      expect(fsSymlinkMock).toHaveBeenCalledWith(
        "media/m1",
        "hierarchy/Action_10/Part 1 - 2_m1.mp4",
      );
    });
  });

  describe("updateMediaMetadataFromFile", () => {
    it("fails job on missing id or missing media", async () => {
      await expect(
        executeUpdateMediaMetadataFromFile(makeJob(JSON.stringify({}), 60)),
      ).rejects.toThrow();

      mockPrisma.media.findFirst.mockResolvedValueOnce(null);
      await expect(
        executeUpdateMediaMetadataFromFile(makeJob(JSON.stringify({ id: "m1" }), 61)),
      ).rejects.toThrow();

      expect(mockPrisma.job.update).toHaveBeenCalledTimes(2);
    });

    it("updates metadata without creating jobs when initial is false", async () => {
      mockPrisma.media.findFirst.mockResolvedValueOnce({ id: "m1" });
      execSyncMock.mockReturnValueOnce(
        Buffer.from(
          JSON.stringify([
            {
              MIMEType: "image/png",
              ImageWidth: 800,
              ImageHeight: 600,
            },
          ]),
        ),
      );

      await executeUpdateMediaMetadataFromFile(
        makeJob(JSON.stringify({ id: "m1", initial: false }), 62),
      );

      expect(mockPrisma.media.update).toHaveBeenCalledWith({
        where: { id: "m1" },
        data: {
          type: "image/png",
          width: 800,
          height: 600,
          duration: -1,
          sizeBytes: 12345,
        },
      });
      expect(mockPrisma.job.create).not.toHaveBeenCalled();
    });

    it("updates metadata with createdDate from filename and queues video post-processing jobs when initial is true", async () => {
      mockPrisma.media.findUniqueOrThrow.mockResolvedValueOnce({
        id: "v1",
        name: "clip_2024-05-12_final.mp4",
      });
      execSyncMock.mockReturnValueOnce(
        Buffer.from(
          JSON.stringify([
            {
              MIMEType: "video/mp4",
              ImageWidth: 1920,
              ImageHeight: 1080,
              Duration: "00:02:00",
            },
          ]),
        ),
      );

      await updateMediaMetadataOfFile("v1", true);

      expect(mockPrisma.media.update).toHaveBeenCalledWith({
        where: { id: "v1" },
        data: expect.objectContaining({
          type: "video/mp4",
          width: 1920,
          height: 1080,
          duration: 120,
          sizeBytes: 12345,
          createdDate: new Date("2024-05-12"),
        }),
      });
      expect(mockPrisma.job.create).toHaveBeenCalledTimes(3);
      expect(mockPrisma.job.create).toHaveBeenCalledWith({
        data: {
          name: "createMediaThumbnail",
          data: JSON.stringify({ id: "v1" }),
          priority: 10,
        },
      });
      expect(mockPrisma.job.create).toHaveBeenCalledWith({
        data: {
          name: "createMediaSeekThumbnails",
          data: JSON.stringify({ id: "v1" }),
        },
      });
      expect(mockPrisma.job.create).toHaveBeenCalledWith({
        data: {
          name: "gatherPerceivedLoudness",
          data: JSON.stringify({ id: "v1" }),
        },
      });
    });
  });

  describe("attemptManualTagging", () => {
    it("fails job on missing id, missing media, or non-image media", async () => {
      await expect(
        executeAttemptManualTagging(makeJob(JSON.stringify({}), 70)),
      ).rejects.toThrow();

      mockPrisma.media.findFirst.mockResolvedValueOnce(null);
      await expect(
        executeAttemptManualTagging(makeJob(JSON.stringify({ id: "m1" }), 71)),
      ).rejects.toThrow();

      mockPrisma.media.findFirst.mockResolvedValueOnce({
        id: "m2",
        type: "video/mp4",
        clustersId: 1,
      });
      await expect(
        executeAttemptManualTagging(makeJob(JSON.stringify({ id: "m2" }), 72)),
      ).rejects.toThrow();

      expect(mockPrisma.job.update).toHaveBeenCalledTimes(3);
    });

    it("throws when VISUAL_AI_MODEL is not set", async () => {
      delete process.env.VISUAL_AI_MODEL;
      mockPrisma.media.findFirst.mockResolvedValueOnce({
        id: "img1",
        type: "image/png",
        clustersId: 1,
      });
      mockPrisma.tags.findMany.mockResolvedValueOnce([]);

      await expect(
        executeAttemptManualTagging(makeJob(JSON.stringify({ id: "img1" }), 73)),
      ).rejects.toBe("Variable VISUAL_AI_MODEL is not set");
    });

    it("calls generateObject and maps numberOfPeopleInImage to specialFilterAttributeGuess", async () => {
      const cases: Array<[number, string]> = [
        [0, "unknown"],
        [1, "solo"],
        [2, "two"],
        [3, "three"],
        [5, "group"],
      ];

      for (const [count, expectedAttr] of cases) {
        mockPrisma.media.findFirst.mockResolvedValueOnce({
          id: `img-${count}`,
          type: "image/jpeg",
          clustersId: 2,
        });
        mockPrisma.tags.findMany.mockResolvedValueOnce([
          { tag: "outdoor", description: "outside scene" },
        ]);
        generateObjectMock.mockResolvedValueOnce({
          object: { numberOfPeopleInImage: count, tags: ["outdoor"] },
        });

        await executeAttemptManualTagging(
          makeJob(JSON.stringify({ id: `img-${count}` }), 80 + count),
        );

        expect(mockPrisma.media.update).toHaveBeenCalledWith({
          where: { id: `img-${count}` },
          data: {
            specialFilterAttributeGuess: expectedAttr,
            tagsGuess: ["outdoor"],
            visualAiMatchingVersion: 1,
          },
        });
      }
      expect(openrouterMock).toHaveBeenCalledWith("openai/gpt-4o-mini");
    });
  });
});
