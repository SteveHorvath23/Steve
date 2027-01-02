import fs from "node:fs";
import path from "node:path";

const JSON_PATH = path.resolve("./bejegyzesek.json");

const SOURCES = [
  {
    url: "https://www.apple.com/hu/newsroom/apple-services/",
    category: "Apple Szolgáltatások"
  },
  {
    url: "https://www.apple.com/hu/newsroom/apple-stories/",
    category: "Apple Történetek"
  }
];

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

function stripTags(str = "") {
  return decodeHtml(str.replace(/<[^>]+>/g, " "));
}

function toAbsUrl(href = "", base = "https://www.apple.com") {
  if (!href) return "";
  try {
    return new URL(href, base).toString();
  } catch {
    return "";
  }
}

async function fetchHtml(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      "Accept-Language": "hu-HU,hu;q=0.9,en;q=0.6"
    }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.text();
}

const translationCache = new Map();

async function translateToHungarian(text = "") {
  const clean = String(text || "").trim();
  if (!clean) return "";
  if (translationCache.has(clean)) return translationCache.get(clean);

  const chunks = [];
  const maxChunk = 900;
  for (let i = 0; i < clean.length; i += maxChunk) {
    chunks.push(clean.slice(i, i + maxChunk));
  }

  const out = [];
  for (const chunk of chunks) {
    try {
      const endpoint = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=hu&dt=t&q=${encodeURIComponent(chunk)}`;
      const res = await fetch(endpoint);
      if (!res.ok) {
        out.push(chunk);
        continue;
      }
      const data = await res.json();
      const translated = Array.isArray(data?.[0])
        ? data[0].map((part) => part?.[0] || "").join("")
        : chunk;
      out.push(translated || chunk);
    } catch {
      out.push(chunk);
    }
  }

  const result = out.join(" ").replace(/\s+/g, " ").trim() || clean;
  translationCache.set(clean, result);
  return result;
}

async function translatePostToHungarian(post) {
  const translatedTitle = await translateToHungarian(post.title || "");
  const translatedSummary = await translateToHungarian(post.summary || translatedTitle);
  const rawBody = Array.isArray(post.body) && post.body.length
    ? post.body
    : [post.summary || post.title || ""];

  const translatedBody = [];
  for (const p of rawBody) {
    if (!p) continue;
    if (/^(Forrás:|Eredeti cikk:)/i.test(String(p).trim())) continue;
    const huLine = await translateToHungarian(String(p));
    if (huLine && !translatedBody.includes(huLine)) {
      translatedBody.push(huLine);
    }
  }

  const { readTime, ...clean } = post;
  return {
    ...clean,
    title: translatedTitle || post.title,
    summary: translatedSummary || translatedTitle,
    body: translatedBody.length ? translatedBody : [translatedSummary || translatedTitle]
  };
}

function extractArticleMediaAndBody(articleHtml, fallbackImage, fallbackTitle, sourceUrl, absUrl) {
  const videoMatch =
    articleHtml.match(/<video[^>]*>[\s\S]*?<source[^>]*src=["']([^"']+)["'][\s\S]*?<\/video>/i) ||
    articleHtml.match(/<video[^>]*src=["']([^"']+)["'][^>]*>/i) ||
    articleHtml.match(/https?:\/\/[^"'\s]+\.(?:mp4|m3u8|mov)(?:\?[^"'\s]*)?/i);

  const rawVideo = videoMatch ? (videoMatch[1] || videoMatch[0]) : "";
  const video = rawVideo ? toAbsUrl(rawVideo, "https://www.apple.com") : "";

  const posterMatch =
    articleHtml.match(/<video[^>]*poster=["']([^"']+)["']/i) ||
    articleHtml.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
  const image = posterMatch
    ? toAbsUrl(posterMatch[1], "https://www.apple.com")
    : fallbackImage;

  const summaryMatch = articleHtml.match(
    /<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i
  );
  const summary = summaryMatch ? decodeHtml(summaryMatch[1]) : fallbackTitle;

  const paragraphs = [];
  const pMatches = articleHtml.match(/<p\b[^>]*>([\s\S]*?)<\/p>/gi) || [];
  for (const rawP of pMatches) {
    const clean = stripTags(rawP);
    if (clean.length < 35) continue;
    if (/cookie|adatvédelmi|süti|minden jog fenntartva/i.test(clean)) continue;
    if (!paragraphs.includes(clean)) paragraphs.push(clean);
    if (paragraphs.length >= 12) break;
  }

  if (!paragraphs.length) {
    paragraphs.push(summary);
  }

  return {
    summary,
    image,
    video,
    poster: image,
    body: paragraphs
  };
}

function extractCardsFromHtml(html, sourceUrl, defaultCategory) {
  const items = [];
  const seenUrls = new Set();

  const anchorRegex =
    /<a\b[^>]*href=["'](\/hu\/newsroom\/202[0-9]\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = anchorRegex.exec(html)) !== null) {
    const absUrl = toAbsUrl(match[1], "https://www.apple.com");
    if (!absUrl || seenUrls.has(absUrl)) continue;

    const inner = match[2] || "";
    const imgMatch =
      inner.match(/data-src=["']([^"']+)["']/i) ||
      inner.match(/src=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);
    const image = imgMatch ? toAbsUrl(imgMatch[1], "https://www.apple.com") : "";

    const headingMatch =
      inner.match(
        /<(?:h2|h3|p)[^>]*class=["'][^"']*(?:title|headline|card-title)[^"']*["'][^>]*>([\s\S]*?)<\/(?:h2|h3|p)>/i
      ) || inner.match(/<(?:h2|h3)[^>]*>([\s\S]*?)<\/(?:h2|h3)>/i);
    const title = stripTags(headingMatch ? headingMatch[1] : inner);

    if (!title || title.length < 6) continue;

    const dateMatch = absUrl.match(/\/hu\/newsroom\/(\d{4})\/(\d{2})\/(\d{2})\//);
    const ts = dateMatch
      ? Date.parse(`${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}T12:00:00Z`)
      : Date.now();
    const dateHu = new Intl.DateTimeFormat("hu-HU", {
      year: "numeric",
      month: "short",
      day: "numeric"
    }).format(new Date(ts || Date.now()));

    seenUrls.add(absUrl);
    const id = "apple-" + Buffer.from(absUrl).toString("base64url").slice(0, 18);

    items.push({
      id,
      timestamp: ts || Date.now(),
      category: defaultCategory,
      date: dateHu,
      title,
      summary: title,
      image,
      video: "",
      poster: image,
      sourceUrl: absUrl,
      sourcePage: sourceUrl,
      body: [title]
    });

    if (items.length >= 20) break;
  }

  return items;
}

async function enrichItems(items, sourceUrl) {
  const enriched = [];
  for (const item of items) {
    try {
      const articleHtml = await fetchHtml(item.sourceUrl);
      const details = extractArticleMediaAndBody(
        articleHtml,
        item.image,
        item.title,
        sourceUrl,
        item.sourceUrl
      );
      enriched.push({
        ...item,
        summary: details.summary,
        image: details.image,
        video: details.video,
        poster: details.poster,
        body: details.body
      });
    } catch {
      enriched.push(item);
    }
  }
  return enriched;
}

function loadExistingPosts() {
  if (!fs.existsSync(JSON_PATH)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(JSON_PATH, "utf8"));
    const list = Array.isArray(raw) ? raw : raw?.posts;
    return Array.isArray(list) ? list.filter((p) => p && p.id) : [];
  } catch {
    return [];
  }
}

async function run() {
  const existingPosts = loadExistingPosts();
  const collected = [];

  for (const src of SOURCES) {
    try {
      const html = await fetchHtml(src.url);
      const cards = extractCardsFromHtml(html, src.url, src.category);
      const fullItems = await enrichItems(cards, src.url);
      collected.push(...fullItems);
    } catch (err) {
      console.warn(`Hiba a lekérésnél (${src.url}):`, err.message);
    }
  }

  const byId = new Map();

  // 1. Régi bejegyzések megőrzése (magyarra fordítva)
  for (const oldPost of existingPosts) {
    const huPost = await translatePostToHungarian(oldPost);
    byId.set(huPost.id, huPost);
  }

  // 2. Új / frissített bejegyzések felvétele a megfelelő kategóriába (magyarra fordítva)
  for (const freshPost of collected) {
    const huPost = await translatePostToHungarian(freshPost);
    const prev = byId.get(huPost.id);
    byId.set(huPost.id, {
      ...(prev || {}),
      ...huPost,
      category: freshPost.category || prev?.category || "Apple Szolgáltatások"
    });
  }

  const posts = Array.from(byId.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  const categories = SOURCES.map((s) => s.category);

  if (!posts.length) {
    throw new Error("Nincs megjeleníthető bejegyzés, a bejegyzesek.json nem lett felülírva.");
  }

  fs.writeFileSync(JSON_PATH, JSON.stringify({ categories, posts }, null, 2), "utf8");
  console.log(`Frissítés kész. Összes magyar bejegyzés (régi + új): ${posts.length}`);
}

run();
