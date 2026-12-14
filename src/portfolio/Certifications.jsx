import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Pause, Play } from "lucide-react";
import Modal from "./Modal";
import { safeUrl } from "./content";
import "./certifications.css";

const shipped = /^\/assets\/certificates\/([a-z0-9-]+\.webp)$/;

function sources(certificate) {
  const image =
    safeUrl(certificate.image, "media") ||
    "/assets/certificate-placeholder.svg";
  return {
    image,
    preview: image.replace(shipped, "/assets/certificates/preview/$1"),
    file: safeUrl(certificate.file, "media") || image,
  };
}

const limit = (value, most) => Math.max(-most, Math.min(most, value));

const DRIFT = -30; // px per second

// The sheets ride the wire in an endless loop. Each one is also a damped
// pendulum pinned at its clip: changes of pace, scrolling and a passing
// pointer all feed the same angle, so they blend and interrupt.
function useLoop(line, resting, paused) {
  useEffect(() => {
    if (paused) return;
    const root = line.current;
    const wire = root.querySelector(".certs-wire");
    const sheets = [...root.querySelectorAll("li")].map((item, i) => ({
      item,
      el: item.querySelector(".cert-sheet"),
      angle: 0,
      speed: 0,
      stiffness: 26 + ((i * 7) % 5) * 2.4,
      sign: i % 2 ? 1 : -1,
    }));
    const find = (event) => {
      const el = event.target.closest?.(".cert-sheet");
      return sheets.find((sheet) => sheet.el === el);
    };
    let width = 0,
      step = 0,
      loop = 0,
      sag = 0;
    let travel = 0,
      pace = DRIFT;
    let frame = 0,
      previous = 0,
      lastScroll = 0,
      entered = false;
    let held = null,
      hovered = null,
      focused = null,
      dragged = false;

    const leftOf = (i) =>
      (((((i + 1) * step + travel) % loop) + loop) % loop) - step;

    function place() {
      sheets.forEach(({ item }, i) => {
        const left = leftOf(i);
        const t = (left + step / 2) / width;
        item.style.translate = `${left}px ${Math.max(-0.4, 4 * t * (1 - t)) * sag}px`;
      });
    }
    function measure() {
      const before = step;
      width = root.clientWidth;
      sag = wire.clientHeight;
      step =
        width > 860 ? Math.max(width / 5, 230) : Math.min(width * 0.76, 400);
      // Always enough wire outside the view for a sheet to wrap unseen.
      step = Math.max(step, width / Math.max(1, sheets.length - 1));
      loop = step * sheets.length;
      if (before) travel *= step / before;
      else if (width <= 860) travel = (width - step) / 2;
      root.style.setProperty("--step", step + "px");
      root.style.setProperty(
        "--tallest",
        Math.max(...sheets.map(({ item }) => item.offsetHeight)) + "px",
      );
      place();
    }
    function tick(time) {
      const dt = Math.min(0.032, (time - previous) / 1000);
      previous = time;
      const scrolled = limit(window.scrollY - lastScroll, 60);
      lastScroll = window.scrollY;
      const before = pace;
      if (held) {
        const moved = held.x - held.last;
        held.last = held.x;
        travel += moved;
        if (dt) pace += (limit(moved / dt, 2400) - pace) * 0.35;
      } else {
        let goal = resting.current || hovered ? 0 : DRIFT;
        if (focused) {
          let off = leftOf(sheets.indexOf(focused)) - (width - step) / 2;
          if (off > loop / 2) off -= loop;
          goal = limit(-off * 5, 2200);
        }
        pace += (goal - pace) * (1 - Math.exp(-dt * (focused ? 9 : 2.6)));
        travel += pace * dt;
      }
      travel %= loop;
      place();
      const jolt = limit(pace - before, 90) * 0.0022;
      sheets.forEach((sheet, i) => {
        sheet.speed += scrolled * sheet.sign * 0.0075 + jolt;
        const breeze = Math.sin(time / 1700 + i * 1.3) * 0.34;
        sheet.speed += (breeze - sheet.stiffness * Math.sin(sheet.angle)) * dt;
        sheet.speed *= Math.exp(-1.5 * dt);
        sheet.angle = limit(sheet.angle + sheet.speed * dt, 0.34);
        sheet.el.style.rotate = sheet.angle + "rad";
      });
      frame = requestAnimationFrame(tick);
    }
    const size = new ResizeObserver(measure);
    size.observe(root);
    measure();
    document.fonts.ready.then(measure);
    const observer = new IntersectionObserver(
      ([entry]) => {
        cancelAnimationFrame(frame);
        frame = 0;
        if (!entry.isIntersecting) return;
        if (!entered) {
          entered = true;
          for (const sheet of sheets) sheet.angle = sheet.sign * 0.2;
        }
        previous = performance.now();
        lastScroll = window.scrollY;
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.05 },
    );
    observer.observe(root);

    function down(event) {
      if (event.button !== 0 || !event.isPrimary) return;
      dragged = false;
      held = { start: event.clientX, x: event.clientX, last: event.clientX };
    }
    function move(event) {
      if (held) {
        held.x = event.clientX;
        if (Math.abs(held.x - held.start) > 6) dragged = true;
        return;
      }
      if (event.pointerType === "touch") return;
      focused = null;
      const sheet = find(event);
      hovered = sheet;
      if (sheet) sheet.speed -= limit(event.movementX, 40) * 0.011;
    }
    function up() {
      held = null;
    }
    function leave() {
      hovered = null;
    }
    // Pulling the line along should not also open a certificate.
    function click(event) {
      if (!dragged || !event.detail) return;
      dragged = false;
      event.preventDefault();
      event.stopPropagation();
    }
    const abort = new AbortController();
    const options = { signal: abort.signal };
    root.addEventListener("pointerdown", down, options);
    window.addEventListener("pointermove", move, options);
    window.addEventListener("pointerup", up, options);
    window.addEventListener("pointercancel", up, options);
    window.addEventListener("blur", up, options);
    document.documentElement.addEventListener("pointerleave", leave, options);
    root.addEventListener("click", click, { ...options, capture: true });
    root.addEventListener(
      "focusin",
      (event) => {
        focused = event.target.matches(":focus-visible") ? find(event) : null;
      },
      options,
    );
    root.addEventListener("focusout", () => (focused = null), options);
    return () => {
      abort.abort();
      observer.disconnect();
      size.disconnect();
      cancelAnimationFrame(frame);
      for (const { item, el } of sheets)
        item.style.translate = el.style.rotate = "";
    };
  }, [line, resting, paused]);
}

