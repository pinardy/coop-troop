import type { ReactNode } from "react";
import { BARN_DEEP, CREAM, INK, LEAF } from "../../palette";
import "../../styles/icons.css";

// The small pictures beside the words on the buttons. One set, on a square of 24: flat shapes and a few colours.
// Most of the colours are named by what they are for, because a button may be dark, straw or pale. icons.css says
// what each one is where.

/** The picture itself: cream on dark, ink on straw, the same as the words. */
const BODY = "var(--i-body)";
/** The darker side of it. */
const SHADE = "var(--i-shade)";
/** A line or a dot drawn over the body. */
const CUT = "var(--i-cut)";
/** Suns, moons and rosettes. */
const GOLD = "var(--i-gold)";
/** Combs and ribbons. */
const RED = "var(--i-red)";
/** Foxes and beaks. */
const FOX = "var(--i-fox)";

const line = (stroke: string, strokeWidth: number) => ({ stroke, strokeWidth, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" }) as const;

/** One of the two chicks, looking at the other. */
const chick = (colour: string) => (
  <>
    <path d="M4.2 21.5v-2M8 21.5v-2" {...line(FOX, 1.6)} />
    <path d="M10.4 7.1l2.2 1.8-2.2 1.5z" fill={FOX} />
    <path d="M1 10.4c.9 1 1.7 1.2 2.4.6C2.6 7.4 4.4 4.4 7.3 4.4c2.4 0 4 1.8 4 4.2 0 1.2-.3 1.9-.3 3 0 .8.4 1.6.4 3 0 3.4-2.2 5.7-5.4 5.7-3.6 0-5.4-3.4-5-9.9z" fill={colour} />
    <circle cx="8.2" cy="8" r="1.1" fill={INK} />
  </>
);

const PICTURES = {
  play: <path d="M6 4.7c0-1.7 1.8-2.7 3.2-1.8l11.3 7.3c1.3.9 1.3 2.7 0 3.6L9.2 21.1C7.8 22 6 21 6 19.3z" fill={BODY} />,
  next: (
    <>
      <path d="M3 5.2c0-1.5 1.7-2.4 2.9-1.5l9.2 6.7c1 .8 1 2.4 0 3.2l-9.2 6.7C4.7 21.2 3 20.3 3 18.8z" fill={BODY} />
      <rect x="17.4" y="3.6" width="3.8" height="16.8" rx="1.9" fill={BODY} />
    </>
  ),
  back: <path d="M20.5 12H4.5M11 5l-7 7 7 7" {...line(BODY, 3.4)} />,
  on: <path d="M3.5 12h16M13 5l7 7-7 7" {...line(BODY, 3.4)} />,
  again: (
    <>
      <path d="M19.6 13.2a7.8 7.8 0 1 1-2.5-6.5" {...line(BODY, 3.2)} />
      <path d="M21.3 1.8v8.3h-8.3z" fill={BODY} />
    </>
  ),
  done: <path d="M4 12.8l5.4 5.4L20 6.5" {...line(BODY, 3.8)} />,

  // Places to go.
  nights: (
    <>
      <path d="M8.7 4.1A9 9 0 1 0 18.7 16A7.4 7.4 0 0 1 8.7 4.1z" fill={GOLD} />
      <path d="M17.2 1.8l1.2 3.4 3.4 1.2-3.4 1.2-1.2 3.4-1.2-3.4-3.4-1.2 3.4-1.2z" fill={BODY} />
      <circle cx="20.8" cy="12.6" r="1.3" fill={BODY} />
    </>
  ),
  daily: (
    <>
      <path d="M12 1.8v2.4M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4M4.8 4.8l1.7 1.7M17.5 17.5l1.7 1.7M4.8 19.2l1.7-1.7M17.5 6.5l1.7-1.7" {...line(GOLD, 2.6)} />
      <circle cx="12" cy="12" r="5.6" fill={GOLD} />
    </>
  ),
  puzzles: (
    <>
      <path d="M12 1.5c4.7 0 8.7 6.7 8.7 12.2a8.7 8.7 0 0 1-17.4 0C3.3 8.2 7.3 1.5 12 1.5z" fill={BODY} />
      <path d="M9 10.2c0-1.9 1.3-3 3-3s3 1.1 3 2.8c0 2.2-3 2.3-3 4.5" {...line(CUT, 2.2)} />
      <circle cx="12" cy="18.2" r="1.4" fill={CUT} />
    </>
  ),
  pair: (
    <>
      <g transform="translate(-1.2 0)">{chick(GOLD)}</g>
      <g transform="matrix(-1 0 0 1 25.2 0)">{chick(BODY)}</g>
    </>
  ),
  flock: (
    <>
      <path d="M9.5 22v-3M14 22v-3" {...line(FOX, 1.8)} />
      <g fill={RED}>
        <circle cx="13.8" cy="3.9" r="1.7" />
        <circle cx="16.3" cy="2.6" r="1.8" />
        <circle cx="18.7" cy="3.9" r="1.6" />
        <circle cx="20" cy="11.4" r="1.5" />
      </g>
      <path d="M19.6 6.4L23.6 8.3l-4 1.7z" fill={FOX} />
      <path d="M1.5 7.2c2.3 2.7 5 3.3 7.6 2.7 2-.5 2.5-1.7 2.8-3C12.4 4.7 14 3.4 16.2 3.4c2.5 0 4.2 1.8 4.2 4.3v4.6c0 4.6-3.4 7.7-8.3 7.7C5.8 20 1.2 15 1.5 7.2z" fill={BODY} />
      <path d="M6.5 11.9h7.3c.1 2.9-1.5 4.7-3.6 4.7s-3.7-1.8-3.7-4.7z" fill={SHADE} />
      <circle cx="17.2" cy="7.5" r="1.2" fill={CUT} />
    </>
  ),
  hat: (
    <>
      <path d="M6 16.5c0-6 1-11 6-11s6 5 6 11z" fill={GOLD} />
      <path d="M6 16.8c.1-1.6.2-3 .4-4.3h11.2c.2 1.3.3 2.7.4 4.3z" fill={RED} />
      <ellipse cx="12" cy="17.3" rx="11" ry="3" fill={GOLD} />
    </>
  ),
  raiders: (
    <>
      <path d="M2.3 2.5c-.3 0-.6.3-.6.7v8.3c0 4.7 6.5 10.5 10.3 10.5s10.3-5.8 10.3-10.5V3.2c0-.5-.5-.8-.9-.6L15.5 6h-7L2.7 2.6z" fill={FOX} />
      <path d="M1.8 12.3c4 .2 7.5 2.2 10.2 8 2.7-5.8 6.2-7.8 10.2-8-.7 4.5-6.6 9.7-10.2 9.7S2.5 16.8 1.8 12.3z" fill={CREAM} />
      <circle cx="8" cy="11.6" r="1.4" fill={INK} />
      <circle cx="16" cy="11.6" r="1.4" fill={INK} />
      <circle cx="12" cy="20.2" r="2" fill={INK} />
    </>
  ),
  yards: (
    <>
      <path d="M1 13.5L12 8l11 5.5L12 19z" fill="#7cc46c" />
      <path d="M1 13.5L12 19v4L1 17.5z" fill="#80593a" />
      <path d="M23 13.5L12 19v4l11-5.5z" fill="#5f4228" />
      <path d="M8.8 14.6l.9-4L17.6 1.5l3.6 3.1-7.9 9z" fill={BODY} />
      <path d="M8.8 14.6l.9-4 3.6 3z" fill={FOX} />
    </>
  ),
  sand: (
    <>
      <path d="M1 21.5c1.6-5.6 5-9 8.6-9 2.6 0 3.6 1.8 5.6 1.8 3.4 0 6.2 2.6 7.8 7.2z" fill={GOLD} />
      <path d="M14.6 13.2L19.3 3.6" {...line(BODY, 2.4)} />
      <path d="M16.8 2.3l5 2.4" {...line(BODY, 2.6)} />
      <path d="M11.8 11.6l5 2.5-1 3.1c-.7 1.9-2.6 3-4.3 2.9-.9-1.7-1.2-3.6-.4-5.3z" fill={RED} />
    </>
  ),
  edit: (
    <>
      <path d="M2 22l1.6-6.6L15.7 3.2l5.1 5.1L8.6 20.4z" fill={BODY} />
      <path d="M2 22l1.6-6.6 5 5z" fill={FOX} />
      <path d="M15.7 3.2l1.6-1.5c.8-.8 2-.8 2.8 0l2.2 2.2c.8.8.8 2 0 2.8l-1.5 1.6z" fill={RED} />
    </>
  ),
  bin: (
    <>
      <path d="M4.5 8h15l-1.3 13.2c-.1.8-.7 1.3-1.5 1.3H7.3c-.8 0-1.4-.5-1.5-1.3z" fill={BODY} />
      <path d="M9.2 11.5l.5 7.5M14.8 11.5l-.5 7.5" {...line(CUT, 1.8)} />
      <path d="M3 6h18M9.5 3h5" {...line(BODY, 3)} />
    </>
  ),
  mud: (
    <>
      <ellipse cx="12" cy="14.5" rx="11" ry="7" fill="#5f4228" />
      <ellipse cx="11" cy="12.5" rx="9.5" ry="5.8" fill="#946c47" />
      <ellipse cx="8" cy="10.8" rx="3.2" ry="1.2" fill={CREAM} opacity=".5" />
    </>
  ),
  pond: (
    <>
      <rect x="1" y="4" width="22" height="16" rx="3" fill="#4f9cbd" />
      <path d="M4 9.5c2-1.8 3.5-1.8 5.3 0s3.4 1.8 5.3 0 3.4-1.8 5.4 0M4 15c2-1.8 3.5-1.8 5.3 0s3.4 1.8 5.3 0 3.4-1.8 5.4 0" {...line("#e6f5fb", 1.8)} />
    </>
  ),
  fog: <path d="M6 6.5h13M2.5 11h15M7 15.5h14.5M4 20h11" {...line("#c3cde6", 3)} />,
  rail: (
    <>
      <path d="M4 5.5h16M4 12h16M4 18.5h16" {...line("#946c47", 2.8)} />
      <path d="M8 1.5v21M16 1.5v21" {...line("#c3cde6", 2.2)} />
    </>
  ),
  goals: (
    <>
      <path d="M7 13L4.3 22l4-1.2L11 23.5l2-9zM17 13l2.7 9-4-1.2L13 23.5l-2-9z" fill={RED} />
      <g fill={GOLD}>
        <circle cx="12" cy="9" r="6.5" />
        {[[12, 3], [15.9, 4.4], [17.9, 8], [17.2, 12], [14.1, 14.6], [9.9, 14.6], [6.8, 12], [6.1, 8], [8.1, 4.4]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.3" />)}
      </g>
      <circle cx="12" cy="9" r="4.2" fill={CREAM} />
      <circle cx="12" cy="9" r="2" fill={RED} />
    </>
  ),
  how: (
    <>
      <path d="M12 7.5c-3-2-6.5-2.5-11-1.9v14.6c4.5-.6 8 .1 11 2.1 3-2 6.5-2.7 11-2.1V5.6c-4.5-.6-8-.1-11 1.9z" fill={RED} />
      <path d="M12 5.5C9.5 3.3 6.5 2.6 2.6 2.9v14.3c3.9-.3 6.9.5 9.4 2.5 2.5-2 5.5-2.8 9.4-2.5V2.9c-3.9-.3-6.9.4-9.4 2.6z" fill={BODY} />
      <path d="M12 6v12.5M5.5 7.3c1.2 0 2.2.2 3.2.6M5.5 11.5c1.2 0 2.2.2 3.2.6M18.5 7.3c-1.2 0-2.2.2-3.2.6M18.5 11.5c-1.2 0-2.2.2-3.2.6" {...line(CUT, 1.7)} />
    </>
  ),
  tutorial: (
    <>
      <path d="M5.5 11v5.8c0 1.9 3.2 3.3 6.5 3.3s6.5-1.4 6.5-3.3V11z" fill={SHADE} />
      <path d="M11.2 3.3L1.3 7.9c-.8.4-.8 1.5 0 1.9l9.9 4.6c.5.2 1.1.2 1.6 0l9.9-4.6c.8-.4.8-1.5 0-1.9l-9.9-4.6c-.5-.2-1.1-.2-1.6 0z" fill={BODY} />
      <path d="M12 8.9l9 2.3v5" {...line(GOLD, 1.8)} />
      <path d="M21 14.8l2 5.4h-4z" fill={GOLD} />
    </>
  ),
  settings: (
    <>
      <path d="M12 1.5v21M1.5 12h21M4.6 4.6l14.8 14.8M4.6 19.4L19.4 4.6" stroke={BODY} strokeWidth="4" />
      <circle cx="12" cy="12" r="7.6" fill={BODY} />
      <circle cx="12" cy="12" r="3.3" fill={CUT} />
    </>
  ),

  // Coming and going.
  leave: (
    <>
      <path d="M3.5 2h9.5c.8 0 1.5.7 1.5 1.5v17c0 .8-.7 1.5-1.5 1.5H3.5C2.7 22 2 21.3 2 20.5v-17C2 2.7 2.7 2 3.5 2z" fill={RED} />
      <path d="M8.5 12h12M16.5 7.2l4.8 4.8-4.8 4.8" {...line(CUT, 6)} />
      <path d="M8.5 12h12M16.5 7.2l4.8 4.8-4.8 4.8" {...line(BODY, 3)} />
    </>
  ),
  join: (
    <>
      <path d="M11 2h9.5c.8 0 1.5.7 1.5 1.5v17c0 .8-.7 1.5-1.5 1.5H11c-.8 0-1.5-.7-1.5-1.5v-17C9.5 2.7 10.2 2 11 2z" fill={RED} />
      <path d="M2.5 12h12M10.5 7.2l4.8 4.8-4.8 4.8" {...line(CUT, 6)} />
      <path d="M2.5 12h12M10.5 7.2l4.8 4.8-4.8 4.8" {...line(BODY, 3)} />
    </>
  ),
  giveUp: (
    <>
      <path d="M4.5 3v18.5" {...line(SHADE, 2.6)} />
      <path d="M5.8 3.2c3-1.6 5.7-.9 8 .2 2.5 1.2 4.7 1.3 7.7.1v10.3c-3 1.2-5.2 1.1-7.7-.1-2.3-1.1-5-1.8-8-.2z" fill={BODY} />
    </>
  ),

  // What a night can be.
  star: <path d="M12 1.8l3.2 6.6 7.2 1-5.2 5.1 1.2 7.2-6.4-3.4-6.4 3.4 1.2-7.2L1.6 9.4l7.2-1z" fill={GOLD} stroke={GOLD} strokeWidth="1.2" strokeLinejoin="round" />,
  feat: <path d="M12 .8c1.2 6.8 4.4 10 11.2 11.2-6.8 1.2-10 4.4-11.2 11.2C10.8 16.4 7.6 13.2.8 12 7.6 10.8 10.8 7.6 12 .8z" fill={GOLD} />,
  hard: (
    <>
      <path d="M5.5 1h5l3 8.5-5 2zM18.5 1h-5l-3 8.5 5 2z" fill={RED} />
      <circle cx="12" cy="15.8" r="7.2" fill={GOLD} />
      <circle cx="12" cy="15.8" r="4.4" {...line(CUT, 1.4)} />
    </>
  ),
  handicap: <path d="M8.6 2.4h6.8v6.2h6.2v6.8h-6.2v6.2H8.6v-6.2H2.4V8.6h6.2z" fill={GOLD} stroke={GOLD} strokeWidth="1.2" strokeLinejoin="round" />,
  market: (
    <>
      <path d="M3.5 10h17v11.5h-17z" fill={SHADE} />
      <path d="M6 14.5h6v7H6z" fill={BARN_DEEP} />
      <path d="M14.5 13.8h4v3.7h-4z" fill={BARN_DEEP} />
      <path d="M4 2.5h16l2.8 7.3a2.7 2.7 0 0 1-5.4.4 2.7 2.7 0 0 1-5.4 0 2.7 2.7 0 0 1-5.4 0 2.7 2.7 0 0 1-5.4-.4z" fill={CREAM} />
      <path d="M4 2.5h4l-1.4 7.7a2.7 2.7 0 0 1-5.4-.4zM12 2.5h4l1.4 7.7a2.7 2.7 0 0 1-5.4 0z" fill={RED} />
    </>
  ),
  storm: (
    <>
      <path d="M7 16.5l-1.5 4.2M12.5 16.5L11 20.7M18 16.5l-1.5 4.2" {...line("#7cc4e6", 2.4)} />
      <path d="M6.3 15a4.8 4.8 0 0 1-.6-9.5A6.5 6.5 0 0 1 18 6.2a4.5 4.5 0 0 1-.3 8.8z" fill={BODY} />
    </>
  ),
  barrow: (
    <>
      <path d="M1.2 6.2h3.4l3 9.3M6.8 14.8v5.4" {...line(SHADE, 2.4)} />
      <path d="M4.8 6.5h18c.6 0 .9.6.6 1.1l-4.6 8c-.3.5-.8.8-1.3.8H9.2c-.7 0-1.2-.4-1.5-1z" fill={RED} />
      <path d="M5 5.4h17.8c.6 0 1 .4 1 1s-.4 1-1 1H5c-.6 0-1-.4-1-1s.4-1 1-1z" fill={BODY} />
      <circle cx="17.3" cy="18" r="4.4" fill={BODY} />
      <circle cx="17.3" cy="18" r="1.7" fill={CUT} />
    </>
  ),
  /** A snowflake. */
  winter: (
    <g {...line(BODY, 2.3)}>
      {[0, 60, 120].map((a) => <path key={a} transform={`rotate(${a} 12 12)`} d="M12 1.6v20.8M8.8 3.2L12 6.4l3.2-3.2M8.8 20.8l3.2-3.2 3.2 3.2" />)}
    </g>
  ),
  /** A sheaf, tied round the middle. */
  harvest: (
    <>
      <path d="M6.4 22.6c3-4.8 3.2-7.6.8-12L2.8 3.6l5.4 2.6L8.8 1 12 5.2 15.2 1l.6 5.2 5.4-2.6-4.4 7c-2.4 4.4-2.2 7.2.8 12z" fill={GOLD} />
      <path d="M8 14.4h8M12 18.4v3.4" {...line(CUT, 2)} />
    </>
  ),
  /** A hole in a bank, with a board over it. */
  den: (
    <>
      <path d="M14.6 7.4V2.2h3.6v6.4z" fill={BODY} />
      <path d="M1.2 21.6C1.2 11.6 5.6 5.8 12 5.8s10.8 5.8 10.8 15.8z" fill={SHADE} />
      <path d="M6 21.6v-4.4a5 5 0 0 1 10 0v4.4z" fill={INK} />
      <path d="M4.6 11.4l12.8-1" {...line(BODY, 2.8)} />
      <circle cx="9.3" cy="17.4" r="1.2" fill={GOLD} />
      <circle cx="12.9" cy="17.4" r="1.2" fill={GOLD} />
    </>
  ),
  /** A henhouse with an arrow at it from either side. */
  ends: (
    <>
      <path d="M8 21.6V11h8v10.6z" fill={RED} />
      <path d="M6 11.8l6-6.2 6 6.2" {...line(BODY, 2.6)} />
      <path d="M10.2 21.6v-4a1.8 1.8 0 0 1 3.6 0v4z" fill={INK} />
      <path d="M.6 14.4h2.6v-2.6l4 4.2-4 4.2v-2.6H.6zM23.4 14.4h-2.6v-2.6l-4 4.2 4 4.2v-2.6h2.6z" fill={GOLD} />
    </>
  ),
  /** Five bars and a brace, between two posts. */
  gate: (
    <>
      <path d="M4 8h16M4 12.6h16M4 17.2h16M5 17.2L19 8" {...line(GOLD, 2.2)} />
      <path d="M3.4 3.4v18.2M20.6 3.4v18.2" {...line(BODY, 3.4)} />
    </>
  ),
  /** A daffodil, with a leaf to each side. */
  spring: (
    <>
      <path d="M12 12v10.6M12 22.4c-.6-4.2-2.6-6.4-6.4-7M12 22.4c.6-4.2 2.6-6.4 6.4-7" {...line(BODY, 2.3)} />
      {[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`rotate(${a} 12 8.4)`} d="M12 8.4C9.4 6 9.8 3 12 .8c2.2 2.2 2.6 5.2 0 7.6z" fill={GOLD} />)}
      <circle cx="12" cy="8.4" r="2.9" fill={RED} />
    </>
  ),
  /** The sun, with a slice of lemon in the middle of it. */
  summer: (
    <>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} transform={`rotate(${a} 12 12)`} d="M12 .6l2.4 4.6H9.6z" fill={GOLD} />)}
      <circle cx="12" cy="12" r="6.2" fill={GOLD} />
      <path d="M12 7.6v8.8M8.2 9.8l7.6 4.4M15.8 9.8l-7.6 4.4" {...line(RED, 1.6)} />
    </>
  ),
  /** Two paths that cross, one over the other. */
  signpost: (
    <>
      <path d="M12.4 2.2v19.6" {...line(SHADE, 3)} />
      <path d="M1.2 8.6l4-4.6h15.4c.8 0 1.4.6 1.4 1.4v6.4c0 .8-.6 1.4-1.4 1.4H5.2z" fill={GOLD} />
      <path d="M8.6 8.6L13 5.4l4.4 3.2h-1.2V11.8H9.8V8.6z" fill={RED} />
    </>
  ),
  lantern: (
    <>
      <path d="M8 6.2a4 4 0 0 1 8 0" {...line(SHADE, 2)} />
      <path d="M7 7.5h10l1.2 11H5.8z" fill={BODY} />
      <path d="M12 9.2c2 2.2 3 3.5 3 5a3 3 0 0 1-6 0c0-1.5 1-2.8 3-5z" fill={FOX} />
      <path d="M12 12.5c.9 1 1.3 1.6 1.3 2.3a1.3 1.3 0 0 1-2.6 0c0-.7.4-1.3 1.3-2.3z" fill={GOLD} />
      <rect x="6" y="5.6" width="12" height="2.8" rx="1.3" fill={SHADE} />
      <rect x="4.8" y="17.7" width="14.4" height="3.8" rx="1.6" fill={SHADE} />
    </>
  ),
  eggbasket: (
    <>
      <path d="M4.5 11.5a7.5 7.5 0 0 1 15 0" {...line(SHADE, 2.2)} />
      <ellipse cx="8.2" cy="10.2" rx="2.7" ry="3.4" fill={BODY} />
      <ellipse cx="15.8" cy="10.2" rx="2.7" ry="3.4" fill={BODY} />
      <ellipse cx="12" cy="9" rx="2.9" ry="3.7" fill={BODY} />
      <path d="M2.2 11.8h19.6l-2.6 8.5c-.2.7-.8 1.2-1.5 1.2H6.3c-.7 0-1.3-.5-1.5-1.2z" fill={GOLD} />
      <path d="M4 15.8h16M9 12.5l.8 8.5M15 12.5l-.8 8.5" {...line(CUT, 1.3)} />
    </>
  ),
  cross: (
    <>
      <path d="M1.5 17.5h4c5 0 8-11 13-11h4" {...line(SHADE, 4.6)} />
      <path d="M1.5 6.5h4c5 0 8 11 13 11h4" {...line(CUT, 7)} />
      <path d="M1.5 6.5h4c5 0 8 11 13 11h4" {...line(GOLD, 4.6)} />
    </>
  ),
  endless: <path d="M12 12C9.8 8.7 8.3 7.2 6.2 7.2a4.8 4.8 0 0 0 0 9.6c2.1 0 3.6-1.5 5.8-4.8s3.7-4.8 5.8-4.8a4.8 4.8 0 0 1 0 9.6c-2.1 0-3.6-1.5-5.8-4.8z" {...line(BODY, 3.2)} />,

  /** Three moons, one after another. */
  long: (
    <>
      <path d="M4.4 1.6a4.6 4.6 0 1 0 5.2 6.2A4 4 0 0 1 4.4 1.6z" fill={SHADE} />
      <path d="M17.6 2.6a5 5 0 1 0 5.4 7A4.4 4.4 0 0 1 17.6 2.6z" fill={BODY} />
      <path d="M10.4 9.6a7 7 0 1 0 8.2 9.4A6.1 6.1 0 0 1 10.4 9.6z" fill={GOLD} />
    </>
  ),

  // Settings.
  rush: (
    <>
      <path d="M9.6 2.2h4.8M12 2.4v3.4M18.4 5.4l1.8 1.8" {...line(SHADE, 2.6)} />
      <circle cx="12" cy="13.6" r="8.6" fill={BODY} />
      <path d="M12 9v4.8l3.4 2.2" {...line(CUT, 2.3)} />
    </>
  ),
  /** A road that winds off over a hill. */
  week: (
    <>
      <path d="M10.5 2.6h9l-8.6 9.6h9.4" {...line(GOLD, 3)} />
      <path d="M3.4 8.4h4.4l-4.2 5h4.6" {...line(BODY, 2.2)} />
      <path d="M2.6 17.6v4.2M5.7 17.6v4.2M8.9 17.6v4.2" {...line(RED, 2.2)} />
      <path d="M12 17.6v4.2M15.2 17.6v4.2M18.3 17.6v4.2M21.4 17.6v4.2" {...line(SHADE, 2.2)} />
    </>
  ),
  way: (
    <>
      <path d="M1 22c2-7.5 6.5-11.5 11-11.5S21 14.5 23 22z" fill="#7cc46c" />
      <path d="M7 22c.4-4.4 8.4-3.6 7.8-6.6-.5-2.4-6.6-1.6-6-4.4.5-2.3 5.4-1.8 6.6-4" {...line(GOLD, 3)} />
      <path d="M17 1.5v8" {...line(BODY, 1.8)} />
      <path d="M17 1.8l5 2.1-5 2.1z" fill={RED} />
    </>
  ),
  sound: (
    <>
      <path d="M2.5 8.5h4L12 3.7c.7-.6 1.7-.1 1.7.8v15c0 .9-1 1.4-1.7.8l-5.5-4.8h-4c-.8 0-1.3-.6-1.3-1.3V9.8c0-.7.5-1.3 1.3-1.3z" fill={BODY} />
      <path d="M17 8.8a4.6 4.6 0 0 1 0 6.4M20 5.5a9.2 9.2 0 0 1 0 13" {...line(GOLD, 2.3)} />
    </>
  ),
  music: (
    <>
      <path d="M9 17.5V5.2l11-2.4v12.2" {...line(GOLD, 2.6)} />
      <path d="M9 4.5l11-2.4v4.8L9 9.3z" fill={GOLD} />
      <ellipse cx="6" cy="18" rx="4.2" ry="3.5" fill={BODY} />
      <ellipse cx="17" cy="15.6" rx="4.2" ry="3.5" fill={BODY} />
    </>
  ),
  corn: (
    <g transform="rotate(28 12 12)">
      <path d="M12 .8c3 0 4.8 4.2 4.8 9s-1.8 9.7-4.8 9.7-4.8-4.9-4.8-9.7S9 .8 12 .8z" fill={GOLD} />
      <path d="M8 6.5h8M7.3 10.5h9.4M12 2v16" {...line(CUT, 1)} />
      <path d="M12 23.5c-5 0-8.5-5-7.5-13.5 3.5 1.5 6.5 5 7.5 9 1-4 4-7.5 7.5-9 1 8.5-2.5 13.5-7.5 13.5z" fill="#5fb98f" />
      <path d="M12 23.5c-1.5-1-1.5-3 0-4.5 1.5 1.5 1.5 3.5 0 4.5z" fill={LEAF} />
    </g>
  ),
  slow: (
    <>
      <path d="M18.5 9V4.5M21.5 9.5l1-4.5" {...line(BODY, 1.7)} />
      <path d="M1 21.3c0-1.8 1.5-2.6 3.5-2.6H14c1.7 0 2.5-1 2.5-2.7v-4.3c0-2 1.4-3.4 3.3-3.4s3.2 1.4 3.2 3.4c0 6-2.5 9.6-7.5 9.6z" fill={BODY} />
      <circle cx="9" cy="12" r="7.3" fill={FOX} />
      <path d="M9.2 12.2c-1.2.4-1.8-1.6.2-2 2.6-.4 3.8 2.5 2.3 4.3-2 2.3-6.2 1-6.2-2.6" {...line(CREAM, 1.9)} />
    </>
  ),
  shake: (
    <>
      <path d="M3.2 7.5L1.5 12l1.7 4.5M20.8 7.5l1.7 4.5-1.7 4.5" {...line(GOLD, 2.2)} />
      <g transform="rotate(12 12 12)">
        <rect x="6" y="2" width="12" height="20" rx="2.6" fill={BODY} />
        <rect x="8.3" y="4.8" width="7.4" height="12.4" rx=".8" fill={CUT} />
      </g>
    </>
  ),
  buzz: (
    <>
      <path d="M3.6 7.5L1.3 9.8l2.3 2.2-2.3 2.2 2.3 2.3M20.4 7.5l2.3 2.3-2.3 2.2 2.3 2.2-2.3 2.3" {...line(BODY, 1.9)} />
      <circle cx="12" cy="12" r="6.6" fill={GOLD} />
      <path d="M12.2 12.2c-1 .4-1.6-1.3.1-1.7 2.2-.3 3.2 2.1 2 3.6-1.8 1.9-5.3.8-5.3-2.2 0-2.2 1.7-3.6 3.7-3.6" {...line(CUT, 1.4)} />
    </>
  ),
  letters: (
    <>
      <path d="M1.8 20.5L8.3 3.5l6.5 17M4 14.8h8.6" {...line(BODY, 2.8)} />
      <path d="M15.8 20.5l3.2-8.5 3.2 8.5M16.9 17.7h4.2" {...line(GOLD, 2.1)} />
    </>
  ),
  full: (
    <>
      <path d="M3 9V4.5C3 3.7 3.7 3 4.5 3H9M15 21h4.5c.8 0 1.5-.7 1.5-1.5V15" {...line(BODY, 2.9)} />
      <path d="M15 3h4.5c.8 0 1.5.7 1.5 1.5V9M9 21H4.5c-.8 0-1.5-.7-1.5-1.5V15" {...line(GOLD, 2.9)} />
    </>
  ),
  unfull: (
    <>
      <path d="M9 3v4.5C9 8.3 8.3 9 7.5 9H3M21 15h-4.5c-.8 0-1.5.7-1.5 1.5V21" {...line(BODY, 2.9)} />
      <path d="M15 3v4.5c0 .8.7 1.5 1.5 1.5H21M3 15h4.5c.8 0 1.5.7 1.5 1.5V21" {...line(GOLD, 2.9)} />
    </>
  ),
  install: (
    <>
      <path d="M12 2.5v11M6.8 9l5.2 5.2L17.2 9" {...line(BODY, 3.2)} />
      <path d="M3 16v3.5c0 .8.7 1.5 1.5 1.5h15c.8 0 1.5-.7 1.5-1.5V16" {...line(GOLD, 2.8)} />
    </>
  ),

  // Codes to pass from one device to another.
  invite: (
    <>
      <rect x="1.2" y="4" width="21.6" height="16" rx="2.4" fill={BODY} />
      <path d="M2.8 6l9.2 7.5L21.2 6" {...line(CUT, 2)} />
      <circle cx="12" cy="13.5" r="3.2" fill={RED} />
    </>
  ),
  send: (
    <>
      <path d="M22.5 1.5L1.5 9.5l6.5 3.5z" fill={BODY} />
      <path d="M22.5 1.5L8 13v8l4-5.2z" fill={SHADE} />
      <path d="M22.5 1.5L10.5 14.7l7 4.3z" fill={BODY} />
    </>
  ),
  copy: (
    <>
      <rect x="2" y="1.5" width="13" height="16" rx="2.2" fill={SHADE} />
      <rect x="7" y="5" width="15" height="18" rx="2.8" fill={CUT} />
      <rect x="8.5" y="6.5" width="13" height="16" rx="2.2" fill={BODY} />
    </>
  ),
  paste: (
    <>
      <rect x="3" y="3" width="18" height="20" rx="2.6" fill={FOX} />
      <rect x="5.8" y="7" width="12.4" height="13.2" rx="1" fill={CREAM} />
      <path d="M8.6 11.2h6.8M8.6 15.6h4.4" {...line(INK, 1.8)} />
      <rect x="7.5" y="1" width="9" height="5" rx="1.6" fill={BODY} />
    </>
  ),
  look: (
    <>
      <path d="M12 4.5c5 0 8.7 3.2 11 7.5-2.3 4.3-6 7.5-11 7.5S3.3 16.3 1 12c2.3-4.3 6-7.5 11-7.5z" fill={BODY} />
      <circle cx="12" cy="12" r="4.6" fill={CUT} />
      <circle cx="13.6" cy="10.4" r="1.4" fill={BODY} />
    </>
  ),
  tally: (
    <>
      <path d="M2.5 21.5h19" {...line(BODY, 2.6)} />
      <rect x="3.6" y="11.5" width="4.4" height="7.4" rx="1.2" fill={RED} />
      <rect x="9.8" y="3" width="4.4" height="15.9" rx="1.2" fill={GOLD} />
      <rect x="16" y="7.6" width="4.4" height="11.3" rx="1.2" fill={BODY} />
    </>
  ),
  farm: (
    <>
      <path d="M12 1.6l8.2 5.2 1.6 5.4h-1.3v9.3h-17v-9.3H2.2l1.6-5.4z" fill={RED} />
      <path d="M2.4 11.8l1.7-5.2L12 1.9l7.9 4.7 1.7 5.2" {...line(BODY, 2)} />
      <path d="M7.6 21.5v-7.7h8.8v7.7M7.6 13.8l8.8 7.7M16.4 13.8l-8.8 7.7" {...line(BODY, 1.7)} />
      <circle cx="12" cy="8.8" r="1.8" fill={GOLD} />
    </>
  ),
  heart: <path d="M12 21.2C5 16 1.8 12.4 1.8 8.4A5.4 5.4 0 0 1 12 5.9a5.4 5.4 0 0 1 10.2 2.5c0 4-3.2 7.6-10.2 12.8z" fill={RED} stroke={BODY} strokeWidth={1.6} strokeLinejoin="round" />,
  // An egg sitting up in a bowl of straw.
  nest: (
    <>
      <path d="M12 2.2c3.2 0 5.7 4.6 5.7 8.4 0 3.4-2.4 5.6-5.7 5.6s-5.7-2.2-5.7-5.6c0-3.8 2.5-8.4 5.7-8.4z" fill={BODY} />
      <path d="M1.8 12.6h20.4c0 5.4-4.4 9.2-10.2 9.2S1.8 18 1.8 12.6z" fill={GOLD} />
      <path d="M4.6 16.2l5-1.4M9.4 19l6.4-2.4M14.6 14.4l5 1.2" {...line(CUT, 1.4)} />
    </>
  ),
  flag: (
    <>
      <path d="M5.2 21.5V3" {...line(BODY, 2.8)} />
      <path d="M6.6 3l14.2 5.6-14.2 5.6z" fill={GOLD} />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PICTURES;

/** A picture beside words that say the same, so it is kept from screen readers. It is sized in em unless told otherwise. */
export function Icon({ name, size }: { name: IconName; size?: number | string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={size === undefined ? undefined : { width: size, height: size }}>
      {PICTURES[name]}
    </svg>
  );
}
