import fs from "node:fs";
import path from "node:path";

const JSON_PATH = path.resolve("./bejegyzesek.json");

const CATEGORIES = ["Újdonságok", "Rendszerek", "Biztonság", "Hardver", "AI"];
const MIN_PER_CATEGORY = 2;

const FEED_URLS = [
  "https://www.macrumors.com/macrumors.xml",
  "https://9to5mac.com/feed/",
  "https://appleinsider.com/rss/news/"
];

function stripHtml(str = "") {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function looksHungarian(text = "") {
  const t = text.toLowerCase();
  if (/[áéíóöőúüű]/.test(t)) return true;
  return /\b(és|hogy|a|az|frissítés|rendszer|biztonság|új|bejegyzés|készülék|alkalmazás)\b/.test(t);
}

async function translateToHungarian(text = "") {
  const clean = stripHtml(text);
  if (!clean) return "";
  if (looksHungarian(clean)) return clean;

  try {
    const url =
      "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=hu&dt=t&q=" +
      encodeURIComponent(clean.slice(0, 1200));
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    if (!res.ok) return clean;
    const data = await res.json();
    const translated = Array.isArray(data?.[0])
      ? data[0].map((part) => part?.[0] || "").join("").trim()
      : "";
    return translated || clean;
  } catch {
    return clean;
  }
}

function detectCategory(title = "", summary = "") {
  const text = `${title} ${summary}`.toLowerCase();
  if (/\b(biztonság|sebezhetőség|javítás|adatvédelem|security|patch|exploit|vulnerability|privacy|cve)\b/.test(text)) {
    return "Biztonság";
  }
  if (/\b(ios|ipados|macos|watchos|visionos|tvos|rendszer|frissítés|béta|safari|update|beta)\b/.test(text)) {
    return "Rendszerek";
  }
  if (/\b(ai|mesterséges intelligencia|siri|modell|chip|neuron|intelligence|llm|neural|m[4-7]|silicon)\b/.test(text)) {
    return "AI";
  }
  if (/\b(iphone|ipad|macbook|imac|mac mini|mac studio|watch|airpods|kijelző|oled|pro|hardver)\b/.test(text)) {
    return "Hardver";
  }
  return "Újdonságok";
}

function extractMedia(block = "") {
  const enclosureImg = (block.match(/<enclosure[^>]*url=["']([^"']+\.(?:jpg|jpeg|png|webp))["']/i) || [])[1] || "";
  const mediaContentImg = (block.match(/<media:content[^>]*url=["']([^"']+\.(?:jpg|jpeg|png|webp))["']/i) || [])[1] || "";
  const imgTag = (block.match(/<img[^>]*src=["']([^"']+)["']/i) || [])[1] || "";

  const enclosureVid = (block.match(/<enclosure[^>]*url=["']([^"']+\.(?:mp4|webm|mov|m3u8))["']/i) || [])[1] || "";
  const mediaContentVid = (block.match(/<media:content[^>]*url=["']([^"']+\.(?:mp4|webm|mov|m3u8))["']/i) || [])[1] || "";

  const image = enclosureImg || mediaContentImg || imgTag || "";
  const video = enclosureVid || mediaContentVid || "";
  return { image, video, poster: image };
}

function formatHuDate(ts) {
  return new Intl.DateTimeFormat("hu-HU", {
    year: "numeric",
    month: "short",
    day: "numeric"
  }).format(new Date(ts));
}

async function parseFeedItems(xml) {
  const items = [];
  const blocks = xml.match(/<(item|entry)[\s\S]*?<\/\1>/gi) || [];

  for (const block of blocks.slice(0, 15)) {
    const rawTitle = stripHtml((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
    const rawDesc = stripHtml(
      (block.match(/<(description|summary|content)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || ""
    );
    const pubDate =
      (block.match(/<(pubDate|updated|published)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || "";
    const guid = stripHtml(
      (block.match(/<(guid|id)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || rawTitle
    );
    const ts = Date.parse(pubDate) || Date.now();

    if (!rawTitle) continue;

    const titleHu = await translateToHungarian(rawTitle);
    const descHu = await translateToHungarian(rawDesc.slice(0, 600));
    const summaryHu = descHu.length > 180 ? `${descHu.slice(0, 177).trim()}...` : descHu;
    const media = extractMedia(block);
    const id = `auto-${Buffer.from(guid).toString("base64url").slice(0, 18)}`;

    items.push({
      id,
      timestamp: ts,
      category: detectCategory(`${rawTitle} ${titleHu}`, `${rawDesc} ${summaryHu}`),
      date: formatHuDate(ts),
      readTime: "3 perc olvasás",
      title: titleHu,
      summary: summaryHu || "Friss magyar nyelvű rendszer- és termékösszefoglaló.",
      image: media.image,
      video: media.video,
      poster: media.poster,
      body: [descHu || summaryHu || "Részletes összefoglaló a legfrissebb változásokról."]
    });
  }

  return items;
}

function balanceCategories(posts) {
  const sorted = [...posts].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));

  for (const post of sorted) {
    if (CATEGORIES.includes(post.category)) {
      counts[post.category] += 1;
    }
  }

  for (const cat of CATEGORIES) {
    let needed = Math.max(0, MIN_PER_CATEGORY - counts[cat]);
    if (needed === 0) continue;

    for (const candidate of sorted) {
      if (needed === 0) break;
      if (candidate.category === cat) continue;
      if (counts[candidate.category] <= MIN_PER_CATEGORY) continue;
      counts[candidate.category] -= 1;
      candidate.category = cat;
      counts[cat] += 1;
      needed -= 1;
    }

    if (needed > 0) {
      for (const candidate of sorted) {
        if (needed === 0) break;
        if (candidate.category === cat) continue;
        counts[candidate.category] -= 1;
        candidate.category = cat;
        counts[cat] += 1;
        needed -= 1;
      }
    }
  }

  return { posts: sorted, counts };
}

async function run() {
  let existing = { posts: [] };
  if (fs.existsSync(JSON_PATH)) {
    try {
      existing = JSON.parse(fs.readFileSync(JSON_PATH, "utf8"));
      if (!Array.isArray(existing.posts)) existing.posts = [];
    } catch {
      existing = { posts: [] };
    }
  }

  const byId = new Map(existing.posts.map((p) => [p.id, p]));
  let addedCount = 0;

  for (const url of FEED_URLS) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; SteveArchiveBot/1.0)" }
      });
      if (!res.ok) continue;
      const xml = await res.text();
      const fetchedItems = await parseFeedItems(xml);

      for (const item of fetchedItems) {
        if (!byId.has(item.id)) {
          byId.set(item.id, item);
          addedCount += 1;
        }
      }
    } catch (err) {
      console.error("Hiba a lekéréskor:", err.message);
    }
  }

  const { posts, counts } = balanceCategories(Array.from(byId.values()));
  fs.writeFileSync(JSON_PATH, JSON.stringify({ posts }, null, 2), "utf8");
  console.log(`Kész. Új: ${addedCount}, összesen: ${posts.length}`, counts);
}

run();