export default function Certifications({ certificates, paused }) {
  const line = useRef(null);
  const [viewing, setViewing] = useState(null);
  const close = useCallback(() => setViewing(null), []);
  const view = viewing && sources(viewing);
  const resting = useRef(false);
  const [stopped, setStopped] = useState(false);
  useLoop(line, resting, paused);

  return (
    <section
      id="capabilities"
      className="certs ed-zone"
      aria-labelledby="credentials"
    >
      <h2 id="credentials">Certifications</h2>
      <div className="certs-scroll" data-still={paused || undefined}>
        <ul
          className="certs-line"
          ref={line}
          style={{ "--count": certificates.length }}
        >
          <svg
            className="certs-wire"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0 0Q50 200 100 0" vectorEffect="non-scaling-stroke" />
          </svg>
          {certificates.map((c, i) => {
            const t = 0.025 + (0.95 * (i + 0.5)) / certificates.length;
            return (
              <li key={c.id} style={{ "--drop": 4 * t * (1 - t) }}>
                <button
                  type="button"
                  className="cert-sheet"
                  aria-haspopup="dialog"
                  aria-label={"View certificate: " + c.title}
                  data-cursor="View certificate"
                  onClick={() => setViewing(c)}
                >
                  <i aria-hidden="true" />
                  <img
                    src={sources(c).preview}
                    width="900"
                    height="645"
                    alt=""
                    loading="lazy"
                    draggable="false"
                  />
                </button>
                <p>
                  <strong>{c.title}</strong>
                  <span>
                    {c.issuer} · {c.score}
                  </span>
                </p>
              </li>
            );
          })}
        </ul>
        {!paused && (
          <button
            type="button"
            className="certs-toggle"
            aria-label={stopped ? "Play certificates" : "Pause certificates"}
            onClick={() => {
              resting.current = !stopped;
              setStopped(!stopped);
            }}
          >
            {stopped ? <Play size={17} /> : <Pause size={17} />}
          </button>
        )}
      </div>
      {viewing && (
        <Modal variant="certificate-view" title={viewing.title} onClose={close}>
          <div className="certificate-view-bar">
            <p>
              <strong>{viewing.title}</strong>
              <small>
                {viewing.issuer} · {viewing.score}
              </small>
            </p>
            <a href={view.file} download aria-label="Download certificate">
              <Download size={16} aria-hidden="true" />
              <span>Download</span>
            </a>
          </div>
          <img
            src={view.image}
            width="3574"
            height="2560"
            alt={viewing.title}
          />
        </Modal>
      )}
    </section>
  );
}
