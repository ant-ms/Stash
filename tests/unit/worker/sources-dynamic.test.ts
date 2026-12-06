import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test";
import { createSourceFetcher } from "../../../_worker/lib/sources/dynamic";
import { getSource } from "../../../_worker/lib/sources/index";

const originalFetch = globalThis.fetch;
const originalSetTimeout = globalThis.setTimeout;
const originalConsoleWarn = console.warn;

const makeConfig = (overrides: Record<string, any> = {}) => ({
  baseUrl: "https://example.test",
  searchEndpoint: "/api/posts.json",
  queryParam: "tags",
  authType: "none",
  mapping: JSON.stringify({
    dataPath: "posts",
    idPath: "id",
    urlPath: "file.url",
    previewUrlPath: "preview.url",
    tagsPath: "tags",
    tagsFormat: "array",
    poolsPath: "pools",
    widthPath: "file.width",
    heightPath: "file.height",
    md5Path: "file.md5",
    createdAtPath: "created_at",
    pageParam: "page",
    pageStart: 1,
    limitParam: "limit",
    limit: 50,
    poolNameEndpoint: "/api/pools/{id}.json",
    poolNamePath: "name",
  }),
  ...overrides,
});

describe("_worker/lib/sources/index", () => {
  it("getSource returns a fetcher with fetchMedia and resolvePoolName", () => {
    const source = getSource(makeConfig());
    expect(typeof source.fetchMedia).toBe("function");
    expect(typeof source.resolvePoolName).toBe("function");
  });
});

