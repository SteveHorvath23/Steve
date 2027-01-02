import fs from "node:fs/promises";
import crypto from "node:crypto";

const CATEGORIES = [
  { name: "Legfrissebb hírek", url: "https://www.apple.com/hu/newsroom/" },
  { name: "AirPods", url: "https://www.apple.com/hu/newsroom/topics/airpods/" },
  { name: "Apple Store", url: "https://www.apple.com/hu/newsroom/topics/app-store/" },
  { name: "Apple Arcade", url: "https://www.apple.com/hu/newsroom/topics/apple-arcade/" },
  { name: "Apple TV+", url: "https://www.apple.com/hu/newsroom/topics/apple-tv/" },
  { name: "Vállalati hírek", url: "https://www.apple.com/hu/newsroom/topics/company-news/" },
  { name: "Oktatás", url: "https://www.apple.com/hu/newsroom/topics/education/" },
  { name: "Környezetvédelem", url: "https://www.apple.com/hu/newsroom/topics/environment/" },
  { name: "Események", url: "https://www.apple.com/hu/newsroom/topics/events/" },
  { name: "Egészség", url: "https://www.apple.com/hu/newsroom/topics/health/" },
  { name: "iPad", url: "https://www.apple.com/hu/newsroom/topics/ipad/" },
  { name: "iPhone", url: "https://www.apple.com/hu/newsroom/topics/iphone/" },
  { name: "Mac", url: "https://www.apple.com/hu/newsroom/topics/mac/" },
  { name: "Music", url: "https://www.apple.com/hu/newsroom/topics/music/" },
  { name: "Apple Store hírek", url: "https://www.apple.com/hu/newsroom/topics/store-news/" },
  { name: "TV & Home", url: "https://www.apple.com/hu/newsroom/topics/tv-home/" },
  { name: "Watch", url: "https://www.apple.com/hu/newsroom/topics/watch/" }
];

const OUT_FILE = "./bejegyzesek.json";
const FETCH_CONCURRENCY = 6;
const USER_AGENT = "Mozilla/5.0 (compatible; SteveNewsroomSync/2.0; +https://steve.co.hu)";

function decodeEntities(str = "") {
  return str
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripTags(html = "") {
  return decodeEntities(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function makeId(category, url, title) {
  return crypto
    .createHash("sha1")
    .update(`${category}|${url}|${title}`)
    .digest("hex")
    .slice(0, 16);
}

function normalizeCategory(raw = "") {
  const val = String(raw || "").trim();
  if (val === "Apple Szolgáltatások" || val === "Apple Stories" || val === "Apple Történetek") {
    return "Legfrissebb hírek";
  }
  return val;
}

async function fetchHtml(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": "hu-HU,hu;q=0.9,en;q=0.5"
      },
      signal: controller.signal
    });
    if (!res.ok) return null;
    return await res.text();
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function parseArticleLinks(html, category, baseUrl) {
  const items = [];
  const anchorRegex = /<a[^>]+href="(\/hu\/newsroom\/\d{4}\/\d{2}\/[^"#?]+\/?)"[^>]*>([\s\S]*?)<\/a>/gi;
  const seen = new Set();
  let match;

  while ((match = anchorRegex.exec(html)) !== null) {
    const href = match[1];
    const fullUrl = new URL(href, baseUrl).toString();
    if (seen.has(fullUrl)) continue;
    seen.add(fullUrl);

    const inner = match[2];
    const imgMatch = inner.match(/<img[^>]+(?:data-src|src)="([^"]+)"/i);
    const title = stripTags(inner);
    const image = imgMatch ? new URL(imgMatch[1], baseUrl).toString() : "";

    items.push({
      id: makeId(category, fullUrl, title || fullUrl),
      category,
      title: title || "Apple Newsroom bejegyzés",
      url: fullUrl,
      image,
      date: new Date().toISOString().slice(0, 10),
      timestamp: Date.now()
    });
  }

  return items;
}

