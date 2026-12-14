const PROFILE =
  "https://www.skillrack.com/faces/resume.xhtml?id=485835&key=120826515554b7f0dae2473f844a10ac41ee022c";
const names = { Python3: "Python", CPP: "C++", CPP23: "C++" };
const languages = ["C", "Python3", "Java", "CPP23", "CPP", "SQL"];

// Only these totals leave the server; the profile page holds personal details.
export function parseSkillRack(html) {
  const totals = new Map();
  for (const [, value, label] of html.matchAll(
    /<div class="value">((?:(?!<\/div>)[\s\S]){0,400})<\/div>\s*<div class="label">([^<]{1,300})<\/div>/g,
  )) {
    const text = value.replace(/<[^>]*>/g, "").trim();
    if (/^\d{1,7}$/.test(text)) totals.set(label.trim(), Number(text));
  }
  const solved = totals.get("PROGRAMS SOLVED");
  if (!Number.isSafeInteger(solved)) throw new Error("Profile unavailable");
  const counts = new Map();
  for (const key of languages) {
    const name = names[key] || key;
    if (totals.get(key))
      counts.set(name, (counts.get(name) || 0) + totals.get(key));
  }
  return {
    solved,
    languages: [...counts]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
  };
}

export async function fetchSkillRack() {
  const response = await fetch(PROFILE, {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Profile unavailable");
  return parseSkillRack(await response.text());
}

let cached,
  pending,
  nextRefresh = 0;
export default async function skillrack(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.statusCode = 405;
    return res.end("{}");
  }
  if (Date.now() >= nextRefresh) {
    pending ??= fetchSkillRack()
      .then((value) => {
        cached = value;
        nextRefresh = Date.now() + 6 * 3600000;
      })
      .catch(() => {
        nextRefresh = Date.now() + 60000;
      })
      .finally(() => {
        pending = undefined;
      });
    await pending;
  }
  res.setHeader(
    "Cache-Control",
    cached
      ? "public, max-age=900, s-maxage=21600, stale-while-revalidate=86400"
      : "no-store",
  );
  res.statusCode = cached ? 200 : 503;
  res.end(JSON.stringify(cached || { error: "Profile unavailable" }));
}
