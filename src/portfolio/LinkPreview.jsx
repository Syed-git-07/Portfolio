import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useSpring } from "motion/react";
import {
  platforms,
  skillrack,
  loadCalendar,
  loadSkillRack,
} from "./activity";
import { projectCover } from "./projectCovers";
import { safeUrl } from "./content";
import "./link-preview.css";

const WIDTH = 340,
  HEIGHT = 212,
  GAP = 24;
// Captures of public pages. Sites that block visitors or embedding have none.
const repositories = new Set([
  "achuppori",
  "riskguard",
  "scheduler",
  "youtube",
]);
const page = (name) => `/assets/links/${name}.webp`;
const shippedResume = "/assets/syed-sufyan-resume.pdf";
const same = (a, b) =>
  !!a &&
  !!b &&
  a.replace(/\/$/, "").toLowerCase() === b.replace(/\/$/, "").toLowerCase();

// Decides what, if anything, a link can show. Nothing is requested from the
// linked site: cards use the portfolio's own content and activity data.
function previewFor(link, { profile, projects }) {
  const href = link.getAttribute("href") || "";
  if (href.startsWith("#project/")) {
    if (link.dataset.peek === undefined) return null;
    const project = projects.find((p) => "#project/" + p.id === href);
    return project && { kind: "project", id: project.id, project };
  }
  if (href === shippedResume) return { kind: "resume", id: "resume" };
  const platform = platforms.find((p) => same(p.href, href));
  if (platform) return { kind: "activity", id: platform.id, platform };
  if (same(skillrack.href, href)) return { kind: "skillrack", id: "skillrack" };
  if (same(safeUrl(profile.linkedin), href))
    return { kind: "person", id: "linkedin", profile };
  const live = projects.find((p) => same(p.url, href));
  // An open project already shows this screen.
  if (live && link.closest("dialog")) return null;
  if (live) return { kind: "project", id: live.id, project: live };
  const source = projects.find((p) => same(p.source, href));
  return source
    ? { kind: "source", id: source.id + "-source", project: source }
    : null;
}

function useLoaded(load, source, onUnavailable) {
  const [value, setValue] = useState(null);
  useEffect(() => {
    let active = true;
    load(source).then(
      (result) => active && setValue(result),
      () => active && onUnavailable?.(),
    );
    return () => {
      active = false;
    };
  }, [load, source, onUnavailable]);
  return value;
}

function Grid({ days, weeks }) {
  // Calendars start on a Sunday, so whole weeks fill whole columns.
  const recent = days?.slice(
    Math.max(0, Math.ceil(days.length / 7) - weeks) * 7,
  );
  return (
    <svg viewBox={`0 0 ${weeks * 11 - 2} 75`}>
      {Array.from({ length: recent?.length ?? weeks * 7 }, (_, i) => (
        <rect
          key={i}
          x={Math.floor(i / 7) * 11}
          y={(i % 7) * 11}
          width="9"
          height="9"
          rx="2"
          data-level={recent?.[i].level ?? 0}
        />
      ))}
    </svg>
  );
}

const sum = (days) => days.reduce((total, day) => total + day.count, 0);

function GitHubPage() {
  const days = useLoaded(loadCalendar, platforms[0]);
  return (
    <>
      <img src={page("github")} alt="" />
      {days && (
        <div className="peek-live" data-platform="github">
          <b>{sum(days).toLocaleString("en")}</b> contributions in the last year
          <Grid days={days} weeks={11} />
        </div>
      )}
    </>
  );
}

function SkillRackPage() {
  const data = useLoaded(loadSkillRack);
  return (
    <>
      <img src={page("skillrack")} alt="" />
      {data && (
        <div className="peek-live" data-platform="skillrack">
          <b>{data.solved.toLocaleString("en")}</b> programs solved
          <span>
            {data.languages
              .slice(0, 3)
              .map(({ name }) => name)
              .join(", ")}
          </span>
        </div>
      )}
    </>
  );
}

function Activity({ platform, onUnavailable }) {
  const days = useLoaded(loadCalendar, platform, onUnavailable);
  return (
    <div className="peek-activity" data-platform={platform.id}>
      <header>
        <strong>{platform.name}</strong>
        <span>{platform.account}</span>
      </header>
      <p>
        {days && (
          <>
            <b>{sum(days).toLocaleString("en")}</b> {platform.unit}s in the last
            year
          </>
        )}
      </p>
      <Grid days={days} weeks={26} />
    </div>
  );
}

