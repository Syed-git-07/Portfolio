import { useCallback, useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import Modal from "./Modal";
import { preview, records, scan } from "./achievementScans";
import "./achievements.css";

const places = ["first", "second", "third"];
const numbers = ["", "one", "two", "three", "four", "five", "six"];

const rankOf = ({ award }) =>
  Number(/^([123])(?:st|nd|rd)\b/i.exec(award)?.[1]);

// "Three firsts, one second, one third."
function tally(winners) {
  const text = places
    .map((place, i) => {
      const n = winners.filter((a) => rankOf(a) === i + 1).length;
      return n && `${numbers[n] || n} ${place}${n > 1 ? "s" : ""}`;
    })
    .filter(Boolean)
    .join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

function Scan({ item }) {
  const record = records[item.id];
  return record ? (
    <span className="podium-paper" style={{ "--ratio": record.ratio }}>
      <img src={preview(item)} alt="" loading="lazy" draggable="false" />
    </span>
  ) : null;
}

function lean(event) {
  if (event.pointerType !== "mouse") return;
  const box = event.currentTarget.getBoundingClientRect();
  const across = (event.clientX - box.left) / box.width - 0.5;
  event.currentTarget.style.setProperty("--lean", across * 9 + "deg");
}

function Open({ item, onView, children, ...props }) {
  return records[item.id] ? (
    <button
      type="button"
      aria-haspopup="dialog"
      data-cursor="View certificate"
      onClick={() => onView(item)}
      {...props}
    >
      {children}
    </button>
  ) : (
    <div {...props}>{children}</div>
  );
}

export default function Achievements({ achievements, paused }) {
  const podium = useRef(null);
  const [raised, setRaised] = useState(false);
  const [viewing, setViewing] = useState(null);
  const close = useCallback(() => setViewing(null), []);
  const { scrollYProgress } = useScroll({
    target: podium,
    offset: ["start 92%", "start 22%"],
  });
  useMotionValueEvent(scrollYProgress, "change", (value) => {
    if (value > 0.72) setRaised(true);
    else if (value < 0.1) setRaised(false);
  });
  const ranked = (rank) => achievements.filter((a) => rankOf(a) === rank);
  // As on a real podium, first place stands in the middle.
  const winners = [...ranked(2), ...ranked(1), ...ranked(3)];
  const others = achievements.filter((a) => !rankOf(a));
  const middle = (winners.length - 1) / 2;

  return (
    <section
      id="achievements"
      className="feats ed-zone"
      aria-labelledby="achievements-heading"
    >
      <h2 id="achievements-heading">
        {winners.length ? tally(winners) : "Achievements"}
      </h2>
      {winners.length > 0 && (
        <motion.div
          className="podium"
          ref={podium}
          data-raised={paused || raised || undefined}
          style={{ "--p": paused ? 1 : scrollYProgress }}
        >
          <ul style={{ "--count": winners.length }}>
            {winners.map((item, i) => (
              <li
                key={item.id}
                data-rank={rankOf(item)}
                style={{ "--late": Math.abs(i - middle), "--i": i }}
              >
                <Open
                  item={item}
                  onView={setViewing}
                  className="plinth"
                  onPointerMove={lean}
                >
                  <Scan item={item} />
                  <span className="plinth-top" aria-hidden="true" />
                  <span className="plinth-face">
                    <b>
                      {rankOf(item)}
                      <sup>{item.award.slice(1, 3)}</sup>
                    </b>
                    <strong>{item.title}</strong>
                    <span>{item.place}</span>
                    {records[item.id] && <time>{records[item.id].date}</time>}
                  </span>
                </Open>
              </li>
            ))}
          </ul>
          <i className="podium-clouds" aria-hidden="true" />
        </motion.div>
      )}
      {others.length > 0 && (
        <ul className="feats-others">
          {others.map((item) => (
            <li key={item.id}>
              <Open item={item} onView={setViewing}>
                <Scan item={item} />
                <span>
                  <small>{item.award}</small>
                  <strong>{item.title}</strong>
                  <span>{item.place}</span>
                </span>
              </Open>
            </li>
          ))}
        </ul>
      )}
      {viewing && (
        <Modal
          variant="certificate-view"
          title={viewing.title}
          onClose={close}
          style={{ "--ratio": records[viewing.id].ratio }}
        >
          <div className="certificate-view-bar">
            <p>
              <strong>{viewing.title}</strong>
              <small>
                {viewing.award} · {viewing.place}
              </small>
            </p>
          </div>
          <img
            src={scan(viewing)}
            alt={`${viewing.title} certificate`}
            style={{ aspectRatio: records[viewing.id].ratio }}
          />
        </Modal>
      )}
    </section>
  );
}
