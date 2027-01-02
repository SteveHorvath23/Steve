import { execSync } from "node:child_process";
import fs from "node:fs";

const APP_ID = process.env.ONESIGNAL_APP_ID || "1ecfcaa2-1f8f-4a90-9298-e104ccf9f038";
const API_KEY = process.env.ONESIGNAL_REST_API_KEY;
const SITE_BASE_URL = (process.env.SITE_BASE_URL || "https://stevestore.hu").replace(/\/+$/, "");
const MAX_NOTIFICATIONS_PER_RUN = 5;

function loadPosts(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : parsed?.posts;
    return Array.isArray(list) ? list.filter((p) => p && p.id) : [];
  } catch {
    return [];
  }
}

if (!API_KEY) {
  console.log("ONESIGNAL_REST_API_KEY nincs beállítva, push küldés kihagyva.");
  process.exit(0);
}

const currentRaw = fs.existsSync("./bejegyzesek.json")
  ? fs.readFileSync("./bejegyzesek.json", "utf8")
  : "";
const currentPosts = loadPosts(currentRaw);

if (!currentPosts.length) {
  console.log("A bejegyzesek.json üres, push küldés kihagyva.");
  process.exit(0);
}

let previousPosts = [];
try {
  const prevRaw = execSync("git show HEAD~1:bejegyzesek.json", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"]
  });
  previousPosts = loadPosts(prevRaw);
} catch {
  console.log("Nincs előző bejegyzesek.json commit, tömeges push küldés kihagyva.");
  process.exit(0);
}

// Ha az előző verzió üres volt (pl. kézi kiürítés/újratöltés), ne küldjünk tömeges push-t.
if (!previousPosts.length) {
  console.log("Az előző bejegyzesek.json üres volt, push küldés kihagyva az újrainicializálás miatt.");
  process.exit(0);
}

const previousIds = new Set(previousPosts.map((p) => p.id));
const newPosts = currentPosts
  .filter((p) => !previousIds.has(p.id))
  .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

if (!newPosts.length) {
  console.log("Nincs új bejegyzés a bejegyzesek.json fájlban.");
  process.exit(0);
}

for (const post of newPosts.slice(0, MAX_NOTIFICATIONS_PER_RUN)) {
  const url = `${SITE_BASE_URL}/bejegyzes.html?id=${encodeURIComponent(post.id)}`;
  const res = await fetch("https://api.onesignal.com/notifications", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Key ${API_KEY}`
    },
    body: JSON.stringify({
      app_id: APP_ID,
      included_segments: ["Subscribed Users"],
      headings: { hu: "Új Steve bejegyzés", en: "New Steve post" },
      contents: {
        hu: `${post.category || "Apple Newsroom"}: ${post.title}`,
        en: `${post.category || "Apple Newsroom"}: ${post.title}`
      },
      url,
      web_url: url
    })
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`OneSignal hiba (${res.status}): ${text}`);
  }
  console.log(`Elküldve: ${post.id} - ${post.title}`);
}
