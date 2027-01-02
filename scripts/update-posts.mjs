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
    paragraphs.push(summary, `Forrás: ${sourceUrl}`, `Eredeti cikk: ${absUrl}`);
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

async function run() {
  let existing = { categories: ["Apple Szolgáltatások", "Apple Történetek"], posts: [] };
  if (fs.existsSync(JSON_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(JSON_PATH, "utf8"));
      existing.posts = Array.isArray(parsed?.posts) ? parsed.posts : [];
      if (Array.isArray(parsed?.categories) && parsed.categories.length) {
        existing.categories = parsed.categories;
      }
    } catch {
      // Megtartjuk az alapértelmezett struktúrát
    }
  }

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

  const allowedCategories = new Set(SOURCES.map((s) => s.category));
  const byId = new Map();

  for (const p of existing.posts) {
    if (p && allowedCategories.has(p.category)) {
      const { readTime, ...cleanPost } = p;
      byId.set(cleanPost.id, cleanPost);
    }
  }
  for (const p of collected) {
    byId.set(p.id, p);
  }

  const posts = Array.from(byId.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  const categories = ["Apple Szolgáltatások", "Apple Történetek"];

  fs.writeFileSync(JSON_PATH, JSON.stringify({ categories, posts }, null, 2), "utf8");
  console.log(`Kész. Apple HU bejegyzések: ${posts.length} (frissen beolvasva: ${collected.length})`);
}

run();
