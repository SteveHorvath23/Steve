import fs from "node:fs/promises";
import crypto from "node:crypto";

const CATEGORIES = [
  { name: "Apple Szolgáltatások", url: "https://www.apple.com/hu/newsroom/apple-services/" },
  { name: "Apple Stories", url: "https://www.apple.com/hu/newsroom/apple-stories/" },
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

function stripTags(html = "") {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function makeId(category, url, title) {
  return crypto
    .createHash("sha1")
    .update(`${category}|${url}|${title}`)
    .digest("hex")
    .slice(0, 16);
}

function parseArticles(html, category, baseUrl) {
  const results = [];
  const anchorRegex = /<a[^>]+href="(\/hu\/newsroom\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  const seen = new Set();
  let match;

  while ((match = anchorRegex.exec(html)) !== null) {
    const href = match[1];
    if (
      href.endsWith("/apple-services/") ||
      href.endsWith("/apple-stories/") ||
      href.includes("/topics/")
    ) {
      continue;
    }

    const fullUrl = new URL(href, baseUrl).toString();
    if (seen.has(fullUrl)) continue;
    seen.add(fullUrl);

    const inner = match[2];
    const imgMatch = inner.match(/<img[^>]+(?:data-src|src)="([^"]+)"/i);
    const title = stripTags(inner);
    if (!title || title.length < 6) continue;

    const image = imgMatch ? new URL(imgMatch[1], baseUrl).toString() : "";
    results.push({
      id: makeId(category, fullUrl, title),
      category,
      title,
      url: fullUrl,
      image,
      date: new Date().toISOString().slice(0, 10),
      timestamp: Date.now()
    });
  }

  return results.slice(0, 25);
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
  const isManual = process.env.GITHUB_EVENT_NAME === "workflow_dispatch";
  let previous = [];
  try {
    const raw = await fs.readFile(OUT_FILE, "utf8");
    const parsed = JSON.parse(raw);
    previous = Array.isArray(parsed) ? parsed : parsed?.posts || [];
  } catch (_) {}

  const prevIds = new Set(previous.map((p) => p.id));
  const merged = new Map(previous.map((p) => [p.id, p]));
  const newlyFound = [];

  for (const cat of CATEGORIES) {
    try {
      const res = await fetch(cat.url, {
        headers: { "User-Agent": "Mozilla/5.0 SteveNewsroomSync/1.0" }
      });
      if (!res.ok) continue;
      const html = await res.text();
      const items = parseArticles(html, cat.name, cat.url);
      for (const item of items) {
        if (!prevIds.has(item.id)) newlyFound.push(item);
        merged.set(item.id, { ...merged.get(item.id), ...item });
      }
    } catch (_) {}
  }

  const allPosts = Array.from(merged.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  await fs.writeFile(OUT_FILE, JSON.stringify(allPosts, null, 2), "utf8");

  console.log(`Esemény: ${process.env.GITHUB_EVENT_NAME || "local"}, új tételek: ${newlyFound.length}`);
  if (newlyFound.length > 0) {
    await sendOneSignalPush(newlyFound);
  } else if (isManual) {
    console.log("Kézi futtatásnál nem volt új azonosító a bejegyzesek.json-hoz képest.");
  }
}

main();