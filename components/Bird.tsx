import { useRouter } from "next/router";
import { useEffect, useRef } from "react";

// A small bird that lives on the page. Its home is the post title on detail
// pages (marked data-bird-home) and otherwise the "d" of the name in the header.
//
// - It flies in ENTER_MS after the page loads, and moves to the new page's home
//   when you navigate.
// - Tap it and it flies off-screen, then comes back a few seconds later.
// - Press the link it's standing on and it takes off for another perch.
// - Every couple of minutes it flies off on its own and comes back later.
// - If nobody touches the page for IDLE_MS it wanders, sparingly: a stop or two
//   (nav links, the latest post, feed titles…), then home for a long rest. On
//   detail pages the route is fixed — title → name → nav → title — so it never
//   lands in the text being read.
//
// It's a silhouette in the page's ink. Flight is drawn the way small birds fly:
// a crouch before take-off, wing-beat frames, bursts of flapping with short
// wings-tucked dips between them (bounding flight), the body pitched along the
// flight path, and a wings-up flare to brake before touching down.
//
// Positions are in document coordinates inside an absolutely positioned layer
// covering <body>, so a perched bird scrolls with the page for free (no scroll
// listeners, no iOS lag). The layer clips, so flying off-screen never widens
// the page. Colours come from CSS (styles/index.css) and follow the .dark class.

const IDLE_MS = 10_000;
/** Delay before it first flies in. */
const ENTER_MS = 4_000;
/** Stops per outing, gap between stops, and rest at home after an outing. */
const STOPS: [number, number] = [1, 2];
const STOP_GAP: [number, number] = [8_000, 14_000];
const HOME_REST: [number, number] = [30_000, 50_000];
/** Every so often it leaves on its own: how long between trips, and how long it's gone. */
const TRIP_EVERY: [number, number] = [90_000, 180_000];
const TRIP_AWAY: [number, number] = [8_000, 20_000];
/** Things the bird may land on while wandering. */
const PERCHES = "header nav a, main h1, main h2 a, main li a, [data-perch]";
/** Where it may wander on pages where home is the title. */
const DETAIL_PERCHES = "header nav a";
const ALNUM = /[A-Za-z0-9\u00C0-\u024F]/;
/** Letters whose top is a notch, a gap or a dot: standing in the middle of
 *  one looks like the bird has sunk into it. */
const NOTCHED = "vwxyuijVWXYUM";
/** A letter it can stand on. */
const perchable = (ch: string) => ALNUM.test(ch) && !NOTCHED.includes(ch);

type Pt = { x: number; y: number };
/** home: where it rests and returns to. logo: the name's "d", which it stands on by the stem. */
type Perch = { el: HTMLElement; index: number; home: boolean; logo?: boolean };

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (lo: number, v: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const easeInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

let ctx: CanvasRenderingContext2D | null | undefined;
const measureCtx = () =>
  ctx === undefined
    ? (ctx = document.createElement("canvas").getContext("2d"))
    : ctx;

/** The text node + offset holding the index-th character of el's text. */
function locate(el: HTMLElement, index: number) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let seen = 0;
  for (
    let n = walker.nextNode() as Text | null;
    n;
    n = walker.nextNode() as Text | null
  ) {
    if (index < seen + n.data.length) return { node: n, offset: index - seen };
    seen += n.data.length;
  }
  return null;
}

/** Viewport box of one character's ink: where its glyph actually starts and
 *  how high it reaches, not the line box around it. */
