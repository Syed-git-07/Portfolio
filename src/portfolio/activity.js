export const platforms = [
  {
    id: "github",
    name: "GitHub",
    account: "Syed-git-07",
    href: "https://github.com/Syed-git-07",
    unit: "contribution",
  },
  {
    id: "leetcode",
    name: "LeetCode",
    account: "Mightbe_Syed",
    href: "https://leetcode.com/u/Mightbe_Syed/",
    unit: "submission",
  },
];

export const skillrack = {
  id: "skillrack",
  name: "SkillRack",
  href: "https://www.skillrack.com/profile/485835/120826515554b7f0dae2473f844a10ac41ee022c",
};

async function first(path, read) {
  for (const url of ["/api/" + path, "/" + path + ".json"]) {
    try {
      const response = await fetch(url);
      const value = response.ok && read(await response.json());
      if (value) return value;
    } catch {
      // Try the next source.
    }
  }
  throw new Error("Unavailable");
}

// Sections and link previews share one request per source.
const requests = new Map();
function once(path, read) {
  if (!requests.has(path)) {
    const value = first(path, read);
    requests.set(path, value);
    value.catch(() => requests.delete(path));
  }
  return requests.get(path);
}

export const loadCalendar = (platform) =>
  once(
    platform.id + "-activity",
    (data) =>
      data.account === platform.account &&
      Array.isArray(data.days) &&
      data.days.length > 0 &&
      data.days,
  );

export const loadSkillRack = () =>
  once(
    "skillrack",
    (data) =>
      Number.isSafeInteger(data.solved) &&
      Array.isArray(data.languages) &&
      data,
  );
