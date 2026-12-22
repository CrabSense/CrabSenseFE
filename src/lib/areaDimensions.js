export const dimensionLimits = {
  lengthMeters: { min: 2.5, max: 25 },
  widthMeters: { min: 2, max: 12 },
  heightMeters: { min: 2.5, max: 5 },
};
export const dimensionKeys = Object.keys(dimensionLimits);

// Validate new measurements independently of how previously saved areas are displayed.
export function validDimension(key, value) {
  const { min, max } = dimensionLimits[key];
  return validMeters(value) && Number(value) >= min && Number(value) <= max;
}

export function validMeters(value) {
  const meters = Number(value);
  return meters > 0 && meters < 100000 && Math.round(meters * 1000) / 1000 === meters;
}

export function hasDimensions(area) {
  return dimensionKeys.every(key => validMeters(area?.[key]));
}

export function floorArea(length, width) {
  if (!validMeters(length) || !validMeters(width)) return null;
  // Millimeters avoid floating point errors at a half-hundredth of a square meter.
  const mm = value => BigInt(Math.round(Number(value) * 1000));
  return Number((mm(length) * mm(width) + 5000n) / 10000n) / 100;
}