function glyph(el: HTMLElement, index: number) {
  const loc = locate(el, index);
  if (!loc) return null;
  const range = document.createRange();
  range.setStart(loc.node, loc.offset);
  range.setEnd(loc.node, loc.offset + 1);
  const r = range.getClientRects()[0];
  if (!r || !r.width) return null;

  const cs = getComputedStyle(loc.node.parentElement!);
  const fontSize = parseFloat(cs.fontSize);
  // Fallbacks: a typical sans glyph if canvas can't measure this font.
  let ascent = fontSize * 0.72;
  let fontAsc = 0.8;
  let fontDesc = 0.2;
  let inkLeft = 0;
  let inkRight = r.width;
  const c = measureCtx();
  if (c) {
    const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    c.font = font;
    if (c.font.includes(cs.fontSize)) {
      const m = c.measureText(loc.node.data[loc.offset]);
      ascent = m.actualBoundingBoxAscent;
      inkLeft = -m.actualBoundingBoxLeft;
      inkRight = m.actualBoundingBoxRight;
      if (m.fontBoundingBoxAscent) {
        fontAsc = m.fontBoundingBoxAscent;
        fontDesc = m.fontBoundingBoxDescent;
      }
    }
  }
  // The range box is the font's content area; split it at the baseline.
  const baseline = r.top + (r.height * fontAsc) / (fontAsc + fontDesc);
  return {
    lineTop: r.top,
    left: r.left + inkLeft,
    right: r.left + inkRight,
    top: baseline - ascent,
    fontSize,
  };
}

/** Where the bird's feet go for a perch, in document coordinates: on top of
 *  the letter's highest point. For letters whose tall part is a stem on one
 *  side (d, b, h, k) that's the stem, so it doesn't hover over the bowl. */
function perchPoint(p: Perch): Pt | null {
  if (!p.el.isConnected) return null;
  const g = glyph(p.el, p.index);
  if (!g) return null;
  const ch = p.el.textContent?.[p.index] ?? "";
  const stem = g.fontSize * 0.08; // half a bold stem
  const x =
    ch === "d"
      ? g.right - stem
      : ch && "bhk".includes(ch)
        ? g.left + stem
        : (g.left + g.right) / 2;
  return { x: x + scrollX, y: g.top + scrollY };
}

const logoPerch = (home: boolean): Perch | null => {
  const el = document.querySelector<HTMLElement>(".name-mark__link");
  const len = el?.textContent?.length ?? 0;
  return el && len ? { el, index: len - 1, home, logo: true } : null;
};

/** The title on detail pages, standing on the last solid-topped letter of its
 *  first line (the last letter of any kind if there's none); falls back to the
 *  logo everywhere else. */
const homePerch = (): Perch | null => {
  const title = document.querySelector<HTMLElement>("[data-bird-home]");
  const text = title?.textContent ?? "";
  if (title && text) {
    let firstLine: number | null = null;
    let index = -1;
    let fallback = -1;
    for (let i = 0; i < text.length; i++) {
      if (!ALNUM.test(text[i])) continue;
      const g = glyph(title, i);
      if (!g) continue;
      if (firstLine === null) firstLine = g.lineTop;
      else if (Math.abs(g.lineTop - firstLine) > 2) break;
      fallback = i;
      if (perchable(text[i])) index = i;
    }
    if (index < 0) index = fallback;
    if (index >= 0) return { el: title, index, home: true };
  }
  return logoPerch(true);
};

