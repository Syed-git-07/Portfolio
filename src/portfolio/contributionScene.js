const radians = Math.PI / 180;
const month = new Intl.DateTimeFormat("en", {
  month: "short",
  timeZone: "UTC",
});
const clamp = (n) => Math.max(0, Math.min(1, n));
function phase(t, start, end) {
  const u = clamp((t - start) / (end - start));
  return u * u * (3 - 2 * u);
}
function shade(hex, light) {
  const value = parseInt(hex.slice(1), 16);
  return (
    "rgb(" +
    [value >> 16, (value >> 8) & 255, value & 255]
      .map((n) => Math.round(n * light))
      .join(",") +
    ")"
  );
}
function face(points) {
  const path = new Path2D();
  path.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) path.lineTo(...points[i]);
  path.closePath();
  return path;
}

const day = 86400000;
const gap = 2;

// Orthographic projection of cuboids in week, weekday and height coordinates.
// Each series is a seven-row band; bands share one calendar and sit side by side.
export function contributionScene(canvas, series) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const first = Math.min(...series.map((days) => Date.parse(days[0].date)));
  const origin = first - new Date(first).getUTCDay() * day;
  let index = 0;
  const cells = series.flatMap((days, band) => {
    const maximum = Math.log1p(Math.max(1, ...days.map((d) => d.count)));
    return days.map((d) => {
      const at = Math.round((Date.parse(d.date) - origin) / day);
      const color = d.level === 0 ? "#d3e1ee" : d.color;
      return {
        i: index++,
        col: Math.floor(at / 7),
        row: (at % 7) + band * (7 + gap),
        band,
        date: d.date,
        color,
        front: shade(color, 0.81),
        side: shade(color, 0.62),
        peak: (7.6 * Math.log1p(d.count)) / maximum,
      };
    });
  });
  const weeks = Math.max(...cells.map((c) => c.col)) + 1;
  const rows = series.length * 7 + (series.length - 1) * gap;
  const months = cells.filter((c) => c.band === 0 && c.date.endsWith("-01"));
  // The camera orbits so that the front and left faces stay visible. This
  // order remains valid throughout, including for taller neighboring bars.
  const ordered = [...cells].sort((a, b) => a.row - a.col - (b.row - b.col));
  let width = 0,
    height = 0,
    top = 0,
    ratio = 1,
    hits = [];
  function resize(inset = 0) {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    top = inset;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  function draw(progress, selected) {
    if (!width || !height) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const portrait = width < height;
    const orbit = phase(progress, 0.08, 0.86);
    const yaw = -orbit * (portrait ? 66 : 21) * radians,
      tilt = orbit * (portrait ? 50 : 57) * radians;
    const cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      ct = Math.cos(tilt),
      st = Math.sin(tilt);
    const spanX = weeks * cy - rows * sy,
      spanY = (rows * cy - weeks * sy) * ct + 7.6 * st;
    // Rising to the right leaves the upper left free for the heading.
    const clear = top * (portrait ? 1 : 1 - 0.42 * orbit) + 26;
    const scale = Math.min(
      (width * (portrait ? 0.92 : 0.95)) / spanX,
      (height - clear - 80) / spanY,
    );
    const middle = clear + (height - clear - 70 * (1 - orbit) - 30) / 2;
    const project = (x, z, h) => [
      width / 2 + ((x - weeks / 2) * cy - (z - rows / 2) * sy) * scale,
      middle +
        ((x - weeks / 2) * sy * ct +
          (z - rows / 2) * cy * ct +
          (3.8 - h) * st) *
          scale,
    ];
    ctx.font = "12px 'Schibsted Grotesk Variable', sans-serif";
    ctx.fillStyle = "#50606f";
    ctx.globalAlpha = 1 - phase(progress, 0.1, 0.35);
    months.forEach(({ col, date }, j) => {
      if (width < 580 && j % 3 !== 0) return;
      const [x, y] = project(col, 0, 0);
      ctx.fillText(month.format(new Date(date)), x, y - 8);
    });
    ctx.globalAlpha = 1;
    hits = [];
    for (const c of ordered) {
      const l = c.col + 0.09,
        r = c.col + 0.91,
        b = c.row + 0.09,
        f = c.row + 0.91;
      const lift =
        c.peak *
        phase(
          progress,
          0.2 + (0.2 * c.col) / weeks,
          0.66 + (0.2 * c.col) / weeks,
        );
      const a = project(l, b, lift),
        e = project(r, b, lift),
        g = project(r, f, lift),
        j = project(l, f, lift);
      const silhouette = new Path2D();
      if (lift > 0.001) {
        const foot = project(l, f, 0);
        const side = face([a, j, foot, project(l, b, 0)]),
          front = face([j, g, project(r, f, 0), foot]);
        ctx.fillStyle = c.side;
        ctx.fill(side);
        ctx.fillStyle = c.front;
        ctx.fill(front);
        silhouette.addPath(side);
        silhouette.addPath(front);
      }
      const roof = face([a, e, g, j]);
      ctx.fillStyle = c.color;
      ctx.fill(roof);
      silhouette.addPath(roof);
      if (c.i === selected) {
        ctx.strokeStyle = "#080708";
        ctx.lineWidth = 2;
        ctx.stroke(roof);
      }
      hits.push({ index: c.i, path: silhouette });
    }
  }
  function hit(x, y) {
    for (let i = hits.length - 1; i >= 0; i--)
      if (ctx.isPointInPath(hits[i].path, x * ratio, y * ratio))
        return hits[i].index;
    return -1;
  }
  return { draw, resize, hit };
}