function extractArticleDetails(html, fallbackUrl) {
  if (!html) return null;

  const ogTitleMatch =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const title = decodeEntities(
    (ogTitleMatch?.[1] || (h1Match ? stripTags(h1Match[1]) : "")).trim()
  );

  const ogImgMatch =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  const image = ogImgMatch ? new URL(decodeEntities(ogImgMatch[1]), fallbackUrl).toString() : "";

  const dateMatch =
    html.match(/<time[^>]*datetime=["']([^"']+)["'][^>]*>/i) ||
    html.match(/<meta[^>]+name=["']article:published_time["'][^>]+content=["']([^"']+)["']/i);
  const publishedRaw = dateMatch?.[1] || "";
  const parsedDate = publishedRaw ? new Date(publishedRaw) : null;
  const hasValidDate = parsedDate && !Number.isNaN(parsedDate.getTime());
  const date = hasValidDate ? parsedDate.toISOString().slice(0, 10) : undefined;
  const timestamp = hasValidDate ? parsedDate.getTime() : undefined;

  const articleMatch =
    html.match(/<article[^>]*>([\s\S]*?)<\/article>/i) ||
    html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const bodyHtml = articleMatch ? articleMatch[1] : html;

  const cleanedBody = bodyHtml
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[\s\S]*?<\/nav>/gi, "")
    .replace(/<footer[\s\S]*?<\/footer>/gi, "");

  const paragraphs = [];
  const pRegex = /<(?:p|h2|h3|li)[^>]*>([\s\S]*?)<\/(?:p|h2|h3|li)>/gi;
  const seenParagraphs = new Set();
  let pMatch;

  while ((pMatch = pRegex.exec(cleanedBody)) !== null) {
    const text = stripTags(pMatch[1]);
    if (!text || text.length < 20) continue;
    if (/cookie|adatvédelem|felhasználási feltételek|newsroom archívum/i.test(text)) continue;
    if (seenParagraphs.has(text)) continue;
    seenParagraphs.add(text);
    paragraphs.push(text);
  }

  const content = paragraphs.join("\n\n");
  const excerpt = paragraphs[0] ? paragraphs[0].slice(0, 260) : "";

  return {
    ...(title ? { title } : {}),
    ...(image ? { image } : {}),
    ...(date ? { date } : {}),
    ...(timestamp ? { timestamp } : {}),
    paragraphs,
    content,
    excerpt,
    fullTextFetched: paragraphs.length > 0
  };
}

async function mapWithConcurrency(list, concurrency, worker) {
  const results = new Array(list.length);
  let cursor = 0;

  async function runNext() {
    while (cursor < list.length) {
      const idx = cursor++;
      results[idx] = await worker(list[idx], idx);
    }
  }

  const runners = Array.from({ length: Math.min(concurrency, list.length) }, runNext);
  await Promise.all(runners);
  return results;
}

async function sendOneSignalPush(newPosts) {
  const appId = process.env.ONESIGNAL_APP_ID;
  const apiKey = process.env.ONESIGNAL_REST_API_KEY;
  const baseUrl = (process.env.SITE_BASE_URL || "https://steve.co.hu").replace(/\/$/, "");

  if (!newPosts.length) {
    console.log("Nincs új bejegyzés, push értesítés nem ment ki.");
    return;
  }

  if (!appId || !apiKey) {
    console.error("Hiányzik ONESIGNAL_APP_ID vagy ONESIGNAL_REST_API_KEY.");
    return;
  }

  const latest = newPosts[0];
  const body =
    newPosts.length === 1
      ? `${latest.category}: ${latest.title}`
      : `${newPosts.length} új Apple Newsroom bejegyzés (pl. ${latest.category}: ${latest.title})`;

  const payload = {
    app_id: appId,
    included_segments: ["Total Subscriptions"],
    headings: { hu: "Új Steve bejegyzés", en: "New Steve post" },
    contents: { hu: body.slice(0, 180), en: body.slice(0, 180) },
    url: `${baseUrl}/tartalmak.bejegyzesek.html?category=${encodeURIComponent(latest.category)}`
  };

  if (latest.image && /^https:\/\//i.test(latest.image)) {
    payload.chrome_web_image = latest.image;
  }

  const res = await fetch("https://api.onesignal.com/notifications", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Key ${apiKey}`
    },
    body: JSON.stringify(payload)
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`OneSignal API hiba (${res.status}): ${text}`);
  }
  console.log("OneSignal push elküldve:", text);
}

async function main() {
  let previous = [];
  try {
    const raw = await fs.readFile(OUT_FILE, "utf8");
    const parsed = JSON.parse(raw);
    previous = Array.isArray(parsed) ? parsed : parsed?.posts || [];
  } catch (_) {}

  const prevIds = new Set(previous.map((p) => p.id));
  const merged = new Map(
    previous.map((p) => {
      const cat = normalizeCategory(p.category);
      return [p.id, { ...p, category: cat }];
    })
  );
  const discoveredByUrl = new Map();

  for (const cat of CATEGORIES) {
    const html = await fetchHtml(cat.url);
    if (!html) continue;
    const links = parseArticleLinks(html, cat.name, cat.url);
    console.log(`${cat.name}: ${links.length} link találva`);
    for (const item of links) {
      if (!discoveredByUrl.has(item.url)) {
        discoveredByUrl.set(item.url, item);
      }
    }
  }

  const allDiscovered = Array.from(discoveredByUrl.values());
  const newlyFound = [];

  await mapWithConcurrency(allDiscovered, FETCH_CONCURRENCY, async (item) => {
    const existing = merged.get(item.id);
    const needsFullText = !existing?.content || existing.content.length < 120;

    let details = null;
    if (needsFullText || !prevIds.has(item.id)) {
      const articleHtml = await fetchHtml(item.url);
      details = extractArticleDetails(articleHtml, item.url);
    }

    const record = {
      ...existing,
      ...item,
      ...(details || {}),
      id: item.id,
      category: normalizeCategory(existing?.category || item.category),
      title: details?.title || existing?.title || item.title,
      image: details?.image || existing?.image || item.image,
      date: details?.date || existing?.date || item.date,
      timestamp: details?.timestamp || existing?.timestamp || item.timestamp
    };

    if (!prevIds.has(record.id)) {
      newlyFound.push(record);
    }
    merged.set(record.id, record);
  });

  const allPosts = Array.from(merged.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  await fs.writeFile(OUT_FILE, JSON.stringify(allPosts, null, 2), "utf8");

  console.log(`Összes bejegyzés: ${allPosts.length}, új tételek: ${newlyFound.length}`);
  if (newlyFound.length > 0) {
    await sendOneSignalPush(newlyFound);
  }
}

main();