const Bird = () => {
  const birdRef = useRef<HTMLButtonElement>(null);
  const shooRef = useRef<() => void>(() => {});
  const router = useRouter();

  useEffect(() => {
    const bird = birdRef.current!;
    const svg = bird.firstElementChild as SVGSVGElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    let size = 24; // width; height is 3/4 of it
    let pos: Pt = { x: -100, y: -100 };
    let facing = 1;
    let perch: Perch | null = null;
    let frame = 0;
    let moving = false;
    let away = true; // until it first flies in
    let lastActivity = performance.now();
    let lastMove = performance.now();
    let nextWander = 0;
    let stops = 0;
    let stopLimit = Math.round(rand(...STOPS));
    let nextTrip = performance.now() + rand(...TRIP_EVERY);
    const timers: number[] = [];

    let pitch = 0;
    const setPose = (s: "perch" | "fly" | "land") => {
      if (bird.dataset.pose !== s) bird.dataset.pose = s;
    };
    const setWing = (w: "up" | "mid" | "down" | "tuck") => {
      if (bird.dataset.wing !== w) bird.dataset.wing = w;
    };
    const setPitch = (deg: number) => {
      pitch = deg;
      bird.style.setProperty("--pitch", `${deg.toFixed(1)}deg`);
    };
    const face = (dir: number) => {
      facing = dir;
      bird.style.setProperty("--face", String(dir));
    };
    const render = () => {
      bird.style.transform = `translate3d(${pos.x - size / 2}px, ${pos.y - size * 0.75}px, 0)`;
    };
    const resize = () => {
      // Sized off the name everywhere, so it's the same bird on every page.
      const name = logoPerch(true)?.el;
      const fs = name ? parseFloat(getComputedStyle(name).fontSize) : 24;
      size = clamp(20, fs * 0.8, 30);
      bird.style.width = `${size}px`;
      bird.style.height = `${size * 0.75}px`;
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      moving = false;
    };

    const snapTo = (p: Perch | null) => {
      const pt = p && perchPoint(p);
      if (!pt) return false;
      stop();
      perch = p;
      pos = pt;
      render();
      setPose("perch");
      bird.dataset.ready = "";
      return true;
    };

    /** Drive one movement; step(t) sets pos for t in 0..1. */
    const run = (ms: number, step: (t: number) => void, done: () => void) => {
      cancelAnimationFrame(frame);
      const t0 = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / ms);
        step(t);
        render();
        if (t < 1) frame = requestAnimationFrame(tick);
        else done();
      };
      frame = requestAnimationFrame(tick);
    };

    const FLAP = ["up", "mid", "down", "mid"] as const;
    const FLARE_MS = 240;

    const flyTo = (to: Pt, done: () => void, speed = 0.45) => {
      const from = { ...pos };
      const dx = to.x - from.x;
      const dist = Math.hypot(dx, to.y - from.y);
      if (Math.abs(dx) > 2) face(dx > 0 ? 1 : -1);
      // One arc: up out of the perch, over, and down onto the next. Short
      // trips still leave the ground properly.
      const ctrl = {
        x: from.x + dx / 2,
        y: Math.min(from.y, to.y) - Math.min(120, 22 + dist * 0.28),
      };
      const ms = clamp(500, dist / speed, 2400);
      const bounding = ms > 900;
      let prev = { ...pos };
      // Crouch, then spring.
      if (bird.dataset.pose === "perch") {
        svg.animate(
          [
            { transform: "none" },
            { transform: "scale(1.1, 0.82)" },
            { transform: "none" },
          ],
          {
            duration: 140,
            easing: "ease-in",
          },
        );
      }
      run(
        ms,
        (t) => {
          const el = t * ms;
          const e = easeInOut(t);
          const u = 1 - e;
          let dip = 0;
          if (el > ms - FLARE_MS) {
            setPose("land");
            setWing("up");
          } else {
            setPose("fly");
            const cycle = el % 640;
            if (
              bounding &&
              el > 320 &&
              el < ms - FLARE_MS - 200 &&
              cycle > 420
            ) {
              // Wings closed for a beat: the bird drops a little, then flaps on.
              setWing("tuck");
              dip = Math.sin(((cycle - 420) / 220) * Math.PI) * 3.5;
            } else setWing(FLAP[Math.floor(el / 42) % 4]);
          }
          pos = {
            x: u * u * from.x + 2 * u * e * ctrl.x + e * e * to.x,
            y: u * u * from.y + 2 * u * e * ctrl.y + e * e * to.y + dip,
          };
          // Nose follows the path (local coords, so facing doesn't matter);
          // the flare tips it back to brake.
          const vx = Math.abs(pos.x - prev.x);
          const vy = pos.y - prev.y;
          const want =
            bird.dataset.pose === "land"
              ? -22
              : clamp(-35, (Math.atan2(vy, vx + 0.01) * 180) / Math.PI, 35);
          setPitch(pitch + (want - pitch) * 0.25);
          prev = pos;
        },
        () => {
          setPitch(0);
          done();
        },
      );
    };

    // Small birds turn with a quick hop, swapping direction in the air. The
    // flip itself is instant, so the bird never shrinks to nothing mid-turn.
    const turnAround = () => {
      if (reduced) return face(-facing);
      svg.animate(
        [
          { transform: "none" },
          { transform: "translateY(-16%) scale(0.96, 1.04)", offset: 0.45 },
          { transform: "scale(1.06, 0.92)", offset: 0.85 },
          { transform: "none" },
        ],
        { duration: 220, easing: "ease-out" },
      );
      timers.push(window.setTimeout(() => face(-facing), 90));
    };

    const settle = () => {
      if (reduced) return;
      svg.animate(
        [
          { transform: "scale(1.12, 0.84)" },
          { transform: "scale(0.96, 1.05)" },
          { transform: "none" },
        ],
        { duration: 280, easing: "ease-out" },
      );
    };

    const goTo = (p: Perch | null) => {
      const pt = p && perchPoint(p);
      if (!p || !pt) return;
      moving = true;
      perch = null;
      const land = () => {
        moving = false;
        const final = perchPoint(p);
        if (!final) {
          // The perch vanished mid-flight (navigation, re-render): go home.
          if (!p.home) goTo(homePerch());
          return;
        }
        pos = final;
        render();
        perch = p;
        setPose("perch");
        settle();
        lastMove = performance.now();
      };
      if (reduced) {
        snapTo(p);
        land();
      } else flyTo(pt, land);
    };

    /** Fly in from just off the side of the visible page and land at home. */
    const enter = () => {
      window.clearTimeout(enterTimer);
      away = false;
      lastMove = performance.now();
      nextWander = rand(...STOP_GAP); // settle in before wandering off again
      const home = homePerch();
      if (!home) return;
      if (reduced) {
        snapTo(home);
        return;
      }
      const side = Math.random() < 0.5 ? -1 : 1;
      pos = {
        x: side < 0 ? scrollX - size * 2 : scrollX + innerWidth + size * 2,
        y: scrollY + rand(-size * 2, innerHeight * 0.25),
      };
      render();
      bird.dataset.ready = "";
      goTo(home);
    };

    let enterTimer = 0;
    const scheduleEnter = (ms: number) => {
      window.clearTimeout(enterTimer);
      enterTimer = window.setTimeout(enter, ms);
    };

    /** Take off and leave the frame past the nearer top corner; come back
     *  in returnMs unless something calls it back sooner. */
    const flyOut = (returnMs: number) => {
      away = true;
      perch = null;
      stops = 0;
      if (reduced) {
        stop();
        delete bird.dataset.ready;
        scheduleEnter(returnMs);
        return;
      }
      const vx = pos.x - scrollX;
      const right =
        vx > innerWidth / 2 ? Math.random() < 0.75 : Math.random() < 0.25;
      const out = {
        x: right ? scrollX + innerWidth + size * 2 : scrollX - size * 2,
        y: scrollY - size * 2 - rand(0, 60),
      };
      moving = true;
      flyTo(
        out,
        () => {
          moving = false;
          delete bird.dataset.ready;
          scheduleEnter(returnMs);
        },
        0.65,
      );
    };

    const shoo = () => {
      lastActivity = performance.now();
      if (away) return;
      flyOut(rand(3500, 7000));
    };
    shooRef.current = shoo;

    const pickPerch = (): Perch | null => {
      const options: { p: Perch; w: number }[] = [];
      const home = homePerch();
      const detail = home && !home.logo;
      // Detail pages go in order: title (home) → the name → a nav link → home.
      if (detail && !perch?.logo) {
        const logo = logoPerch(false);
        const pt = logo && perchPoint(logo);
        if (logo && pt && pt.y - scrollY > size) return logo;
      }
      document
        .querySelectorAll<HTMLElement>(detail ? DETAIL_PERCHES : PERCHES)
        .forEach((el) => {
          if (
            el.closest(".name-mark") ||
            el.closest("[data-bird-home]") ||
            el === perch?.el
          )
            return;
          const r = el.getBoundingClientRect();
          if (r.width < 16 || r.bottom > innerHeight - 8) return;
          if (r.left < 4 || r.right > innerWidth - 4) return;
          const text = el.textContent ?? "";
          const letters: number[] = [];
          for (let i = 0; i < Math.min(text.length, 30); i++)
            if (perchable(text[i])) letters.push(i);
          if (!letters.length) return;
          const p = {
            el,
            index: letters[Math.floor(Math.random() * letters.length)],
            home: false,
          };
          const pt = perchPoint(p);
          if (!pt || pt.y - scrollY < size * 1.2) return; // room to stand above it, on screen
          // Favour the nav and the headline links over the long tail of the feed.
          const w = el.closest("header") ? 3 : el.closest("li") ? 1 : 2;
          options.push({ p, w });
        });
      let roll = Math.random() * options.reduce((s, o) => s + o.w, 0);
      for (const o of options) if ((roll -= o.w) <= 0) return o.p;
      return null;
    };

    const tick = () => {
      if (document.hidden || moving || away || reduced) return;
      const now = performance.now();
      if (!perch || !perch.el.isConnected) {
        const home = homePerch();
        if (perch) goTo(home);
        else snapTo(home);
        return;
      }
      const idle = now - lastActivity;
      const sinceMove = now - lastMove;
      // Now and then it just leaves for a while, then comes back home. Only
      // once it has sat still a few seconds, so it never lands and leaves at once.
      if (now >= nextTrip && sinceMove > 5_000) {
        nextTrip = now + rand(...TRIP_EVERY);
        flyOut(rand(...TRIP_AWAY));
        return;
      }
      if (idle >= IDLE_MS && sinceMove >= nextWander) {
        const detail = !homePerch()?.logo;
        if (stops >= (detail ? 2 : stopLimit)) {
          goTo(homePerch());
          stops = 0;
          stopLimit = Math.round(rand(...STOPS));
          nextWander = rand(...HOME_REST); // a proper rest at home first
        } else {
          const p = pickPerch();
          if (p) {
            goTo(p);
            stops++;
            nextWander = rand(...STOP_GAP);
          }
        }
        return;
      }
      // Someone's back: wander home eventually rather than straight away.
      if (idle < IDLE_MS && !perch.home && sinceMove > 15_000) {
        goTo(homePerch());
        stops = 0;
        return;
      }
      if (Math.random() < 0.025) turnAround(); // look the other way now and then
    };

    // Pressing the link it's standing on startles it: it takes off for another
    // perch (or home, or off-screen if there's nowhere else to go).
    const onPress = (e: PointerEvent) => {
      if (!perch || moving || away) return;
      const target = e.target as Node;
      if (bird.contains(target)) return; // that's a tap on the bird: shoo handles it
      const under = perch.el.closest("a") ?? perch.el;
      if (!under.contains(target)) return;
      lastActivity = performance.now();
      const next = pickPerch() ?? (perch.home ? null : homePerch());
      if (next) goTo(next);
      else shoo();
    };

    const onActivity = () => {
      lastActivity = performance.now();
    };
    const reposition = () => {
      resize();
      // A reflowed title may have a different last letter on its first line.
      if (perch && !moving && !away) snapTo(perch.home ? homePerch() : perch);
    };
    // Page changes. The old page's perches are about to vanish, so the bird
    // never waits around on them: it's either on the name (the header is in
    // the same place on every page, so it stays) or it takes off right away.
    let leaving = false;
    const onRouteStart = (_url: string, opts?: { shallow?: boolean }) => {
      if (opts?.shallow || away) return;
      if (perch?.logo && !moving) return;
      leaving = true;
      flyOut(2_500); // fallback return if the navigation never completes
    };
    // Runs synchronously once the new page is committed, before it paints, so
    // a bird on the name never shows a frame hovering where the old header was
    // (the header sits lower on some pages).
    const onRouteDone = () => {
      resize();
      stops = 0;
      lastMove = performance.now();
      const home = homePerch();
      if (leaving) {
        leaving = false;
        // Still in the air: turn round and head for the new page's home.
        // Already gone: come back in shortly.
        if (moving && !reduced) {
          away = false;
          bird.dataset.ready = "";
          goTo(home);
        } else scheduleEnter(400);
        return;
      }
      if (away) return; // shooed, or not flown in yet: it'll come to the new home
      if (home?.logo && perch?.logo) snapTo(home);
      else goTo(home); // e.g. name → this post's title, straight away
    };

    const activity = [
      "pointerdown",
      "pointermove",
      "keydown",
      "scroll",
      "wheel",
      "touchstart",
    ];
    activity.forEach((e) =>
      window.addEventListener(e, onActivity, { passive: true }),
    );
    window.addEventListener("resize", reposition);
    document.addEventListener("pointerdown", onPress, true);
    const ro = new ResizeObserver(reposition);
    ro.observe(document.body);
    router.events.on("routeChangeStart", onRouteStart);
    router.events.on("routeChangeComplete", onRouteDone);
    router.events.on("routeChangeError", onRouteDone);
    const interval = window.setInterval(tick, 700);

    face(1);
    resize();
    const start = () => {
      resize();
      scheduleEnter(ENTER_MS);
    };
    document.fonts?.ready.then(start) ?? start();

    return () => {
      stop();
      activity.forEach((e) => window.removeEventListener(e, onActivity));
      window.removeEventListener("resize", reposition);
      document.removeEventListener("pointerdown", onPress, true);
      ro.disconnect();
      router.events.off("routeChangeStart", onRouteStart);
      router.events.off("routeChangeComplete", onRouteDone);
      router.events.off("routeChangeError", onRouteDone);
      window.clearInterval(interval);
      timers.forEach((t) => window.clearTimeout(t));
      window.clearTimeout(enterTimer);
    };
    // router.events is a stable emitter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="bird-layer" aria-hidden="true">
      <button
        ref={birdRef}
        type="button"
        tabIndex={-1}
        className="bird"
        data-pose="perch"
        data-wing="tuck"
        onClick={() => shooRef.current()}
      >
        <svg viewBox="0 0 40 30" className="bird__svg">
          <g className="bird__flip">
            <g className="bird__pitch">
              {/* Sitting: upright, tail hanging down behind the feet. */}
              <g className="bird__perched">
                <path d="M37.4 12.7 L32.7 11.3 C31.9 8.1 29.5 6.5 26.8 6.7 C23.7 6.9 21.9 9.3 21.5 12 C17.4 12.5 12.2 14.6 9.1 18.4 L1.3 24.6 C0.9 25.1 1.3 25.6 1.9 25.4 L11 22.5 C13.6 24.8 17.6 26 21.6 25.6 C27.6 25 31.9 20.6 32.4 15.3 L32.9 13.7 Z" />
                <path
                  className="bird__legs"
                  d="M19 25.3 V29.5 M22.4 25.1 L21.9 29.5 M17.4 29.5 H20.4 M20.6 29.5 H23.6"
                />
              </g>
              {/* Flying: stretched out level, tail straight back. */}
              <path
                className="bird__flying"
                d="M38.4 13.4 L33.8 12.3 C33 9.7 30.8 8.7 28.6 9.1 C26 9.5 24.8 11 24.2 12.6 C18.2 12.5 12.4 13.3 8.2 14.8 L1 13.8 L1.5 16.9 L7.8 18.1 C12.2 20.4 19.2 21 25.2 19.6 C29.7 18.6 32.8 16.6 33.8 14.6 Z"
              />
              <path
                className="bird__wing"
                data-frame="up"
                d="M25.6 13.6 C23.6 8.6 19.6 3.4 13.4 0.4 C14.6 5.4 17 10.4 19.4 14 Z"
              />
              <path
                className="bird__wing"
                data-frame="mid"
                d="M25.8 13.4 C20.6 10.2 13.4 9.6 5.8 11.2 C11.6 13.8 18.2 15.6 24.4 16 Z"
              />
              <path
                className="bird__wing"
                data-frame="down"
                d="M25 15.2 C22 20.4 17.6 25.2 11.4 28.6 C13.6 23.2 16.4 19 19.2 15.6 Z"
              />
            </g>
          </g>
        </svg>
      </button>
    </div>
  );
};

export default Bird;
