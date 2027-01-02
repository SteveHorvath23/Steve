import fs from "node:fs";
import path from "node:path";

const JSON_PATH = path.resolve("./bejegyzesek.json");

const SOURCES = [
  {
    url: "https://www.apple.com/hu/newsroom/",
    category: "Apple Szolgáltatások"
  },
  {
    url: "https://www.apple.com/hu/newsroom/apple-services/",
    category: "Apple Szolgáltatások"
  },
  {
    url: "https://www.apple.com/hu/newsroom/apple-stories/",
    category: "Apple Történetek"
  }
];

const RSS_FALLBACK_URL = "https://www.apple.com/newsroom/rss-feed.rss";

function decodeHtml(str = "") {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripTagsKeepClean(str = "") {
  return decodeHtml(
    String(str || "")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  );
}

function looksLikeCssOrNoise(text = "") {
  const t = String(text || "").trim();
  if (!t) return true;
  if (/[{}]|image-highlight-|@media|background\s*:|font-family|margin\s*:|padding\s*:/i.test(t)) {
    return true;
  }
  if (/^(környezetvédelem|szolgáltatások|történetek)\s+(mapping|introducing|apple\s+announces)/i.test(t)) {
    return false;
  }
  return false;
}

function cleanArticleTitle(raw = "", fallbackFromUrl = "") {
  let t = stripTagsKeepClean(raw)
    .replace(/\.image-highlight-[a-z0-9_-]+\s*\{[^}]*\}?/gi, " ")
    .replace(/\s*[–—|]\s*Apple\s*(Newsroom|HU)?\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();

  if (looksLikeCssOrNoise(t) || t.length < 4) {
    if (fallbackFromUrl) {
      try {
        const slug = new URL(fallbackFromUrl).pathname
          .split("/")
          .filter(Boolean)
          .pop() || "";
        const readable = slug.replace(/[-_]+/g, " ").trim();
        if (readable.length >= 4) {
          t = readable.charAt(0).toUpperCase() + readable.slice(1);
        }
      } catch {}
    }
  }
  return t;
}

function shortenCardTitle(title = "", maxLen = 68) {
  const clean = cleanArticleTitle(title)
    .replace(/\s*[–—|:]\s*.*$/, "")
    .trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen);
  const space = cut.lastIndexOf(" ");
  return (space > 32 ? cut.slice(0, space) : cut).trim() + "…";
}

function toAbsUrl(href = "", base = "https://www.apple.com") {
  if (!href) return "";
  try {
    return new URL(href, base).toString();
  } catch {
    return "";
  }
}

function canonicalArticleUrl(rawUrl = "") {
  if (!rawUrl) return "";
  try {
    const u = new URL(rawUrl, "https://www.apple.com");
    u.hash = "";
    u.search = "";
    u.hostname = "www.apple.com";
    u.pathname = u.pathname.replace(/\/+$/, "/") || "/";
    return u.toString();
  } catch {
    return String(rawUrl).trim();
  }
}

function makePostId(url) {
  const canon = canonicalArticleUrl(url);
  return "apple-" + Buffer.from(canon).toString("base64url").slice(0, 18);
}

