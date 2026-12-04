/**
 * Type-level test of the published declarations: written the way a TypeScript app would use
 * open-dice-dnd. `npm run test:types` type-checks it (nothing runs). Each `@ts-expect-error`
 * must be needed, so the declarations are proven to reject that misuse.
 */
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {
    DiceRoller,
    createDie,
    getDieValue,
    dieMaterials,
    DecalRegistry,
    SoundManager,
    RAW,
    rawColor,
    rawMaterial,
    registerDiceSet,
    unregisterDiceSet,
    listDiceSets,
    getDiceSet,
    resolveSet,
    CLASSIC_DICE_SET,
    clearDiceSetCaches,
    installEnvironment,
    ensureNumeralFont,
    prepareDiceSets,
    registerDecorArt,
    registerEmblemArt,
    setModelLoader,
    clearModelCache,
    MODEL_DIE_TYPES,
    MODEL_DIE_VALUES,
    analyzeModelDie,
    testModelDie,
    remapModelValues,
    dieShape,
    shapeToGlb,
    diceSets,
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
    effects,
} from 'open-dice-dnd';
import type {
    AddDiceResult,
    DiceBatch,
    DiceConfig,
    DiceSetDefinition,
    Die,
    DieResult,
    DieType,
    EffectContext,
    EffectInstance,
    EffectRule,
    EffectSpec,
    ModelEntry,
    RollResult,
} from 'open-dice-dnd';
import { createGltfModelLoader } from 'open-dice-dnd/gltf';

/** Compile-time equality check: `expectType<T>(value)` fails unless `value` is a `T`. */
function expectType<T>(value: T): T {
    return value;
}

const container = document.getElementById('dice') as HTMLDivElement;

// ---------------------------------------------------------------------------------------------
// A custom effect (README "Writing your own effect")
// ---------------------------------------------------------------------------------------------

function myFlash({ color = 0xffffff, duration = 500 }: { color?: number; duration?: number } = {}): EffectSpec<'die'> {
    return {
        scope: 'die',
        create({ die, roller, result }: EffectContext): EffectInstance {
            // Colours as OpenDice sets them: unconverted, whatever THREE.ColorManagement says.
            const material = rawMaterial(THREE.SpriteMaterial, { color, transparent: true, opacity: 0.8 });
            material.color.copy(rawColor('#66ccff'));
            const sprite = new THREE.Sprite(material);
            sprite.position.copy(die.mesh.position);
            roller.scene.add(sprite);
            const value: number | undefined = result?.value;
            void value;
            const start = performance.now();
            const cleanup = () => {
                roller.scene.remove(sprite);
                material.dispose();
            };
            return {
                update() {
                    if (performance.now() - start > duration) {
                        cleanup();
                        return true;
                    }
                    material.opacity = 0.8 * (1 - (performance.now() - start) / duration);
                    return false;
                },
                cleanup,
            };
        },
    };
}

// A 'once' effect that may be played without a die.
const flashScreen: EffectSpec<'once'> = {
    scope: 'once',
    create: ({ roller }) => {
        const start = performance.now();
        roller.renderer.domElement.style.filter = 'brightness(1.4)';
        return {
            update: () => {
                const done = performance.now() - start > 200;
                if (done) roller.renderer.domElement.style.filter = '';
                return done;
            },
        };
    },
};

// ---------------------------------------------------------------------------------------------
// Effect rules: every `match` form, presets and the namespace
// ---------------------------------------------------------------------------------------------

const rules: EffectRule[] = [
    { match: { type: 'd20', visible: 20 }, play: [glow({ color: 0xfacc15 }), haloRing(), confetti(), slowMoZoom()] },
    { match: { type: 'd20', visible: 1 }, play: [glow({ color: 0xef4444 }), screenShake({ intensity: 0.6 })] },
    { match: 'clean', play: effects.glow({ color: 0x4ade80 }) },
    { match: 'variance', play: glow({ color: 0xfb923c }) },
    { match: 'any', play: scalePulse({ peak: 1.4, duration: 600 }) },
    { play: particleBurst({ color: '#ffd166', count: 30 }) },
    { match: { target: 6, value: 6 }, play: myFlash({ color: 0xff00ff }) },
    { match: (result: DieResult, die: Die) => result.visible !== result.value && die.type === 'd6', play: flashScreen },
    ...presets.subtle,
];

// ---------------------------------------------------------------------------------------------
// The roller, with every option
// ---------------------------------------------------------------------------------------------

