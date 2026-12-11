// Unit preferences are stored per user. Data is always persisted in metric
// (kg, cm, km); these helpers convert at the UI boundary only.
export const LB_PER_KG = 2.2046226218;
export const IN_PER_CM = 0.3937007874;
export const MI_PER_KM = 0.6213711922;

export const weightUnit = (units) => (units === 'imperial' ? 'lb' : 'kg');
export const lengthUnit = (units) => (units === 'imperial' ? 'in' : 'cm');
export const distanceUnit = (units) => (units === 'imperial' ? 'mi' : 'km');

const round = (value, decimals = 1) => {
  const factor = 10 ** decimals;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
};

const toDisplay = (value, units, factor, decimals = 1) => {
  if (value === '' || value == null) return '';
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '';
  return round(units === 'imperial' ? numeric * factor : numeric, decimals);
};

const fromDisplay = (value, units, factor, decimals = 2) => {
  if (value === '' || value == null) return '';
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '';
  return round(units === 'imperial' ? numeric / factor : numeric, decimals);
};

export const toDisplayWeight = (kg, units, decimals = 1) =>
  toDisplay(kg, units, LB_PER_KG, decimals);

export const fromDisplayWeight = (value, units, decimals = 2) =>
  fromDisplay(value, units, LB_PER_KG, decimals);

export const toDisplayLength = (cm, units, decimals = 1) =>
  toDisplay(cm, units, IN_PER_CM, decimals);

export const fromDisplayLength = (value, units, decimals = 2) =>
  fromDisplay(value, units, IN_PER_CM, decimals);

export const toDisplayDistance = (km, units, decimals = 2) =>
  toDisplay(km, units, MI_PER_KM, decimals);

export const fromDisplayDistance = (value, units, decimals = 2) =>
  fromDisplay(value, units, MI_PER_KM, decimals);

// Training volume is weight × reps × sets, so it follows the weight unit.
export const toDisplayVolume = (kgVolume, units, decimals = 0) =>
  toDisplay(kgVolume, units, LB_PER_KG, decimals);

export const formatWeight = (kg, units, decimals = 1) => {
  const value = toDisplayWeight(kg, units, decimals);
  return value === '' ? '—' : `${value} ${weightUnit(units)}`;
};

export const formatLength = (cm, units, decimals = 1) => {
  const value = toDisplayLength(cm, units, decimals);
  return value === '' ? '—' : `${value} ${lengthUnit(units)}`;
};

export const formatDistance = (km, units, decimals = 2) => {
  const value = toDisplayDistance(km, units, decimals);
  return value === '' ? '—' : `${value} ${distanceUnit(units)}`;
};

export const formatVolume = (kgVolume, units, decimals = 0) => {
  const value = toDisplayVolume(kgVolume, units, decimals);
  return value === '' ? '—' : `${value} ${weightUnit(units)}`;
};

export const weightBounds = (minKg, maxKg, units) => ({
  min: units === 'imperial' ? Math.round(minKg * LB_PER_KG) : minKg,
  max: units === 'imperial' ? Math.round(maxKg * LB_PER_KG) : maxKg,
});
