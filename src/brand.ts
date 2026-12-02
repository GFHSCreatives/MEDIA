/**
 * Global brand colours, from the Global Brand Guidelines ("Colour Specs").
 * The logo's own colours are generated into src/logoPaths.ts from assets/global-logo-original.png
 * (see scripts/recolor_logo.py); use these for anything else that should match the brand, e.g. the jet's livery.
 */
export const BRAND = {
  yellowOrange: "#da6e00", // RAL 2000
  vermilion: "#bf3922", // RAL 2002
  black: "#0e0e10", // RAL 9005
} as const;