const roller = new DiceRoller({
    container,
    width: 800,
    height: 600,
    throwSpeed: 15,
    throwSpin: 20,
    onRollComplete: (total, result) => {
        expectType<number>(total);
        expectType<RollResult>(result);
    },
    onBatchSettled: (batch, result, r) => {
        expectType<DiceBatch>(batch);
        expectType<'main' | 'added'>(batch.type);
        expectType<number>(result.total);
        // Per-die effects from the hook, e.g. a glow on a crit.
        batch.dice.forEach((die, i) => {
            if (result.results[i].visible === 20) r.glow(die, { color: 0xfacc15, duration: 1000, intensity: 1.5 });
        });
    },
    sounds: ['/sfx/click.ogg', '/sfx/clack.ogg'],
    soundVolume: 0.6,
    effects: rules,
    set: 'ruby-jewel',
    pixelRatio: 1,
    powerPreference: 'high-performance',
});

new DiceRoller({ container, effects: presets.classicCrit });
new DiceRoller({ container, effects: effects.presets.festive });

// @ts-expect-error: the container is required
new DiceRoller({ width: 400 });

// @ts-expect-error: not a power preference
new DiceRoller({ container, powerPreference: 'fast' });

// ---------------------------------------------------------------------------------------------
// Rolling and results
// ---------------------------------------------------------------------------------------------

async function play(): Promise<void> {
    const config: DiceConfig[] = [
        { dice: 'd20', rolled: 18, set: 'emerald-jewel', effects: [fire(), trail({ color: 0x66ccff })] },
        { dice: 'd6', rolled: 4, decals: { '1': { src: '/icons/sword.svg', scale: 0.7 }, '2': null } },
        { dice: 'd8', rolled: 2, set: 'classic', diceColor: 0x4ade80, textColor: '#ffffff', backgroundColor: '#4ecdc4' },
        { dice: 'd10', isSecret: true, effects: [frost(), bloodSplat(), acidSplat({ smokeColor: null })] },
        { dice: 'd12', effects: [electric({ crossArcEnabled: false }), psychic(), necrotic()] },
        { dice: 'd100', rolled: 47, effects: [radiant(), thunder(), slashing({ strikeRate: 3 })] },
        { dice: 'd4' },
    ];

    const total: number = await roller.roll(config);
    void total;

    // @ts-expect-error: not a die type
    await roller.roll([{ dice: 'd7' }]);

    // @ts-expect-error: `rolled` is a number
    await roller.roll([{ dice: 'd20', rolled: '20' }]);

    // Spectator replay (README "Spectator replay").
    const result: AddDiceResult = await roller.addDice([{ dice: 'd6', rolled: 4 }]);
    if (result.cancelled) return;
    expectType<true | undefined>(result.cancelled);
    for (const line of result.results) {
        expectType<DieType>(line.type);
        expectType<number>(line.value);
        expectType<number>(line.visible);
        expectType<number | undefined>(line.target);
    }
    for (const v of result.variances) console.log(v.type, v.expected, v.visible);

    const current = roller.getCurrentResults();
    expectType<number>(current.total);
    // @ts-expect-error: only addDice() results carry `cancelled`
    void current.cancelled;

    if (!roller.isRolling()) await roller.reset();

    // Imperative effects.
    const die: Die = roller.dice[0];
    roller.glow(die, { color: 0xff0000 });
    roller.scalePulse(die);
    roller.haloRing(die, { endRadius: 3 });
    const running: EffectInstance | null = roller.playEffect(confetti({ colors: [0xff0000, '#00ff00'] }), die);
    void running;
    roller.playEffect(screenShake());
    roller.playEffect(myFlash(), die, { result: current.results[0], batchResult: current });
    roller.setEffectRules(presets.festive);
    roller.setEffectRules(null);
    runEffectsRules(rules, { dice: roller.dice }, current, roller);

    // Sounds, rendering and the rest of the instance API.
    roller.setSoundVolume(0.4);
    roller.setSoundEnabled(false);
    // @ts-expect-error: setSoundEnabled takes a boolean
    roller.setSoundEnabled('off');
    roller.soundManager.setVolume(1);
    roller.setThrowSpeed(18);
    roller.setThrowSpin(25);
    const ratio: number = roller.setPixelRatio(1.5);
    roller.setPixelRatio(undefined);
    void ratio;
    const gpu = roller.getGpuInfo();
    const gpuName: string = gpu.gpu ?? 'unknown';
    const preference: string | null = gpu.powerPreference;
    void gpuName;
    void preference;
    roller.setDefaultSet(null);
    roller.setDefaultSet('ruby-jewel');
    await roller.preloadSets(['ruby-jewel']);
    const images = await roller.preloadDecals(['/icons/sword.svg']);
    expectType<Array<HTMLImageElement | null>>(images);
    expectType<THREE.Scene>(roller.scene);
    expectType<THREE.OrthographicCamera>(roller.camera);
    expectType<THREE.WebGLRenderer>(roller.renderer);
    expectType<CANNON.World>(roller.world);
    expectType<DecalRegistry>(roller.decalRegistry);
    expectType<SoundManager>(roller.soundManager);
    roller.onRollComplete = (t) => console.log(t);
    roller.onBatchSettled = null;
    roller.destroy();
}
void play;

