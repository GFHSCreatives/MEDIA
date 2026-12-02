import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { BRAND_BG } from "./overlays/Atmosphere";
import { LogoLayers } from "./overlays/LogoLayers";
import { DURATION } from "./timeline";

/**
 * Final lockup frame as a still (thumbnail / poster / end card).
 * A negative `from` shifts the clock so frame 0 of this still is the intro's last frame.
 * (<Freeze> does not hold the frame in still renders: it left this card blank.)
 */
export const LogoEndCard: React.FC = () => (
  <AbsoluteFill style={{ background: BRAND_BG }}>
    <Sequence from={-(DURATION - 1)}>
      <LogoLayers />
    </Sequence>
  </AbsoluteFill>
);
