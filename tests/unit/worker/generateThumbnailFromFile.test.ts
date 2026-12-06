import { beforeEach, describe, expect, it, mock } from "bun:test";

type HandlerMap = Record<string, (...args: any[]) => void>;

let lastChain: any = null;
let runBehavior: (handlers: HandlerMap) => void = (h) => h.end?.();
let shouldThrowSync = false;

const createFfmpegChain = () => {
  if (shouldThrowSync) {
    throw new Error("ffmpeg init failed");
  }
  const handlers: HandlerMap = {};
  const chain: any = {
    calls: [] as Array<{ method: string; args: any[] }>,
    input(val: string) {
      chain.calls.push({ method: "input", args: [val] });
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
      runBehavior(handlers);
      return chain;
    },
  };
  lastChain = chain;
  return chain;
};

const ffmpegMock = Object.assign(
  mock(() => createFfmpegChain()),
  { ffprobe: mock() },
);

mock.module("fluent-ffmpeg", () => ({
  default: ffmpegMock,
}));

const { default: generateThumbnailFromFile } = await import(
  "../../../_worker/lib/generateThumbnailFromFile"
);

describe("_worker/lib/generateThumbnailFromFile", () => {
  beforeEach(() => {
    lastChain = null;
    shouldThrowSync = false;
    runBehavior = (h) => h.end?.();
    ffmpegMock.mockClear();
  });

  it("configures ffmpeg with default targetSize 500 and -vframes 1 and resolves on end", async () => {
    await generateThumbnailFromFile("/in/photo.png", "/out/photo.webp");

    expect(ffmpegMock).toHaveBeenCalledTimes(1);
    expect(lastChain.calls).toEqual([
      { method: "input", args: ["/in/photo.png"] },
      {
        method: "complexFilter",
        args: [["scale=w=500:h=500:force_original_aspect_ratio=decrease"]],
      },
      { method: "output", args: ["/out/photo.webp"] },
      { method: "outputOptions", args: [["-vframes 1"]] },
      { method: "run", args: [] },
    ]);
  });

  it("applies custom outputOptions and targetSize", async () => {
    await generateThumbnailFromFile("/in/vid.mp4", "/out/vid.webp", ["-ss 7"], 320);

    expect(lastChain.calls).toContainEqual({
      method: "complexFilter",
      args: [["scale=w=320:h=320:force_original_aspect_ratio=decrease"]],
    });
    expect(lastChain.calls).toContainEqual({
      method: "outputOptions",
      args: [["-ss 7", "-vframes 1"]],
    });
  });

  it("rejects when ffmpeg emits error", async () => {
    runBehavior = (h) => h.error?.(new Error("codec error"));

    await expect(
      generateThumbnailFromFile("/in/bad.mp4", "/out/bad.webp"),
    ).rejects.toThrow("codec error");
  });

  it("rejects when ffmpeg throws synchronously", async () => {
    shouldThrowSync = true;

    await expect(
      generateThumbnailFromFile("/in/bad.mp4", "/out/bad.webp"),
    ).rejects.toThrow("ffmpeg init failed");
  });
});