// ---------------------------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------------------------

const c1: THREE.Color = rawColor(0xff8800);
rawColor('#d4af37', c1);
rawColor(c1);
const space: THREE.ColorSpace = RAW;
void space;
const physical: THREE.MeshPhysicalMaterial = rawMaterial(THREE.MeshPhysicalMaterial, { color: 0x336699, emissive: '#102030', roughness: 0.3 });
const shadow: THREE.ShadowMaterial = rawMaterial(THREE.ShadowMaterial, { opacity: 0.5 });
void physical;
void shadow;
// @ts-expect-error: not a colour
rawColor({ r: 1, g: 0, b: 0 });

// ---------------------------------------------------------------------------------------------
// Dice designs
// ---------------------------------------------------------------------------------------------

const houseBrass: DiceSetDefinition = {
    id: 'house-brass',
    name: 'House Brass',
    family: 'metal',
    body: { color: '#8C6A2F' },
    edge: { metal: 'bronze' },
    numeral: { color: '#1A1208', style: 'engraved' },
    decor: { art: 'filigree', metal: 'bronze', relief: 0.5 },
    decals: { d20: { '20': { src: '/art/house-crest.svg', scale: 0.8 } } },
    swatch: ['#8C6A2F', '#B07A3A'],
};
const id: string = registerDiceSet(houseBrass);
registerDiceSet(houseBrass, { replace: true });
void id;

registerDiceSet({
    id: 'walnut',
    name: 'Walnut',
    family: 'textured',
    body: {
        color: '#5A4634',
        texture: { kind: 'noise', color2: '#3A2A1C' },
        image: { src: 'https://cdn.example.com/dice/walnut.jpg', fit: 'tile', scale: 2 },
        normalImage: { src: 'https://cdn.example.com/dice/walnut-normal.png' },
        emissive: { color: '#00FF88', intensity: 1.2 },
    },
    numeral: { color: '#CDEFEB', style: 'glow', glow: { color: '#CDEFEB', intensity: 1.6 }, outline: { color: '#000000' } },
    decor: [
        { art: 'frame', metal: 'silver', relief: 0.5 },
        { art: 'vines', color: '#CDEFEB', relief: 0.3, glow: 0.6 },
        { image: { src: '/art/filigree.png' }, metal: 'gold', relief: 0.6 },
    ],
    emblems: { '20': { art: 'sunburst', metal: 'gold', scale: 0.9, relief: 0.5 }, '1': 'skull' },
    swatch: ['#5A4634'],
});

registerDiceSet({
    id: 'tidepool',
    name: 'Tidepool',
    family: 'textured',
    body: {
        color: '#1B2B4A',
        texture: { kind: 'pour', palette: ['#2F5BA8', '#EEE4D2', '#D9A441'], warp: 3, lacing: { color: '#FFF4E0', width: 0.02 }, perFace: true },
    },
    numeral: { color: '#D4AF37', style: 'inlay', metal: 'gold' },
    swatch: ['#2F5BA8'],
});

registerDiceSet({
    id: 'bad-numeral',
    name: 'Bad',
    family: 'gem',
    body: { color: '#000000' },
    // @ts-expect-error: the glow style needs a `glow`
    numeral: { color: '#FFFFFF', style: 'glow' },
    swatch: ['#000000'],
});

registerDiceSet({
    id: 'bad-family',
    name: 'Bad',
    // @ts-expect-error: not a family
    family: 'wood',
    body: { color: '#000000' },
    numeral: { color: '#FFFFFF' },
    swatch: ['#000000'],
});

// A colour layer may glow; a metal layer cannot.
const glowingColour: DiceSetDefinition['decor'] = { art: 'frame', color: '#FFD166', glow: 0.5 };
// @ts-expect-error: only colour layers glow
const glowingMetal: DiceSetDefinition['decor'] = { art: 'frame', metal: 'gold', glow: 0.5 };
// @ts-expect-error: a layer has either an art or an image, not both
const artAndImage: DiceSetDefinition['decor'] = { art: 'frame', image: { src: '/a.png' }, metal: 'gold' };
void glowingColour;
void glowingMetal;
void artAndImage;

registerDecorArt('house-sigil', {
    tri: [{ d: 'M -0.5 -0.3 L 0.5 -0.3 L 0 0.6 Z', stroke: 0, fill: true }],
    square: [{ d: 'M -0.6 -0.6 L 0.6 -0.6 L 0.6 0.6 L -0.6 0.6 Z', stroke: 0.05, fill: false }],
});
registerEmblemArt('house-mark', [
    { d: 'M 0 1 L 0.95 -0.3 L -0.95 -0.3 Z M 0 0.4 L 0.3 -0.1 L -0.3 -0.1 Z', stroke: 0, fill: true, rule: 'evenodd' },
]);

