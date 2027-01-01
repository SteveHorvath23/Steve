import fs from "node:fs";
import path from "node:path";

const JSON_PATH = path.resolve("./bejegyzesek.json");

// RSS-forrás, ahonnan a friss Apple-témájú hírek érkeznek (a szövegben nem jelenik meg forrásnév)
const FEED_URLS = [
  "https://www.macrumors.com/macrumors.xml"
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
  if (/security|fix|patch|exploit|vulnerability|update \d/.test(text)) return "Biztonság";
  if (/ios|ipados|macos|watchos|visionos|beta|safari/.test(text)) return "Rendszerek";
  if (/ai|siri|intelligence|neural|m\d|chip|silicon/.test(text)) return "AI";
  if (/iphone|ipad|macbook|mac |watch|airpods|display|oled|pro/.test(text)) return "Hardver";
  return "Újdonságok";
}

function formatHuDate(ts) {
  return new Intl.DateTimeFormat("hu-HU", {
    year: "numeric",
    month: "short",
    day: "numeric"
  }).format(new Date(ts));
}

function parseRssItems(xml) {
  const items = [];
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  for (const block of itemMatches.slice(0, 10)) {
    const title = stripHtml((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "");
    const desc = stripHtml((block.match(/<description>([\s\S]*?)<\/description>/) || [])[1] || "");
    const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || "";
    const guid = stripHtml((block.match(/<guid[^>]*>([\s\S]*?)<\/guid>/) || [])[1] || title);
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
      body: [
        desc || shortSummary || "További részletek a kiadási összefoglalóban."
      ]
    });
  }
  return items;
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
      const res = await fetch(url);
      if (!res.ok) continue;
      const xml = await res.text();
      const fetchedItems = parseRssItems(xml);
      for (const item of fetchedItems) {
        if (!byId.has(item.id)) {
          byId.set(item.id, item);
          addedCount++;
        }
      }
    } catch (err) {
      console.error("Hiba a lekéréskor:", err.message);
    }
  }

  const sorted = Array.from(byId.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  fs.writeFileSync(JSON_PATH, JSON.stringify({ posts: sorted }, null, 2), "utf8");
  console.log(`Kész. Új bejegyzések: ${addedCount}, összesen: ${sorted.length}`);
}

run();