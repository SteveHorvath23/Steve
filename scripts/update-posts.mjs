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

function detectCategory(title = "", summary = "") {
  const text = `${title} ${summary}`.toLowerCase();
  if (/\b(security|patch|exploit|vulnerability|privacy|rapid security|cve|breach)\b/.test(text)) {
    return "Biztonság";
  }
  if (/\b(ios|ipados|macos|watchos|visionos|tvos|beta|rc|safari|firmware|update)\b/.test(text)) {
    return "Rendszerek";
  }
  if (/\b(ai|siri|apple intelligence|llm|model|neural|m[4-7]|chip|silicon|gpu)\b/.test(text)) {
    return "AI";
  }
  if (/\b(iphone|ipad|macbook|imac|mac mini|mac studio|watch|airpods|display|oled|pro)\b/.test(text)) {
    return "Hardver";
  }
  return "Újdonságok";
}

function formatHuDate(ts) {
  return new Intl.DateTimeFormat("hu-HU", {
    year: "numeric",
    month: "short",
    day: "numeric"
  }).format(new Date(ts));
}

function parseFeedItems(xml) {
  const items = [];
  const blocks = xml.match(/<(item|entry)[\s\S]*?<\/\1>/gi) || [];

  for (const block of blocks.slice(0, 25)) {
    const title = stripHtml((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
    const desc = stripHtml(
      (block.match(/<(description|summary|content)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || ""
    );
    const pubDate =
      (block.match(/<(pubDate|updated|published)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || "";
    const guid = stripHtml(
      (block.match(/<(guid|id)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || title
    );
    const ts = Date.parse(pubDate) || Date.now();

    if (!title) continue;

    const shortSummary = desc.length > 180 ? `${desc.slice(0, 177).trim()}...` : desc;
    const id = `auto-${Buffer.from(guid).toString("base64url").slice(0, 18)}`;

    items.push({
      id,
      timestamp: ts,
      category: detectCategory(title, shortSummary),
      date: formatHuDate(ts),
      readTime: "3 perc olvasás",
      title,
      summary: shortSummary || "Friss rendszer- és termékösszefoglaló.",
      body: [desc || shortSummary || "További részletek a kiadási összefoglalóban."]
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
      const fetchedItems = parseFeedItems(xml);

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