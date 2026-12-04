/**
 * Dice Roll Engine - A 3D dice rolling library
 * @module open-dice-dnd
 */

export { DiceRoller } from './DiceRoller.js';
export { createDie, getDieValue, dieMaterials } from './dice.js';
export { DecalRegistry } from './decal-registry.js';
export { SoundManager } from './sound-manager.js';
// Colour helpers: custom effects use them to set colours as OpenDice does (no colour management).
export { RAW, rawColor, rawMaterial } from './color.js';

// Dice sets: premium data-defined looks. See README "Dice designs".
export { registerDiceSet, unregisterDiceSet, listDiceSets, getDiceSet, resolveSet, CLASSIC as CLASSIC_DICE_SET } from './sets/index.js';
export { clearDiceSetCaches } from './sets/texture-cache.js';
export { installEnvironment } from './sets/environment.js';
export { ensureNumeralFont } from './sets/fonts/numerals.js';
export { prepareDiceSets } from './sets/prepare.js';
export { registerDecorArt, registerEmblemArt } from './sets/art-registry.js';

// Model dice: a design's die types can be host-supplied 3D models whose shape decides the roll.
// See README "Model dice". The GLTF loader lives at 'open-dice-dnd/gltf'.
export { setModelLoader, clearModelCache } from './models/loader.js';
export { MODEL_DIE_TYPES, MODEL_DIE_VALUES } from './models/spec.js';
export { analyzeModelDie, testModelDie, remapModelValues } from './models/analyze.js';
export { dieShape, shapeToGlb } from './models/shapes.js';
import * as diceSetsNamespace from './sets/index.js';
export const diceSets = diceSetsNamespace;

// Effects: import individual factories or `presets` to build the `effects: [...]`
// option, or import everything via `import * as effects from 'open-dice-dnd/effects'`.
export {
    glow,
    scalePulse,
    haloRing,
    screenShake,
    slowMoZoom,
    particleBurst,
    confetti,
    fire,
    trail,
    bloodSplat,
    acidSplat,
    frost,
    electric,
    psychic,
    necrotic,
    radiant,
    thunder,
    slashing,
    runEffectsRules,
    presets,
} from './effects/index.js';

// Convenience namespace — `import { effects } from 'open-dice-dnd'` then `effects.glow(...)`.
import * as effectsNamespace from './effects/index.js';
export const effects = effectsNamespace;
