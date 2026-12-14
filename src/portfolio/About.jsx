import { useRef } from "react";
import { motion, useScroll } from "motion/react";
import { ArrowRight } from "lucide-react";
import { DotPortrait } from "./DotPortrait";
import { preview } from "./achievementScans";
import { leadProjects, projectCover } from "./projectCovers";
import { safeUrl } from "./content";
import "./about.css";

// Phrases in the introduction that point at the work behind them. A phrase or
// project the owner has since removed is simply left as text.
const mentions = [
  ["campus platforms", "fee-portal"],
  ["production systems", "kr-exports"],
  ["computational intelligence", "riskguard"],
];

function segments(text, projects) {
  const found = mentions
    .map(([phrase, id]) => ({
      at: text.indexOf(phrase),
      phrase,
      project: projects.find((p) => p.id === id),
    }))
    .filter(({ at, project }) => at >= 0 && project)
    .sort((a, b) => a.at - b.at);
  const parts = [];
  let from = 0;
  for (const { at, phrase, project } of found) {
    if (at < from) continue;
    parts.push({ text: text.slice(from, at) }, { text: phrase, project });
    from = at + phrase.length;
  }
  parts.push({ text: text.slice(from) });
  return parts;
}

function Introduction({ text, projects, paused }) {
  const copy = useRef(null);
  const { scrollYProgress } = useScroll({
    target: copy,
    offset: ["start 0.88", "end 0.62"],
  });
  let count = 0;
  const words = (value) =>
    value.split(/(\s+)/).map((word, i) =>
      word.trim() ? (
        <span className="ab-word" style={{ "--at": count++ }} key={i}>
          {word}
        </span>
      ) : (
        word && " "
      ),
    );
  const body = segments(text, projects).map(({ text: value, project }, i) =>
    project ? (
      <a
        key={i}
        href={"#project/" + project.id}
        className="ab-mention"
        data-peek=""
      >
        {words(value)}
      </a>
    ) : (
      words(value)
    ),
  );
  return (
    <motion.p
      className="ed-lede ab-copy"
      ref={copy}
      style={{ "--read": paused ? 1 : scrollYProgress, "--words": count }}
    >
      {body}
    </motion.p>
  );
}

function Count({ value, paused }) {
  return (
    <span aria-label={String(value)} className="ed-count">
      {String(value)
        .split("")
        .map((d, i) => (
          <span key={i} aria-hidden="true">
            <motion.i
              initial={paused ? false : { y: 0 }}
              whileInView={{ y: "-" + Number(d) * 10 + "%" }}
              viewport={{ once: true }}
              transition={{
                duration: paused ? 0 : 0.75,
                delay: paused ? 0 : i * 0.05,
              }}
            >
              {Array.from({ length: 10 }, (_, n) => (
                <b key={n}>{n}</b>
              ))}
            </motion.i>
          </span>
        ))}
    </span>
  );
}

// The fill enters and leaves by whichever edge the pointer crossed.
function edge(event) {
  const box = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty(
    "--edge",
    event.clientY < box.top + box.height / 2 ? "top" : "bottom",
  );
}

// The results whose certificates look least alike, for the stack.
const awards = ["relay", "project", "enigma", "ctf"];
const order = ({ id }) => awards.indexOf(id) + 1 || awards.length + 1;
const leadAwards = (items) =>
  [...items].sort((a, b) => order(a) - order(b)).slice(0, 4);

function Records({ projects, certificates, achievements, paused }) {
  const picture = (src) =>
    src ? <img src={src} alt="" loading="lazy" /> : null;
  const rows = [
    {
      label: "Projects",
      href: "#work",
      total: projects.length,
      cards: leadProjects(projects)
        .reverse()
        .map((p) => picture(projectCover(p).src)),
    },
    {
      label: "Certificates",
      href: "#credentials",
      total: certificates.length,
      cards: certificates
        .slice(0, 4)
        .map((c) =>
          picture(
            safeUrl(c.image, "media")?.replace(
              /^\/assets\/certificates\/([a-z0-9-]+\.webp)$/,
              "/assets/certificates/preview/$1",
            ),
          ),
        ),
    },
    {
      label: "Achievements",
      href: "#achievements",
      total: achievements.length,
      cards: leadAwards(achievements)
        .reverse()
        .map(
          (a) =>
            picture(preview(a)) || (
              <span className="ab-award" key={a.id}>
                <b>{a.award}</b>
                {a.title}
              </span>
            ),
        ),
    },
  ].filter((row) => row.total > 0);
  return (
    <div className="ab-records">
      {rows.map(({ label, href, total, cards }) => (
        <a key={label} href={href} onPointerEnter={edge} onPointerLeave={edge}>
          <Count value={total} paused={paused} />
          <strong>{label}</strong>
          <span className="ab-fan" aria-hidden="true">
            {cards.filter(Boolean).map((card, i, all) => (
              <span key={i} style={{ "--i": i - (all.length - 1) / 2 }}>
                {card}
              </span>
            ))}
          </span>
          <ArrowRight aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}

export function About({ content, paused }) {
  const { profile, projects, certificates, achievements } = content;
  return (
    <section id="profile" className="ed-profile ed-section ed-zone">
      <div className="ed-profile-intro">
        <DotPortrait
          src="/assets/dot-portrait.png"
          name={profile.name}
          paused={paused}
        />
        <Introduction
          text={profile.about}
          projects={projects}
          paused={paused}
        />
      </div>
      <Records {...{ projects, certificates, achievements, paused }} />
    </section>
  );
}
