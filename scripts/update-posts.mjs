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

function extractCardsFromHtml(html, sourceUrl, defaultCategory) {
  const items = [];
  const seenUrls = new Set();

  const anchorRegex = /<a\b[^>]*href=["'](\/hu\/newsroom\/202[0-9]\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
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
      inner.match(/<(?:h2|h3|p)[^>]*class=["'][^"']*(?:title|headline|card-title)[^"']*["'][^>]*>([\s\S]*?)<\/(?:h2|h3|p)>/i) ||
      inner.match(/<(?:h2|h3)[^>]*>([\s\S]*?)<\/(?:h2|h3)>/i);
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
      readTime: "3 perc olvasás",
      title,
      summary: `Hivatalos magyar Apple Newsroom bejegyzés (${defaultCategory}).`,
      image,
      video: "",
      poster: image,
      sourceUrl: absUrl,
      sourcePage: sourceUrl,
      body: [
        title,
        `Forrás: ${sourceUrl}`,
        `Eredeti cikk: ${absUrl}`
      ]
    });

    if (items.length >= 25) break;
  }

  return items;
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
      const res = await fetch(src.url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          "Accept-Language": "hu-HU,hu;q=0.9,en;q=0.6"
        }
      });
      if (!res.ok) {
        console.warn(`Nem sikerült lekérni (${res.status}): ${src.url}`);
        continue;
      }
      const html = await res.text();
      const parsedItems = extractCardsFromHtml(html, src.url, src.category);
      collected.push(...parsedItems);
    } catch (err) {
      console.warn(`Hiba a lekérésnél (${src.url}):`, err.message);
    }
  }

  const allowedCategories = new Set(SOURCES.map((s) => s.category));
  const byId = new Map();

  for (const p of existing.posts) {
    if (p && allowedCategories.has(p.category)) {
      byId.set(p.id, p);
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
