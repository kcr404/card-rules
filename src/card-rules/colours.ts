/** The six colour presets. The first one is pre-selected on a new form. */
export const COLOUR_PRESETS = [
  { key: 'slate', label: 'Slate', hex: '#334155' },
  { key: 'blue', label: 'Blue', hex: '#1d4ed8' },
  { key: 'green', label: 'Green', hex: '#15803d' },
  { key: 'purple', label: 'Purple', hex: '#7e22ce' },
  { key: 'orange', label: 'Orange', hex: '#c2410c' },
  { key: 'red', label: 'Red', hex: '#b91c1c' },
] as const;

export type ColourPreset = (typeof COLOUR_PRESETS)[number];
export type ColourKey = ColourPreset['key'];

export const DEFAULT_COLOUR: ColourKey = COLOUR_PRESETS[0].key;

export function isColourKey(value: unknown): value is ColourKey {
  return typeof value === 'string' && COLOUR_PRESETS.some((p) => p.key === value);
}

/** Returns the preset for a stored key, falling back to the first preset. */
export function resolveColour(key: unknown): ColourPreset {
  return COLOUR_PRESETS.find((p) => p.key === key) ?? COLOUR_PRESETS[0];
}