describe("_worker/lib/sources/dynamic", () => {
  let fetchMock: ReturnType<typeof mock>;
  let recordedDelays: number[];

  beforeEach(() => {
    recordedDelays = [];
    fetchMock = mock();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    globalThis.setTimeout = ((fn: (...args: any[]) => void, ms?: number) => {
      recordedDelays.push(ms ?? 0);
      fn();
      return 0 as any;
    }) as typeof setTimeout;
    console.warn = mock(() => {});
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    globalThis.setTimeout = originalSetTimeout;
    console.warn = originalConsoleWarn;
  });

  describe("URL building & auth headers", () => {
    it("builds search URL with query, pageStart default, limit, and default User-Agent header", async () => {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ posts: [] }), { status: 200 }),
      );

      const fetcher = createSourceFetcher(makeConfig());
      await fetcher.fetchMedia("landscape");

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe(
        "https://example.test/api/posts.json?tags=landscape&page=1&limit=50",
      );
      expect(init.headers).toEqual({ "User-Agent": "Stash-SmartTags/1.0" });
    });

    it("prefixes query with pool: when isPool is true and respects explicit page", async () => {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ posts: [] }), { status: 200 }),
      );

      const fetcher = createSourceFetcher(makeConfig());
      await fetcher.fetchMedia("42", { isPool: true, page: 3 });

      const [url] = fetchMock.mock.calls[0];
      expect(url).toBe(
        "https://example.test/api/posts.json?tags=pool%3A42&page=3&limit=50",
      );
    });

    it("omits queryParam, pageParam, and limitParam when not configured", async () => {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify([]), { status: 200 }),
      );

      const fetcher = createSourceFetcher(
        makeConfig({
          queryParam: undefined,
          mapping: JSON.stringify({
            idPath: "id",
            urlPath: "url",
            previewUrlPath: "preview",
            tagsPath: "tags",
            tagsFormat: "array",
          }),
        }),
      );
      await fetcher.fetchMedia("ignored");

      const [url] = fetchMock.mock.calls[0];
      expect(url).toBe("https://example.test/api/posts.json");
    });

    it("adds Basic Authorization header when authType is basic with username and apiKey", async () => {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ posts: [] }), { status: 200 }),
      );

      const fetcher = createSourceFetcher(
        makeConfig({
          authType: "basic",
          username: "alice",
          apiKey: "secret-key",
        }),
      );
      await fetcher.fetchMedia("cat");

      const [, init] = fetchMock.mock.calls[0];
      const expectedAuth = Buffer.from("alice:secret-key").toString("base64");
      expect(init.headers).toEqual({
        "User-Agent": "Stash-SmartTags/1.0",
        Authorization: `Basic ${expectedAuth}`,
      });
    });

    it("does not add Authorization header when basic auth credentials are incomplete", async () => {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ posts: [] }), { status: 200 }),
      );

      const fetcher = createSourceFetcher(
        makeConfig({
          authType: "basic",
          username: "alice",
          apiKey: "",
        }),
      );
      await fetcher.fetchMedia("cat");

      const [, init] = fetchMock.mock.calls[0];
      expect(init.headers).toEqual({ "User-Agent": "Stash-SmartTags/1.0" });
    });
  });

  describe("response mapping", () => {
    it("maps nested fields, extracts ext without query string, and filters out posts without url", async () => {
      const payload = {
        posts: [
          {
            id: 101,
            file: {
              url: "https://cdn.example.test/media/image.png?token=abc",
              width: "1920",
              height: 1080,
              md5: "deadbeef",
            },
            preview: { url: "https://cdn.example.test/thumb/101.jpg" },
            tags: ["sky", "clouds"],
            pools: [7, 8],
            created_at: "2025-01-15T12:00:00.000Z",
          },
          {
            id: 102,
            file: { url: null },
            tags: ["missing-url"],
          },
        ],
      };

      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify(payload), { status: 200 }),
      );

      const fetcher = createSourceFetcher(makeConfig());
      const items = await fetcher.fetchMedia("sky");

      expect(items).toHaveLength(1);
      expect(items[0]).toEqual({
        sourceId: "101",
        url: "https://cdn.example.test/media/image.png?token=abc",
        previewUrl: "https://cdn.example.test/thumb/101.jpg",
        tags: ["sky", "clouds"],
        pools: ["7", "8"],
        width: 1920,
        height: 1080,
        md5: "deadbeef",
        createdAt: new Date("2025-01-15T12:00:00.000Z"),
        ext: "png",
      });
    });

    it("supports string and object tagsFormat and numeric unix timestamp createdAt", async () => {
      const stringTagsFetcher = createSourceFetcher(
        makeConfig({
          mapping: JSON.stringify({
            idPath: "id",
            urlPath: "url",
            previewUrlPath: "preview",
            tagsPath: "tag_string",
            tagsFormat: "string",
            createdAtPath: "created_ts",
          }),
        }),
      );

      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: "a1",
              url: "https://cdn.example.test/video.mp4",
              preview: "https://cdn.example.test/p.jpg",
              tag_string: "alpha beta gamma",
              created_ts: 1700000000,
            },
          ]),
          { status: 200 },
        ),
      );

      const stringResult = await stringTagsFetcher.fetchMedia("alpha");
      expect(stringResult[0].tags).toEqual(["alpha", "beta", "gamma"]);
      expect(stringResult[0].createdAt).toEqual(new Date(1700000000 * 1000));
      expect(stringResult[0].ext).toBe("mp4");

      const objectTagsFetcher = createSourceFetcher(
        makeConfig({
          mapping: JSON.stringify({
            idPath: "id",
            urlPath: "url",
            previewUrlPath: "preview",
            tagsPath: "tags",
            tagsFormat: "object",
          }),
        }),
      );

      fetchMock.mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: "a2",
              url: "https://cdn.example.test/pic.webp",
              preview: "https://cdn.example.test/p2.jpg",
              tags: { general: ["sun", "sea"], artist: ["bob"] },
            },
          ]),
          { status: 200 },
        ),
      );

      const objResult = await objectTagsFetcher.fetchMedia("sun");
      expect(objResult[0].tags).toEqual(["sun", "sea", "bob"]);
      expect(objResult[0].width).toBe(0);
      expect(objResult[0].height).toBe(0);
      expect(objResult[0].pools).toEqual([]);
      expect(objResult[0].createdAt).toBeInstanceOf(Date);
    });

    it("returns empty array for empty body, non-array data, or invalid mapping JSON", async () => {
      const fetcher = createSourceFetcher(makeConfig());

      fetchMock.mockResolvedValueOnce(new Response("   ", { status: 200 }));
      expect(await fetcher.fetchMedia("empty")).toEqual([]);

      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ posts: { not: "an-array" } }), {
          status: 200,
        }),
      );
      expect(await fetcher.fetchMedia("non-array")).toEqual([]);

      const badMappingFetcher = createSourceFetcher(
        makeConfig({ mapping: "{not-valid-json" }),
      );
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: 1 }]), { status: 200 }),
      );
      expect(await badMappingFetcher.fetchMedia("bad-mapping")).toEqual([]);
    });

    it("throws on invalid JSON response and non-OK HTTP status", async () => {
      const fetcher = createSourceFetcher(makeConfig());

      fetchMock.mockResolvedValueOnce(new Response("<html>oops</html>", { status: 200 }));
      await expect(fetcher.fetchMedia("bad-json")).rejects.toThrow(
        "Failed to parse JSON response",
      );

      fetchMock.mockResolvedValueOnce(
        new Response("Server Error", { status: 500, statusText: "Internal Server Error" }),
      );
      await expect(fetcher.fetchMedia("err")).rejects.toThrow(
        "Fetch failed: 500 Internal Server Error",
      );
    });
  });

  describe("resolvePoolName", () => {
    it("returns poolId directly when poolNameEndpoint or poolNamePath is missing", async () => {
      const fetcher = createSourceFetcher(
        makeConfig({
          mapping: JSON.stringify({ idPath: "id", urlPath: "url" }),
        }),
      );

      expect(await fetcher.resolvePoolName("99")).toBe("99");
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("fetches pool name, substitutes {id}, and replaces underscores with spaces", async () => {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ name: "Summer_Vacation_2025" }), {
          status: 200,
        }),
      );

      const fetcher = createSourceFetcher(makeConfig());
      const name = await fetcher.resolvePoolName("77");

      expect(name).toBe("Summer Vacation 2025");
      expect(fetchMock.mock.calls[0][0]).toBe(
        "https://example.test/api/pools/77.json",
      );
    });

    it("falls back to poolId on non-OK response, missing name, or fetch error", async () => {
      const fetcher = createSourceFetcher(makeConfig());

      fetchMock.mockResolvedValueOnce(new Response("Not Found", { status: 404 }));
      expect(await fetcher.resolvePoolName("12")).toBe("12");

      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({}), { status: 200 }),
      );
      expect(await fetcher.resolvePoolName("13")).toBe("13");

      fetchMock.mockRejectedValueOnce(new Error("network down"));
      expect(await fetcher.resolvePoolName("14")).toBe("14");
    });
  });

  describe("429 Retry-After & exponential backoff", () => {
    it("respects numeric Retry-After header and succeeds on retry", async () => {
      fetchMock
        .mockResolvedValueOnce(
          new Response("Too Many Requests", {
            status: 429,
            headers: { "Retry-After": "1.5" },
          }),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ posts: [] }), { status: 200 }),
        );

      const fetcher = createSourceFetcher(makeConfig());
      const result = await fetcher.fetchMedia("rate-limited");

      expect(result).toEqual([]);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(recordedDelays).toEqual([1500]);
    });

    it("respects HTTP-date Retry-After header", async () => {
      const futureDate = new Date(Date.now() + 5000).toUTCString();
      fetchMock
        .mockResolvedValueOnce(
          new Response("Too Many Requests", {
            status: 429,
            headers: { "Retry-After": futureDate },
          }),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ posts: [] }), { status: 200 }),
        );

      const fetcher = createSourceFetcher(makeConfig());
      await fetcher.fetchMedia("date-retry");

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(recordedDelays).toHaveLength(1);
      expect(recordedDelays[0]).toBeGreaterThanOrEqual(0);
      expect(recordedDelays[0]).toBeLessThanOrEqual(6000);
    });

    it("uses exponential backoff capped at 60000ms when Retry-After is absent or invalid, and stops after 10 retries", async () => {
      for (let i = 0; i < 11; i++) {
        fetchMock.mockResolvedValueOnce(
          new Response("Too Many Requests", {
            status: 429,
            statusText: "Too Many Requests",
            headers: i === 0 ? { "Retry-After": "not-a-number-or-date" } : {},
          }),
        );
      }

      const fetcher = createSourceFetcher(makeConfig());
      await expect(fetcher.fetchMedia("exhausted")).rejects.toThrow(
        "Fetch failed: 429 Too Many Requests",
      );

      // 1 initial request + 10 retries = 11 total calls
      expect(fetchMock).toHaveBeenCalledTimes(11);
      expect(recordedDelays).toEqual([
        2000,
        4000,
        8000,
        16000,
        32000,
        60000,
        60000,
        60000,
        60000,
        60000,
      ]);
    });

    it("retries 429 responses in resolvePoolName as well", async () => {
      fetchMock
        .mockResolvedValueOnce(
          new Response("Too Many Requests", {
            status: 429,
            headers: { "Retry-After": "0" },
          }),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ name: "My_Pool" }), { status: 200 }),
        );

      const fetcher = createSourceFetcher(makeConfig());
      const name = await fetcher.resolvePoolName("5");

      expect(name).toBe("My Pool");
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(recordedDelays).toEqual([0]);
    });
  });
});
