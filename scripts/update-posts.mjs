import fs from "node:fs";
import path from "node:path";

const JSON_PATH = path.resolve("./bejegyzesek.json");

const FEED_URLS = [
  "https://www.macrumors.com/macrumors.xml",
  "https://9to5mac.com/feed/",
  "https://appleinsider.com/rss/news/"
];

const CATEGORY_MAP = {
  "ios": "iOS",
  "ipados": "iPadOS",
  "macos": "macOS",
  "watchos": "watchOS",
  "visionos": "visionOS",
  "iphone": "iPhone",
  "ipad": "iPad",
  "mac": "Mac",
  "macbook": "MacBook",
  "airpods": "AirPods",
  "apple watch": "Apple Watch",
  "security": "Biztonság",
  "privacy": "Adatvédelem",
  "ai": "AI",
  "apple intelligence": "AI",
  "rumors": "Pletykák",
  "reviews": "Teszt",
  "guides": "Útmutató",
  "news": "Hírek",
  "roundups": "Összefoglaló",
  "buyers guide": "Vásárlási tanácsadó"
};

const translateCache = new Map();

function stripHtml(str = "") {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#8217;/g, "'")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function splitChunks(text, maxLen = 450) {
  const clean = stripHtml(text);
  if (!clean) return [];
  const sentences = clean.match(/[^.!?]+[.!?]*|.+$/g) || [clean];
  const chunks = [];
  let current = "";

  for (const s of sentences) {
    const part = s.trim();
    if (!part) continue;
    if ((current + " " + part).trim().length <= maxLen) {
      current = (current + " " + part).trim();
    } else {
      if (current) chunks.push(current);
      current = part.slice(0, maxLen);
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function translateViaGoogle(chunk) {
  const url =
    "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=hu&dt=t&q=" +
    encodeURIComponent(chunk);
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!Array.isArray(data?.[0])) return null;
  const out = data[0].map((part) => part?.[0] || "").join("").trim();
  return out || null;
}

async function translateViaMyMemory(chunk) {
  const url =
    "https://api.mymemory.translated.net/get?langpair=en|hu&q=" +
    encodeURIComponent(chunk);
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  if (!res.ok) return null;
  const data = await res.json();
  const out = data?.responseData?.translatedText;
  if (!out || /MYMEMORY WARNING/i.test(out)) return null;
  return stripHtml(out);
}

async function translateToHungarian(text = "") {
  const clean = stripHtml(text);
  if (!clean) return "";
  if (translateCache.has(clean)) return translateCache.get(clean);

  const chunks = splitChunks(clean, 420);
  const translatedChunks = [];

  for (const chunk of chunks) {
    let hu = null;
    try {
      hu = await translateViaGoogle(chunk);
    } catch {
      hu = null;
    }
    if (!hu || hu.toLowerCase() === chunk.toLowerCase()) {
      try {
        hu = await translateViaMyMemory(chunk);
      } catch {
        hu = null;
      }
    }
    translatedChunks.push(hu || chunk);
  }

  const finalText = translatedChunks.join(" ").trim() || clean;
  translateCache.set(clean, finalText);
  return finalText;
}

function extractCategories(block = "") {
  const found = [];
  const matches = block.match(/<(?:category|dc:subject)[^>]*>([\s\S]*?)<\/(?:category|dc:subject)>/gi) || [];
  for (const m of matches) {
    const val = stripHtml((m.match(/>([\s\S]*?)</) || [])[1] || "");
    if (!val) continue;
    const mapped = CATEGORY_MAP[val.toLowerCase()] || val;
    if (!found.includes(mapped)) found.push(mapped);
  }
  return found;
}

async function resolveCategoryHu(block, titleHu, summaryHu) {
  const rawCats = extractCategories(block);
  if (rawCats.length > 0) {
    const primary = rawCats[0];
    if (CATEGORY_MAP[primary.toLowerCase()]) return CATEGORY_MAP[primary.toLowerCase()];
    return await translateToHungarian(primary);
  }

  const text = `${titleHu} ${summaryHu}`.toLowerCase();
  if (/biztonság|sebezhetőség|javítás|cve/.test(text)) return "Biztonság";
  if (/ios|ipados|macos|watchos|visionos|frissítés|béta/.test(text)) return "Rendszerek";
  if (/ai|mesterséges intelligencia|siri|modell|chip/.test(text)) return "AI";
  if (/iphone|ipad|macbook|watch|airpods|kijelző|hardver/.test(text)) return "Hardver";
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

function normalizeTitleKey(title = "") {
  return title.toLowerCase().replace(/[^a-z0-9áéíóöőúüű]+/gi, " ").trim();
}

async function parseFeedItems(xml) {
  const items = [];
  const blocks = xml.match(/<(item|entry)[\s\S]*?<\/\1>/gi) || [];

  for (const block of blocks.slice(0, 15)) {
    const rawTitle = stripHtml((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
    const rawEncoded = stripHtml((block.match(/<content:encoded[^>]*>([\s\S]*?)<\/content:encoded>/i) || [])[1] || "");
    const rawDesc = rawEncoded || stripHtml(
      (block.match(/<(description|summary|content)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || ""
    );
    const pubDate = (block.match(/<(pubDate|updated|published)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || "";
    const guid = stripHtml((block.match(/<(guid|id)[^>]*>([\s\S]*?)<\/\1>/i) || [])[2] || rawTitle);
    const ts = Date.parse(pubDate) || Date.now();

    if (!rawTitle) continue;

    const titleHu = await translateToHungarian(rawTitle);
    const fullHu = await translateToHungarian(rawDesc.slice(0, 1600));
    const summaryHu = fullHu.length > 180 ? `${fullHu.slice(0, 177).trim()}...` : fullHu;
    const categoryHu = await resolveCategoryHu(block, titleHu, summaryHu);
    const media = extractMedia(block);
    const id = `auto-${Buffer.from(guid).toString("base64url").slice(0, 18)}`;

    const paragraphs = splitChunks(fullHu || summaryHu, 550);

    items.push({
      id,
      timestamp: ts,
      category: categoryHu,
      date: formatHuDate(ts),
      readTime: "3 perc olvasás",
      title: titleHu,
      summary: summaryHu || "Friss magyar nyelvű bejegyzés.",
      image: media.image,
      video: media.video,
      poster: media.poster,
      body: paragraphs.length ? paragraphs : ["Részletes magyar nyelvű összefoglaló."]
    });
  }

  return items;
}

async function run() {
  let existing = { categories: [], posts: [] };
  if (fs.existsSync(JSON_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(JSON_PATH, "utf8"));
      existing.posts = Array.isArray(parsed?.posts) ? parsed.posts : [];
      existing.categories = Array.isArray(parsed?.categories) ? parsed.categories : [];
    } catch {
      existing = { categories: [], posts: [] };
    }
  }

  const byId = new Map(existing.posts.map((p) => [p.id, p]));
  const seenTitles = new Set(existing.posts.map((p) => normalizeTitleKey(p.title)));
  let addedCount = 0;

  for (const url of FEED_URLS) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; SteveLiveSync/1.0)" }
      });
      if (!res.ok) continue;
      const xml = await res.text();
      const fetchedItems = await parseFeedItems(xml);

      for (const item of fetchedItems) {
        const titleKey = normalizeTitleKey(item.title);
        if (!byId.has(item.id) && !seenTitles.has(titleKey)) {
          byId.set(item.id, item);
          seenTitles.add(titleKey);
          addedCount += 1;
        }
      }
    } catch (err) {
      console.error("Hiba a lekéréskor:", err.message);
    }
  }

  const posts = Array.from(byId.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  const categorySet = new Set(["Újdonságok", ...existing.categories]);
  for (const post of posts) {
    if (post.category) categorySet.add(post.category);
  }
  const categories = Array.from(categorySet);

  fs.writeFileSync(JSON_PATH, JSON.stringify({ categories, posts }, null, 2), "utf8");
  console.log(`Kész. Új: ${addedCount}, összesen: ${posts.length}, kategóriák: ${categories.join(", ")}`);
}

run();