function Card({ item, onUnavailable }) {
  const { kind, project, platform, profile } = item;
  if (kind === "project") return <img src={projectCover(project).src} alt="" />;
  if (kind === "resume")
    return <img src="/assets/resume-preview.webp" alt="" />;
  if (platform?.id === "github") return <GitHubPage />;
  if (kind === "activity")
    return <Activity platform={platform} onUnavailable={onUnavailable} />;
  if (kind === "skillrack")
    return <SkillRackPage />;
  if (kind === "source" && repositories.has(project.id))
    return <img src={page(project.id)} alt="" />;
  if (kind === "source")
    return (
      <div className="peek-source">
        <strong>{new URL(project.source).pathname.slice(1)}</strong>
        <p>{project.description}</p>
        <span>{project.tags}</span>
      </div>
    );
  return (
    <div className="peek-person">
      <i />
      <img src={safeUrl(profile.photo, "media") || undefined} alt="" />
      <strong>{profile.name}</strong>
      <p>{profile.role}</p>
      <span>{profile.location}</span>
    </div>
  );
}

function Sheet({ item, paused, x, y, turn, onUnavailable }) {
  const sheet = useRef(null);
  // The top layer keeps the card above an open project dialog.
  useLayoutEffect(() => {
    sheet.current.showPopover?.();
  }, []);
  return (
    <motion.div
      ref={sheet}
      popover="manual"
      className="peek"
      aria-hidden="true"
      style={paused ? { x: x.get(), y: y.get() } : { x, y, rotate: turn }}
      initial={{ opacity: 0, scale: paused ? 1 : 0.82 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: paused ? 1 : 0.9 }}
      transition={{ duration: paused ? 0 : 0.2, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <Card item={item} onUnavailable={onUnavailable} />
    </motion.div>
  );
}

export function LinkPreview({ content, paused }) {
  const [item, setItem] = useState(null);
  const close = useCallback(() => setItem(null), []);
  const spring = { stiffness: 260, damping: 26, mass: 0.7 };
  const x = useSpring(0, spring),
    y = useSpring(0, spring),
    turn = useSpring(0, { stiffness: 140, damping: 12 });
  useEffect(() => {
    let current = null,
      last = 0;
    function place(left, top, bottom, settle) {
      const half = WIDTH / 2 + 12;
      const toX = Math.max(
        half,
        Math.min(document.documentElement.clientWidth - half, left),
      );
      const below = top < HEIGHT + GAP + 12;
      const toY = below ? bottom + GAP : top - HEIGHT - GAP;
      if (settle) {
        x.jump(toX);
        y.jump(toY + (below ? -14 : 14));
        turn.jump(0);
      }
      x.set(toX);
      y.set(toY);
      turn.set(settle ? 0 : Math.max(-9, Math.min(9, (left - last) * 1.1)));
      last = left;
    }
    function hide() {
      current = null;
      setItem(null);
    }
    function show(link, left, top, bottom) {
      const next = previewFor(link, content);
      if (!next) return hide();
      current = link;
      place(left, top, bottom, true);
      setItem(next);
    }
    const linkOf = (event) => event.target.closest?.("a[href]") || null;
    const over = (event) => {
      if (event.pointerType !== "mouse") return;
      const link = linkOf(event);
      if (link === current) return;
      if (link) show(link, event.clientX, event.clientY, event.clientY + 20);
      else if (current) hide();
    };
    const move = (event) => {
      if (current && event.pointerType === "mouse")
        place(event.clientX, event.clientY, event.clientY + 20, false);
    };
    const focus = (event) => {
      const link = linkOf(event);
      if (!link?.matches(":focus-visible")) return;
      const box = link.getBoundingClientRect();
      show(link, box.left + box.width / 2, box.top, box.bottom);
    };
    const key = (event) => event.key === "Escape" && hide();
    const abort = new AbortController();
    const options = { signal: abort.signal, passive: true };
    document.addEventListener("pointerover", over, options);
    document.addEventListener("pointermove", move, options);
    document.documentElement.addEventListener("pointerleave", hide, options);
    document.addEventListener("focusin", focus, options);
    document.addEventListener("focusout", hide, options);
    document.addEventListener("click", hide, options);
    document.addEventListener("keydown", key, options);
    window.addEventListener("blur", hide, options);
    return () => abort.abort();
  }, [content, x, y, turn]);
  return (
    <AnimatePresence>
      {item && (
        <Sheet
          key={item.id}
          {...{ item, paused, x, y, turn }}
          onUnavailable={close}
        />
      )}
    </AnimatePresence>
  );
}
