// Dates and scans for the shipped records; others show their text only.
export const records = {
  project: { date: "March 2025", ratio: 1800 / 1274 },
  quiz: { date: "March 2025", ratio: 1800 / 1261 },
  ctf: { date: "March 2025", ratio: 1800 / 1247 },
  relay: { date: "August 2025", ratio: 1280 / 904 },
  enigma: { date: "September 2025", ratio: 1240 / 560 },
  mapathon: { date: "July 2025", ratio: 1800 / 1391 },
  codestorm: { date: "April 2025", ratio: 1140 / 1700 },
  rbi: { date: "September 2024", ratio: 1800 / 1273 },
};
const folder = "/assets/achievements/";

export const scan = ({ id }) => `${folder}${id}.webp`;
export const preview = ({ id }) =>
  id in records ? `${folder}preview/${id}.webp` : null;
