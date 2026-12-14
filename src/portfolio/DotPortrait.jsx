import { useEffect, useRef } from "react";

// A face drawn in square dots, one per black pixel of a small bitmap. The
// pointer ploughs through them: dots are carried along its path, pile up ahead
// of it and leave a gap behind, then drift home.
const CELL = 2; // CSS px per dot at full size
const PAD = 26; // cells of room around the face for dots that are pushed out
const REACH = 24; // radius of the push, in cells
const STIFFNESS = 24;
const DAMPING = 8.5;

function dotsFrom(image) {
  const { naturalWidth: w, naturalHeight: h } = image;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, w, h);
  const home = [];
  for (let i = 0; i < w * h; i++)
    if (data[i * 4] < 128) home.push((i % w) + PAD, Math.floor(i / w) + PAD);
  return { home: Float32Array.from(home), w: w + PAD * 2, h: h + PAD * 2 };
}

export function DotPortrait({ src, name, paused }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current,
      context = canvas.getContext("2d"),
      host = canvas.parentElement,
      image = new Image();
    let field,
      offset,
      speed,
      grain,
      frame = 0,
      before = 0,
      hand = null,
      arrived = false,
      scale = 1,
      ink,
      sheet,
      pixels;

    // Writing pixels keeps ~14,000 dots at 60fps; canvas rects do not.
    const draw = () => {
      const { home } = field,
        { width, height } = canvas;
      pixels.fill(0);
      for (let i = 0; i < home.length; i += 2) {
        const x = home[i] + offset[i],
          y = home[i + 1] + offset[i + 1],
          left = Math.max(0, Math.round(x * scale)),
          right = Math.min(width, Math.round((x + 1) * scale)),
          bottom = Math.min(height, Math.round((y + 1) * scale));
        for (let row = Math.max(0, Math.round(y * scale)); row < bottom; row++)
          for (let column = left; column < right; column++)
            pixels[row * width + column] = ink;
      }
      context.putImageData(sheet, 0, 0);
    };
    const step = (now) => {
      const dt = Math.min(0.032, (now - before) / 1000);
      before = now;
      let moving = false;
      for (let i = 0; i < offset.length; i++) {
        speed[i] +=
          (-STIFFNESS * grain[i >> 1] * offset[i] - DAMPING * speed[i]) * dt;
        offset[i] += speed[i] * dt;
        if (Math.abs(offset[i]) > 0.04 || Math.abs(speed[i]) > 0.4)
          moving = true;
        else offset[i] = speed[i] = 0;
      }
      draw();
      frame = moving ? requestAnimationFrame(step) : 0;
    };
    const run = () => {
      if (frame) return;
      before = performance.now();
      frame = requestAnimationFrame(step);
    };
    // Carry every dot near the pointer's path along with it, and aside.
    const push = (x, y, dx, dy) => {
      const { home } = field,
        length = Math.hypot(dx, dy);
      for (let i = 0; i < home.length; i += 2) {
        const gx = home[i] + offset[i] - x,
          gy = home[i + 1] + offset[i + 1] - y,
          far = Math.hypot(gx, gy);
        if (far >= REACH) continue;
        const near = 1 - far / REACH,
          aside = (near * length * 0.16 * grain[i >> 1]) / (far || 1),
          along = Math.min(1, near * 1.5) * (0.6 + grain[i >> 1] * 0.36);
        offset[i] += dx * along + gx * aside;
        offset[i + 1] += dy * along + gy * aside;
        speed[i] += dx * near * 1.6;
        speed[i + 1] += dy * near * 1.6;
      }
    };
    const place = (event) => {
      const box = canvas.getBoundingClientRect();
      return [
        ((event.clientX - box.left) / box.width) * field.w,
        ((event.clientY - box.top) / box.height) * field.h,
      ];
    };
    const move = (event) => {
      const [x, y] = place(event);
      if (hand) {
        // Split long strokes so a fast flick leaves no untouched dots.
        const dx = x - hand[0],
          dy = y - hand[1],
          parts = Math.min(12, Math.ceil(Math.hypot(dx, dy) / (REACH / 3)));
        for (let k = 1; k <= parts; k++)
          push(
            hand[0] + (dx * k) / parts,
            hand[1] + (dy * k) / parts,
            dx / parts,
            dy / parts,
          );
        if (parts) run();
      }
      hand = [x, y];
    };
    const leave = () => (hand = null);
    const press = (event) => {
      const [x, y] = place(event),
        { home } = field;
      for (let i = 0; i < home.length; i += 2) {
        const gx = home[i] + offset[i] - x,
          gy = home[i + 1] + offset[i + 1] - y,
          far = Math.hypot(gx, gy) || 1,
          blast = 620 * Math.exp(-far / 26) * grain[i >> 1];
        speed[i] += (gx / far) * blast;
        speed[i + 1] += (gy / far) * blast;
      }
      run();
    };

    const fit = () => {
      if (!field) return;
      // Whole pixels per dot, so every dot is the same size.
      const wanted =
        (canvas.clientWidth * Math.min(2, devicePixelRatio || 1)) / field.w;
      scale = Math.max(1, Math.ceil(wanted - 0.05));
      canvas.width = field.w * scale;
      canvas.height = field.h * scale;
      context.fillStyle = getComputedStyle(canvas).color;
      context.fillRect(0, 0, 1, 1);
      ink = new Uint32Array(context.getImageData(0, 0, 1, 1).data.buffer)[0];
      sheet = context.createImageData(canvas.width, canvas.height);
      pixels = new Uint32Array(sheet.data.buffer);
      draw();
    };
    const resize = new ResizeObserver(fit);
    const entrance = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || arrived) return;
        arrived = true;
        entrance.disconnect();
        run();
      },
      { threshold: 0.35 },
    );
    image.onload = () => {
      field = dotsFrom(image);
      const count = field.home.length;
      offset = new Float32Array(count);
      speed = new Float32Array(count);
      grain = Float32Array.from(
        { length: count / 2 },
        () => 0.65 + Math.random() * 0.7,
      );
      canvas.style.aspectRatio = `${field.w} / ${field.h}`;
      host.style.maxWidth = field.w * CELL + "px";
      if (!paused) {
        // The face gathers from loose dots the first time it is seen.
        for (let i = 0; i < count; i += 2) {
          const turn = Math.random() * Math.PI * 2,
            reach = Math.random() * 24;
          offset[i] = Math.cos(turn) * reach;
          offset[i + 1] = Math.sin(turn) * reach;
        }
        entrance.observe(canvas);
        host.addEventListener("pointermove", move);
        host.addEventListener("pointerleave", leave);
        host.addEventListener("pointercancel", leave);
        host.addEventListener("pointerdown", press);
      }
      resize.observe(canvas);
      fit();
    };
    image.src = src;
    return () => {
      image.onload = null;
      cancelAnimationFrame(frame);
      resize.disconnect();
      entrance.disconnect();
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("pointercancel", leave);
      host.removeEventListener("pointerdown", press);
    };
  }, [src, paused]);
  return (
    <div
      className="dot-portrait"
      role="img"
      aria-label={"Portrait of " + name + " drawn in dots"}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  );
}
