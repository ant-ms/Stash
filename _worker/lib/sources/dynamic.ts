import { SourceMedia, MappingConfig } from "./types";

const getValueByPath = (obj: any, path?: string): any =>
  path ? path.split(".").reduce((acc, part) => acc?.[part], obj) : undefined;

const extractTags = (post: any, mapping: MappingConfig): string[] => {
  const rawTags = getValueByPath(post, mapping.tagsPath);
  if (!rawTags) return [];

  const { tagsFormat } = mapping;
  if (tagsFormat === "string" && typeof rawTags === "string") return rawTags.split(" ");
  if (tagsFormat === "array" && Array.isArray(rawTags)) return rawTags;
  if (tagsFormat === "object" && typeof rawTags === "object") return Object.values(rawTags).flat() as string[];

  return [];
};

const extractPools = (post: any, mapping: MappingConfig): string[] => {
  const poolsRaw = getValueByPath(post, mapping.poolsPath);
  return Array.isArray(poolsRaw) ? poolsRaw.map(String) : [];
};

const extractDate = (post: any, mapping: MappingConfig): Date => {
  const rawDate = getValueByPath(post, mapping.createdAtPath);
  if (!rawDate) return new Date();
  return typeof rawDate === "number" ? new Date(rawDate * 1000) : new Date(rawDate);
};

const mapPost = (post: any, mapping: MappingConfig): SourceMedia | null => {
  const url = getValueByPath(post, mapping.urlPath);
  if (!url) return null;

  return {
    sourceId: String(getValueByPath(post, mapping.idPath)),
    url,
    previewUrl: getValueByPath(post, mapping.previewUrlPath),
    tags: extractTags(post, mapping),
    pools: extractPools(post, mapping),
    width: Number(getValueByPath(post, mapping.widthPath) || 0),
    height: Number(getValueByPath(post, mapping.heightPath) || 0),
    md5: getValueByPath(post, mapping.md5Path),
    createdAt: extractDate(post, mapping),
    ext: url.split(".").pop()?.split("?")[0] || "jpg",
  };
};

const buildHeaders = (config: any): Record<string, string> => {
  const headers: Record<string, string> = { "User-Agent": "Stash-SmartTags/1.0" };
  if (config.authType === "basic" && config.username && config.apiKey) {
    const auth = Buffer.from(`${config.username}:${config.apiKey}`).toString("base64");
    headers["Authorization"] = `Basic ${auth}`;
  }
  return headers;
};

const parseMapping = (configMapping: string): MappingConfig => {
  try {
    return JSON.parse(configMapping);
  } catch {
    return {} as MappingConfig;
  }
};

const MAX_429_RETRIES = 10;
const DEFAULT_RETRY_DELAY_MS = 2000;
const MAX_RETRY_DELAY_MS = 60000;

const parseRetryAfterMs = (retryAfter: string | null): number | null => {
  if (!retryAfter) return null;

  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.ceil(seconds * 1000);
  }

  const dateMs = Date.parse(retryAfter);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }

  return null;
};

const fetchWithRateLimitRetry = async (
  url: string,
  init?: RequestInit
): Promise<Response> => {
  let attempt = 0;

  while (true) {
    const response = await fetch(url, init);
    if (response.status !== 429 || attempt >= MAX_429_RETRIES) {
      return response;
    }

    const headerDelay = parseRetryAfterMs(response.headers.get("retry-after"));
    const backoffDelay = Math.min(
      DEFAULT_RETRY_DELAY_MS * Math.pow(2, attempt),
      MAX_RETRY_DELAY_MS
    );
    const waitMs = headerDelay !== null ? headerDelay : backoffDelay;

    console.warn(
      `[dynamic source] 429 Too Many Requests for ${url}; waiting ${waitMs}ms (attempt ${attempt + 1}/${MAX_429_RETRIES})`
    );
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    attempt++;
  }
};

export const createSourceFetcher = (config: any) => ({
  fetchMedia: async (query: string, options: { isPool?: boolean; page?: number } = {}): Promise<SourceMedia[]> => {
    const mapping = parseMapping(config.mapping);
    const url = new URL(`${config.baseUrl}${config.searchEndpoint}`);
    
    if (config.queryParam) {
      const baseQuery = options.isPool ? `pool:${query}` : query;
      const negativeTerms = Array.isArray(mapping.negativeTags)
        ? mapping.negativeTags
            .map((t) => String(t).trim())
            .filter(Boolean)
            .map((t) => (t.startsWith("-") ? t : `-${t}`))
        : [];
      const fullQuery = [baseQuery, ...negativeTerms].filter(Boolean).join(" ");
      url.searchParams.append(config.queryParam, fullQuery);
    }
    
    if (mapping.pageParam) {
      url.searchParams.append(mapping.pageParam, String(options.page ?? (mapping.pageStart ?? 1)));
    }
    
    if (mapping.limitParam && mapping.limit) {
      url.searchParams.append(mapping.limitParam, String(mapping.limit));
    }

    const response = await fetchWithRateLimitRetry(url.toString(), { headers: buildHeaders(config) });
    if (!response.ok) throw new Error(`Fetch failed: ${response.status} ${response.statusText}`);

    const dataText = await response.text();
    if (!dataText.trim()) return [];

    let data;
    try {
      data = JSON.parse(dataText);
    } catch {
      throw new Error("Failed to parse JSON response");
    }

    const postsRaw = mapping.dataPath ? getValueByPath(data, mapping.dataPath) : data;

    if (!Array.isArray(postsRaw)) return [];

    return postsRaw
      .map((p) => mapPost(p, mapping))
      .filter((p): p is SourceMedia => p !== null);
  },
  resolvePoolName: async (poolId: string): Promise<string> => {
    const mapping = parseMapping(config.mapping);
    if (!mapping.poolNameEndpoint || !mapping.poolNamePath) return poolId;

    const url = new URL(`${config.baseUrl}${mapping.poolNameEndpoint.replace("{id}", poolId)}`);
    try {
      const response = await fetchWithRateLimitRetry(url.toString(), { headers: buildHeaders(config) });
      if (!response.ok) return poolId;
      
      const data = await response.json();
      const name = getValueByPath(data, mapping.poolNamePath);
      return name ? String(name).replace(/_/g, " ") : poolId;
    } catch {
      return poolId;
    }
  }
});
