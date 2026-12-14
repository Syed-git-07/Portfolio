import { useEffect, useMemo, useRef, useState } from "react";
import { useScroll } from "motion/react";
import { platforms, loadCalendar } from "./activity";
import { contributionScene } from "./contributionScene";
import "./github-activity.css";

const dateFormat = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const formatDate = (day) => dateFormat.format(new Date(day.date));

export default function GitHubActivity({ paused }) {
  const section = useRef(null),
    stage = useRef(null),
    heading = useRef(null),
    canvas = useRef(null);
  const scene = useRef(null),
    redraw = useRef(null),
    selection = useRef(-1);
  const [enabled, setEnabled] = useState(false),
    [results, setResults] = useState(null),
    [selected, setSelected] = useState(-1);
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start start", "end end"],
  });

  useEffect(() => {
    const near = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setEnabled(true);
          near.disconnect();
        }
      },
      { rootMargin: "100% 0px" },
    );
    near.observe(section.current);
    return () => near.disconnect();
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    Promise.allSettled(platforms.map(loadCalendar)).then((settled) => {
      if (active) setResults(settled.map((result) => result.value || null));
    });
    return () => {
      active = false;
    };
  }, [enabled]);

  const loaded = useMemo(
    () =>
      results
        ? platforms
            .map((platform, i) => ({ platform, days: results[i] }))
            .filter((entry) => entry.days)
        : [],
    [results],
  );
  const flat = useMemo(
    () =>
      loaded.flatMap(({ platform, days }) =>
        days.map((day) => ({ platform, day })),
      ),
    [loaded],
  );

  useEffect(() => {
    if (!loaded.length) return;
    const instance = contributionScene(
      canvas.current,
      loaded.map((entry) => entry.days),
    );
    if (!instance) return;
    scene.current = instance;
    let visible = false,
      frame = 0;
    function schedule() {
      if (!visible || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        instance.draw(paused ? 1 : scrollYProgress.get(), selection.current);
      });
    }
    redraw.current = schedule;
    const resize = new ResizeObserver(() => {
      instance.resize(heading.current.offsetTop + heading.current.offsetHeight);
      schedule();
    });
    resize.observe(canvas.current);
    resize.observe(heading.current);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    observer.observe(stage.current);
    const stop = scrollYProgress.on("change", schedule);
    return () => {
      stop();
      resize.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      scene.current = null;
      redraw.current = null;
    };
  }, [loaded, paused, scrollYProgress]);

  function select(i) {
    if (selection.current === i) return;
    selection.current = i;
    setSelected(i);
    redraw.current?.();
  }
  function point(e) {
    const r = e.currentTarget.getBoundingClientRect();
    select(scene.current?.hit(e.clientX - r.left, e.clientY - r.top) ?? -1);
  }
  function key(e) {
    const steps = { ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1 };
    if (!flat.length || !(e.key in steps)) return;
    e.preventDefault();
    select(
      Math.min(flat.length - 1, Math.max(0, selection.current + steps[e.key])),
    );
  }

  const current = flat[selected];
  const plural = (n, unit) => unit + (n === 1 ? "" : "s");
  return (
    <section
      id="github-activity"
      className="github-activity ed-zone"
      data-still={paused || undefined}
      ref={section}
      aria-labelledby="activity-heading"
    >
      <div className="activity-stage" ref={stage}>
        <h2 id="activity-heading" ref={heading}>
          {platforms.map((platform, i) => {
            const total = results?.[i]?.reduce((sum, d) => sum + d.count, 0);
            return (
              <span key={platform.id} data-platform={platform.id}>
                {total !== undefined && <b>{total.toLocaleString("en")} </b>}
                {plural(total, platform.unit)} on{" "}
                <a
                  href={platform.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {platform.name}
                </a>
              </span>
            );
          })}
        </h2>
        <canvas
          ref={canvas}
          tabIndex={flat.length ? 0 : -1}
          role="group"
          aria-label="Daily GitHub contributions and LeetCode submissions. Use arrow keys to explore dates."
          aria-describedby="activity-day"
          onKeyDown={key}
          onFocus={(e) => {
            if (
              flat.length &&
              selected < 0 &&
              e.target.matches(":focus-visible")
            )
              select(flat.length - 1);
          }}
          onBlur={() => select(-1)}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={() => select(-1)}
        />
        {!loaded.length && (
          <p className="activity-status" role="status">
            {results ? "Activity calendar unavailable." : "Loading activity…"}
          </p>
        )}
        <p className="activity-day" id="activity-day" aria-live="polite">
          {current
            ? `${formatDate(current.day)} · ${current.day.count} ${current.platform.name} ${plural(current.day.count, current.platform.unit)}`
            : loaded.length > 0 &&
              `${formatDate(loaded[0].days[0])} – ${formatDate(loaded[0].days.at(-1))}`}
        </p>
      </div>
    </section>
  );
}
