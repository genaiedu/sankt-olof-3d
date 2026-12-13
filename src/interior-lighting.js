const clamp = value => Math.max(0, Math.min(1, value));

// Exponential adaptation is continuous, reversible, and independent of FPS.
// Most of the change takes place over about two seconds after a portal crossing.
export function blendInterior(current, inside, seconds) {
  const target = Number(inside);
  return clamp(current + (target - current) * -Math.expm1(-Math.max(0, seconds) / (inside ? .765 : .72)));
}

export function interiorLightValues(day, interior) {
  const d = clamp(day), weight = clamp(interior);
  const mix = (outside, inside) => outside + (inside - outside) * weight;
  return {
    environment: mix(.053 + d * .38, .019 + d * .112),
    hemisphere: mix(.23 + d * .71, .098 + d * .36),
    exposure: mix(.97 + (1 - d) * .52, .94 + d * .13),
    window: d * mix(.65, 1)
  };
}
