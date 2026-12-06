import { beforeEach, describe, expect, it, mock } from "bun:test";

const execSyncMock = mock();
const realpathMock = mock();

mock.module("child_process", () => ({
  execSync: execSyncMock,
}));

mock.module("fs/promises", () => ({
  realpath: realpathMock,
  open: mock(),
  stat: mock(),
  readFile: mock(),
  writeFile: mock(),
  readdir: mock(),
  copyFile: mock(),
  unlink: mock(),
  mkdir: mock(),
  rm: mock(),
  symlink: mock(),
  default: {
    realpath: realpathMock,
  },
}));

const { default: getMetadataFromFile } = await import(
  "../../../_worker/lib/getMetadataFromFile"
);

describe("_worker/lib/getMetadataFromFile", () => {
  beforeEach(() => {
    execSyncMock.mockReset();
    realpathMock.mockReset();
    realpathMock.mockImplementation(async (p: string) => `/abs/${p}`);
  });

  it("keeps width and height unchanged for rotation 0, 180, or undefined", async () => {
    for (const rotation of [undefined, 0, 180]) {
      execSyncMock.mockReturnValueOnce(
        Buffer.from(
          JSON.stringify([
            {
              ImageWidth: 1920,
              ImageHeight: 1080,
              Rotation: rotation,
              Duration: "00:01:30",
            },
          ]),
        ),
      );

      const result = await getMetadataFromFile("video.mp4");
      expect(result.width).toBe(1920);
      expect(result.height).toBe(1080);
      expect(result.duration).toBe(90);
    }

    expect(execSyncMock).toHaveBeenCalledWith(
      'exiftool -api LargeFileSupport=1 -j "/abs/video.mp4"',
    );
  });

  it("swaps width and height for rotations 90, 270, -90, and -270", async () => {
    for (const rotation of [90, 270, -90, -270]) {
      execSyncMock.mockReturnValueOnce(
        Buffer.from(
          JSON.stringify([
            {
              ImageWidth: 1920,
              ImageHeight: 1080,
              Rotation: rotation,
            },
          ]),
        ),
      );

      const result = await getMetadataFromFile("portrait.mp4");
      expect(result.width).toBe(1080);
      expect(result.height).toBe(1920);
      expect(result.duration).toBe(-1);
    }
  });

  it("parses HH:MM:SS duration into total seconds and handles missing or partial parts", async () => {
    execSyncMock.mockReturnValueOnce(
      Buffer.from(
        JSON.stringify([
          {
            ImageWidth: 640,
            ImageHeight: 480,
            Duration: "02:15:05",
          },
        ]),
      ),
    );
    const longVideo = await getMetadataFromFile("long.mp4");
    expect(longVideo.duration).toBe(2 * 3600 + 15 * 60 + 5);

    execSyncMock.mockReturnValueOnce(
      Buffer.from(
        JSON.stringify([
          {
            ImageWidth: 640,
            ImageHeight: 480,
            Duration: "00:00:00",
          },
        ]),
      ),
    );
    const zeroVideo = await getMetadataFromFile("zero.mp4");
    expect(zeroVideo.duration).toBe(0);

    execSyncMock.mockReturnValueOnce(
      Buffer.from(
        JSON.stringify([
          {
            ImageWidth: 640,
            ImageHeight: 480,
          },
        ]),
      ),
    );
    const image = await getMetadataFromFile("photo.jpg");
    expect(image.duration).toBe(-1);
  });
});