async function fetchText(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "hu-HU,hu;q=0.9,en;q=0.6"
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

const translationCache = new Map();

function looksHungarian(text = "") {
  const t = String(text || "");
  if (/[áéíóöőúüű]/i.test(t)) return true;
  return /\b(és|vagy|hogy|az|a|egy|új|szolgáltatás|történet|frissítés|elérhető)\b/i.test(t);
}

async function translateToHungarian(text = "") {
  const clean = cleanArticleTitle(text);
  if (!clean) return "";
  if (translationCache.has(clean)) return translationCache.get(clean);

  try {
    const endpoint = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=hu&dt=t&q=${encodeURIComponent(clean.slice(0, 1500))}`;
    const res = await fetchText(endpoint, 7000);
    const data = JSON.parse(res);
    const translated = Array.isArray(data?.[0])
      ? data[0].map((part) => part?.[0] || "").join("").trim()
      : clean;
    const out = cleanArticleTitle(translated || clean);
    translationCache.set(clean, out);
    return out;
  } catch {
    translationCache.set(clean, clean);
    return clean;
  }
}

async function translatePostToHungarian(post) {
  const { readTime, ...clean } = post;
  const rawTitle = cleanArticleTitle(clean.title || "", clean.sourceUrl || "");
  const titleHu = looksHungarian(rawTitle) ? rawTitle : await translateToHungarian(rawTitle);
  const title = shortenCardTitle(titleHu || rawTitle);

  const summaryBase = cleanArticleTitle(clean.summary || title);
  const summary = looksHungarian(summaryBase) ? summaryBase : await translateToHungarian(summaryBase);

  const rawBody = Array.isArray(clean.body) && clean.body.length
    ? clean.body
        .map((p) => cleanArticleTitle(String(p || "")))
        .filter((p) => p && !looksLikeCssOrNoise(p) && !/^(Forrás:|Eredeti cikk:)/i.test(p))
    : [summary || title];

  const body = [];
  for (const p of rawBody.slice(0, 8)) {
    const line = looksHungarian(p) ? p : await translateToHungarian(p);
    if (line && !body.includes(line)) body.push(line);
  }

  return {
    ...clean,
    title: title || "Apple Newsroom bejegyzés",
    summary: summary || title,
    body: body.length ? body : [summary || title]
  };
}

function isExcludedNewsroomPath(pathname = "") {
  return (
    pathname === "/hu/newsroom/" ||
    pathname === "/newsroom/" ||
    /\/(apple-services|apple-stories|topics|archive|press-releases|search)(\/|$)/i.test(pathname)
  );
}

function extractCardsFromHtml(html, sourceUrl, defaultCategory) {
  const items = [];
  const seenCanon = new Set();

  const anchorRegex =
    /<a\b[^>]*href=["']((?:https?:\/\/www\.apple\.com)?\/(?:hu\/)?newsroom\/[^"'#?]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = anchorRegex.exec(html)) !== null) {
    const rawUrl = toAbsUrl(match[1], "https://www.apple.com");
    const canonUrl = canonicalArticleUrl(rawUrl);
    if (!canonUrl || seenCanon.has(canonUrl)) continue;

    const pathname = new URL(canonUrl).pathname;
    if (isExcludedNewsroomPath(pathname)) continue;

    const inner = (match[2] || "")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ");

    const imgMatch =
      inner.match(/data-src=["']([^"']+)["']/i) ||
      inner.match(/src=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);
    const image = imgMatch ? toAbsUrl(imgMatch[1], "https://www.apple.com") : "";

    const headingMatch =
      inner.match(
        /<(?:h2|h3|p)[^>]*class=["'][^"']*(?:title|headline|card-title)[^"']*["'][^>]*>([\s\S]*?)<\/(?:h2|h3|p)>/i
      ) || inner.match(/<(?:h2|h3)[^>]*>([\s\S]*?)<\/(?:h2|h3)>/i);
    const title = cleanArticleTitle(headingMatch ? headingMatch[1] : inner, canonUrl);
    if (!title || title.length < 4) continue;

    const dateMatch = canonUrl.match(/\/newsroom\/(\d{4})\/(\d{2})\/(\d{2})\//);
    const ts = dateMatch
      ? Date.parse(`${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}T12:00:00Z`)
      : Date.now();
    const dateHu = new Intl.DateTimeFormat("hu-HU", {
      year: "numeric",
      month: "short",
      day: "numeric"
    }).format(new Date(ts || Date.now()));

    seenCanon.add(canonUrl);
    items.push({
      id: makePostId(canonUrl),
      timestamp: ts || Date.now(),
      category: defaultCategory,
      date: dateHu,
      title,
      summary: title,
      image,
      video: "",
      poster: image,
      sourceUrl: canonUrl,
      sourcePage: sourceUrl,
      body: [title]
    });

    if (items.length >= 24) break;
  }

  return items;
}

function extractFromRss(xml) {
  const items = [];
  const itemMatches = xml.match(/<item\b[^>]*>([\s\S]*?)<\/item>/gi) || [];

  for (const rawItem of itemMatches.slice(0, 24)) {
    const linkMatch = rawItem.match(/<link>([\s\S]*?)<\/link>/i);
    const titleMatch = rawItem.match(/<title>([\s\S]*?)<\/title>/i);
    const descMatch = rawItem.match(/<description>([\s\S]*?)<\/description>/i);
    const pubMatch = rawItem.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);

    const rawLink = stripTagsKeepClean(linkMatch?.[1] || "");
    const canonUrl = canonicalArticleUrl(rawLink);
    if (!canonUrl) continue;

    const title = cleanArticleTitle(titleMatch?.[1] || "", canonUrl);
    if (!title) continue;

    const summary = cleanArticleTitle(descMatch?.[1] || title, canonUrl);
    const ts = pubMatch?.[1] ? Date.parse(pubMatch[1]) || Date.now() : Date.now();
    const dateHu = new Intl.DateTimeFormat("hu-HU", {
      year: "numeric",
      month: "short",
      day: "numeric"
    }).format(new Date(ts));

    const category = /service|app|tv|music|pay|icloud|arcade/i.test(`${title} ${summary}`)
      ? "Apple Szolgáltatások"
      : "Apple Történetek";

    items.push({
      id: makePostId(canonUrl),
      timestamp: ts,
      category,
      date: dateHu,
      title,
      summary,
      image: "",
      video: "",
      poster: "",
      sourceUrl: canonUrl,
      sourcePage: RSS_FALLBACK_URL,
      body: [summary || title]
    });
  }

  return items;
}

function extractArticleMediaAndBody(articleHtml, fallbackImage, fallbackTitle, sourceUrl) {
  const cleanHtml = String(articleHtml || "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ");

  const ogTitleMatch = cleanHtml.match(
    /<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i
  );
  const title = cleanArticleTitle(ogTitleMatch?.[1] || fallbackTitle, sourceUrl) || fallbackTitle;

  const videoMatch =
    cleanHtml.match(/<video[^>]*>[\s\S]*?<source[^>]*src=["']([^"']+)["'][\s\S]*?<\/video>/i) ||
    cleanHtml.match(/<video[^>]*src=["']([^"']+)["'][^>]*>/i);
  const video = videoMatch?.[1] ? toAbsUrl(videoMatch[1], "https://www.apple.com") : "";

  const posterMatch =
    cleanHtml.match(/<video[^>]*poster=["']([^"']+)["']/i) ||
    cleanHtml.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
  const image = posterMatch?.[1]
    ? toAbsUrl(posterMatch[1], "https://www.apple.com")
    : fallbackImage;

  const summaryMatch = cleanHtml.match(
    /<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i
  );
  const summary = cleanArticleTitle(summaryMatch?.[1] || title, sourceUrl) || title;

  const paragraphs = [];
  const pMatches = cleanHtml.match(/<p\b[^>]*>([\s\S]*?)<\/p>/gi) || [];
  for (const rawP of pMatches) {
    const clean = cleanArticleTitle(rawP);
    if (clean.length < 35 || looksLikeCssOrNoise(clean)) continue;
    if (/cookie|adatvédelmi|süti|minden jog fenntartva/i.test(clean)) continue;
    if (!paragraphs.includes(clean)) paragraphs.push(clean);
    if (paragraphs.length >= 10) break;
  }

  return {
    title,
    summary,
    image,
    video,
    poster: image,
    body: paragraphs.length ? paragraphs : [summary]
  };
}

async function enrichItems(items) {
  const out = [];
  for (const item of items) {
    try {
      const articleHtml = await fetchText(item.sourceUrl, 9000);
      const details = extractArticleMediaAndBody(
        articleHtml,
        item.image,
        item.title,
        item.sourceUrl
      );
      out.push({
        ...item,
        title: details.title,
        summary: details.summary,
        image: details.image,
        video: details.video,
        poster: details.poster,
        body: details.body
      });
    } catch {
      out.push(item);
    }
  }
  return out;
}

function loadExistingPosts() {
  if (!fs.existsSync(JSON_PATH)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(JSON_PATH, "utf8"));
    const list = Array.isArray(raw) ? raw : raw?.posts;
    return Array.isArray(list) ? list.filter((p) => p && (p.id || p.sourceUrl)) : [];
  } catch {
    return [];
  }
}

function dedupKey(post) {
  if (post?.sourceUrl) return canonicalArticleUrl(post.sourceUrl);
  return String(post?.id || "").trim();
}

async function run() {
  const existingPosts = loadExistingPosts();
  const collectedByKey = new Map();

  const orderedSources = [SOURCES[1], SOURCES[2], SOURCES[0]];
  for (const src of orderedSources) {
    try {
      const html = await fetchText(src.url);
      const cards = extractCardsFromHtml(html, src.url, src.category);
      const enriched = await enrichItems(cards);
      console.log(`Forrás: ${src.url} -> ${enriched.length} találat`);
      for (const item of enriched) {
        const key = dedupKey(item);
        if (key && !collectedByKey.has(key)) collectedByKey.set(key, item);
      }
    } catch (err) {
      console.warn(`Hiba a lekérésnél (${src.url}):`, err.message);
    }
  }

  if (collectedByKey.size < 4) {
    try {
      const xml = await fetchText(RSS_FALLBACK_URL);
      const rssItems = extractFromRss(xml);
      console.log(`RSS tartalék -> ${rssItems.length} találat`);
      for (const item of rssItems) {
        const key = dedupKey(item);
        if (key && !collectedByKey.has(key)) collectedByKey.set(key, item);
      }
    } catch (err) {
      console.warn("RSS tartalék hiba:", err.message);
    }
  }

  const byKey = new Map();

  for (const oldPost of existingPosts) {
    const canonUrl = oldPost.sourceUrl ? canonicalArticleUrl(oldPost.sourceUrl) : "";
    const key = canonUrl || String(oldPost.id || "").trim();
    if (!key) continue;
    const normalizedOld = {
      ...oldPost,
      id: canonUrl ? makePostId(canonUrl) : oldPost.id,
      sourceUrl: canonUrl || oldPost.sourceUrl || ""
    };
    byKey.set(key, await translatePostToHungarian(normalizedOld));
  }

  for (const [key, freshPost] of collectedByKey.entries()) {
    const huPost = await translatePostToHungarian(freshPost);
    const prev = byKey.get(key);
    byKey.set(key, {
      ...(prev || {}),
      ...huPost,
      id: makePostId(key),
      sourceUrl: key,
      category: prev?.category || freshPost.category || "Apple Szolgáltatások"
    });
  }

  const posts = Array.from(byKey.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  const categories = ["Apple Szolgáltatások", "Apple Történetek"];

  if (!posts.length) {
    throw new Error("Nincs megjeleníthető bejegyzés, a bejegyzesek.json nem lett felülírva.");
  }

  fs.writeFileSync(JSON_PATH, JSON.stringify({ categories, posts }, null, 2), "utf8");
  console.log(`Frissítés kész. Egyedi bejegyzések: ${posts.length}`);
}

run();