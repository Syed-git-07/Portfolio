import { safeUrl } from "./content";

// Cropped app screens for the hero deck (tall) and project cards (wide). A
// project whose image was changed in the owner studio keeps that image.
const screens = new Set([
  "kr-exports",
  "fee-portal",
  "achuppori",
  "sso",
  "riskguard",
  "scheduler",
  "ims",
  "youtube",
]);
const shipped = "/assets/projects/";

export const isShipped = (src) => src.startsWith(shipped);

// The screens that read best at a glance, for stacks that only show a few.
const leads = ["fee-portal", "scheduler", "kr-exports", "achuppori"];

export function leadProjects(projects) {
  const first = leads
    .map((id) => projects.find((p) => p.id === id))
    .filter(Boolean);
  return [...first, ...projects.filter((p) => !first.includes(p))].slice(0, 4);
}

export function projectCover(project, shape = "wide") {
  const src = safeUrl(project.image, "media") || "";
  return screens.has(project.id) && isShipped(src)
    ? { src: `${shipped}screens/${project.id}-${shape}.webp`, screen: true }
    : { src, screen: false };
}
