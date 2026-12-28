/**
 * Illustration and chart colours. Values are CSS variables defined in
 * `globals.css`, which is the only place raw colour literals live.
 */
export const palette = {
  ink: "var(--mascot-ink)",
  orange: "var(--clown)",
  orangeShade: "var(--clown-deep)",
  highlight: "var(--mascot-highlight)",
  white: "var(--mascot-white)",
  blush: "var(--mascot-blush)",
  lid: "var(--mascot-lid)",
  gold: "var(--gold)",
  goldShade: "var(--gold-shade)",
  navy: "var(--navy)",
  paper: "var(--paper)",
  leaf: "var(--leaf)",
  leafDeep: "var(--leaf-deep)",
  leafStem: "var(--leaf-stem)",
  leafMid: "var(--leaf-mid)",
  green: "var(--gain-bright)",
  red: "var(--loss-bright)",
  ocean: "var(--ocean)",
  oceanDeep: "var(--ocean-deep)",
  sand: "var(--surface-2)",
  sandDeep: "var(--sand-deep)",
  coral: "var(--coral)",
  fishBlue: "var(--fish-blue)",
  sceneSky: "var(--scene-sky)",
  foam: "var(--scene-foam)",
  ray: "var(--scene-ray)",
  sucker: "var(--sucker)",
  tape: "var(--tape)",
  chartDeposit: "var(--chart-deposit)",
  chartDepositSoft: "var(--chart-deposit-soft)",
  chartWithdrawSoft: "var(--chart-withdraw-soft)",
  ogMuted: "var(--og-muted)",
} as const;

/**
 * Satori (OG images) and the browser chrome theme colour cannot read CSS
 * variables, so these literals mirror the light tokens in globals.css.
 */
export const ogColors = {
  navy: "#0b1e4a",
  ocean: "#1e5bff",
  clown: "#ff7a1a",
  paper: "#fff4e0",
  muted: "#b9c6ea",
} as const;
