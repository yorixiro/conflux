import { buildThemeCoordinateGlobalTheme, serializeThemeCoordinateGeneratedPatch } from './index';

const defaults = [210, 3, 0, -3, 1];
const values = defaults.map((value, i) => process.argv[i + 2] === undefined ? value : Number(process.argv[i + 2]));
if (values.some(value => !Number.isFinite(value))) throw new Error('Arguments: hue hueCount emotion meaning seed');
const [hue, hueCount, emotion, meaning, seed] = values;
const result = buildThemeCoordinateGlobalTheme({ targets: 'all', hue, hueCount, emotion, meaning, seed });
console.log(serializeThemeCoordinateGeneratedPatch(result.generatedPatch));