const summaries = listDiceSets();
summaries.forEach((s) => console.log(s.id, s.name, s.family, s.swatch.join(',')));
const resolved = getDiceSet('house-brass');
if (resolved && resolved.family !== 'classic') {
    const roughness: number = resolved.body.roughness;
    const layers = resolved.decor ?? [];
    void roughness;
    void layers.map((layer) => layer.relief);
}
const classic = resolveSet(CLASSIC_DICE_SET);
expectType<'classic' | string>(classic.id);
expectType<'classic'>(diceSets.CLASSIC);
diceSets.registerDiceSet({ ...houseBrass, id: 'house-brass-2' });
const removed: boolean = unregisterDiceSet('house-brass');
void removed;
clearDiceSetCaches();

async function preview(renderer: THREE.WebGLRenderer, scene: THREE.Scene): Promise<void> {
    const fontLoaded: boolean = await ensureNumeralFont();
    void fontLoaded;
    installEnvironment(renderer, scene);
    const registry = new DecalRegistry();
    await prepareDiceSets({ renderer, scene, decalRegistry: registry, sets: ['ruby-jewel', houseBrass] });
    // createDie(type, visible, isFirst, rolled, faceIndex, physicsMaterial, scene, world,
    //           diceColor, textColor, backgroundColor, isSecret, decals, decalRegistry, options)
    const die = createDie('d20', true, true, 20, 3, null, scene, null, null, null, null, false, null, registry, { set: 'ruby-jewel' });
    const world = new CANNON.World();
    const plain = createDie('d6', true, true, undefined, undefined, new CANNON.Material('dice'), scene, world);
    // @ts-expect-error: not a die type
    createDie('d3');
    const [value, faceIndex] = getDieValue(die, new THREE.Vector3(0, 1, 0));
    void value;
    void faceIndex;
    const materials: THREE.Material[] = dieMaterials(plain);
    materials.forEach((m) => m.dispose());
    dieMaterials({ mesh: { material: new THREE.MeshBasicMaterial() } });
    const img: HTMLImageElement = await registry.load('/icons/sword.svg');
    void img;
    const sounds = new SoundManager({ volume: 0.5 });
    await sounds.preload(['/sfx/click.ogg']);
    sounds.play(0.8);
    sounds.setEnabled(true);
}
void preview;

// ---------------------------------------------------------------------------------------------
// Model dice
// ---------------------------------------------------------------------------------------------

async function studio(): Promise<void> {
    const loadGltf = createGltfModelLoader({ fetchOptions: { credentials: 'include' } });
    setModelLoader(loadGltf, { timeoutMs: 10000 });
    setModelLoader(async (src) => ({ scene: new THREE.Group().add(new THREE.Object3D()) }));
    setModelLoader(null);
    // @ts-expect-error: a loader is a function or null
    setModelLoader('gltf');

    const scene: THREE.Group = await loadGltf('/dice-models/potion-of-healing-d4.glb');
    const analysis = await analyzeModelDie(scene, { type: 'd4', throws: 300, seed: 1, maxHullPoints: 48, onProgress: (f) => console.log(f) });
    if (!analysis.ok) throw new Error(analysis.reason);
    const { model, report } = analysis;
    console.log(report.distribution[4], report.chiSquare, report.restingFaces, report.coverage, report.warnings);

    // @ts-expect-error: the d100 has no model dice
    await analyzeModelDie(scene, { type: 'd100' });

    const swapped = remapModelValues(model, { 4: 1, 1: 4 });
    const entry: ModelEntry = {
        src: '/dice-models/potion-of-healing-d4.glb',
        ...swapped,
        numeral: { color: '#FFFFFF', outline: { color: '#000000', width: 0.1 } },
        liquid: { color: '#B3122A', glow: { color: '#FF3B4E', intensity: 0.3 }, level: 0.6, neck: 0.83, glass: { color: '#FFE9EC', opacity: 0.35 } },
    };
    registerDiceSet({ ...houseBrass, id: 'potion-of-healing', models: { d4: entry } });

    const fairness = await testModelDie(entry, { type: 'd4', throws: 5000 });
    console.log(fairness.throws, fairness.maxDeviation, fairness.unusedShare);
    await testModelDie(model, { type: 'd4' });

    const types: readonly string[] = MODEL_DIE_TYPES;
    const d10Values: readonly number[] = MODEL_DIE_VALUES.d10;
    void types;
    void d10Values;

    const shape = dieShape('d6', { rounding: 0.08, stopper: { radius: 0.3, height: 0.2 } });
    const glb: Uint8Array = shapeToGlb(shape);
    void glb;
    clearModelCache();

    // No `rolled`: the shape decides.
    await roller.roll([{ dice: 'd4', set: 'potion-of-healing' }]);
}
void studio;
