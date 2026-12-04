/**
 * Type declarations for open-dice-dnd, a 3D physics dice roller built on three.js and cannon-es.
 * The JavaScript in `src/` is the implementation; README.md documents the behaviour.
 */
import type * as THREE from 'three';
import type * as CANNON from 'cannon-es';

// ---------------------------------------------------------------------------------------------
// Dice, configs and results
// ---------------------------------------------------------------------------------------------

/** Every die type the roller throws. A d100 is thrown as two ten-sided dice. */
export type DieType = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100';

/** A colour as a hex number (`0xff8800`), a CSS colour string or a `THREE.Color`, used as written (see {@link rawColor}). */
export type ColorInput = number | string | THREE.Color;

/**
 * Options for one decal: an image drawn on a face in place of its numeral.
 * See README "Decals".
 */
export interface DecalOptions {
    /** Image URL or data URL. Loaded with `crossOrigin = 'anonymous'`. */
    src: string;
    /** Size relative to the default (0.7 of the face texture). Designs accept 0.1 to 2. Default 1. */
    scale?: number;
    /** Horizontal offset as a share of the face texture. Designs accept -0.5 to 0.5. Default 0. */
    offsetX?: number;
    /** Vertical offset as a share of the face texture. Designs accept -0.5 to 0.5. Default 0. */
    offsetY?: number;
    /** Rotation in degrees. Designs accept -360 to 360. Default 0. */
    rotation?: number;
}

/**
 * A die's own decals, keyed by face *value* as a string (`'20'`, not a face index). For the d4
 * the lookup is per corner. `null` for a value switches off the design's decal for that value.
 */
export interface DieDecals {
    [faceValue: string]: DecalOptions | null;
}

/** One entry of the array passed to {@link DiceRoller.roll} and {@link DiceRoller.addDice}. */
export interface DiceConfig {
    /** The die type. */
    dice: DieType;
    /** Target value (authoritative). Omit it and the face that lands decides. */
    rolled?: number;
    /** Body colour as a number from 0 to 0xffffff (classic dice only). */
    diceColor?: number | null;
    /** Face text colour, `'#rgb'` or `'#rrggbb'` (classic dice only). */
    textColor?: string | null;
    /** Face background colour, `'#rgb'` or `'#rrggbb'` (classic dice only). */
    backgroundColor?: string | null;
    /** Replace the numbers with `'?'`. */
    isSecret?: boolean;
    /** A registered design id; overrides the roller's default. `'classic'` for classic dice. */
    set?: string | null;
    /** Decals for this die; see README "Decals". */
    decals?: DieDecals | null;
    /** Roll-time effects attached to this die when it spawns (for example `[fire()]`). */
    effects?: readonly EffectSpec[];
}

/**
 * A die on (or built for) the table. Procedural dice have a `THREE.Mesh`; model dice have a
 * `THREE.Group` and their `model` entry.
 */
export interface Die {
    /** What is drawn: a `THREE.Mesh` for procedural dice, a `THREE.Group` for model dice. */
    mesh: THREE.Mesh | THREE.Group;
    /** The physics body. */
    body: CANNON.Body;
    /** The die type. */
    type: DieType;
    /** Set by the roller: false only for the tens die of a d100 pair. */
    isFirst?: boolean;
    /** Set by the roller: the face index the prediction found would land up. */
    closestIndex?: number | null;
    /** Set by the roller: the config's `rolled` value. */
    targetNumber?: number;
    /** Model dice only: the validated `models` entry the die was built from. */
    model?: ResolvedModelEntry;
}

/** One die's line in a {@link RollResult}. A d100 contributes two lines (units and tens). */
export interface DieResult {
    /** The die type. */
    type: DieType;
    /** The authoritative value (the predetermined target, or the face that landed when no target was given). */
    value: number;
    /** The value of the face actually up. */
    visible: number;
    /** The config's `rolled` value, if any. */
    target: number | undefined;
}

/** A die whose visible face differs from its authoritative value (for example after being bumped). */
export interface Variance {
    type: DieType;
    expected: number;
    visible: number;
}

/** What a batch settles with: `onRollComplete`'s second argument, `getCurrentResults()`, and `addDice()` without `cancelled`. */
export interface RollResult {
    /** Authoritative sum (the predetermined target values). */
    total: number;
    /** Dice whose visible face differs from their authoritative value. */
    variances: Variance[];
    /** Per-die details. */
    results: DieResult[];
}

/**
 * What {@link DiceRoller.addDice} resolves with. `cancelled: true` (with an empty result) when a
 * later `roll()` or `reset()` wiped the table, or the roller was destroyed, before these dice settled.
 */
export interface AddDiceResult extends RollResult {
    cancelled?: true;
}

/** A batch of dice thrown by one `roll()` or `addDice()` call, as passed to `onBatchSettled`. */
export interface DiceBatch {
    /** The batch's dice, in config order (a d100 is two dice). */
    dice: Die[];
    /** `'main'` for `roll()`, `'added'` for `addDice()`. */
    type: 'main' | 'added';
    /** True once the batch has settled (or been cancelled). */
    resolved: boolean;
}

/** WebGL power preference passed to the renderer's context. */
export type PowerPreference = 'default' | 'high-performance' | 'low-power';

/** What {@link DiceRoller.getGpuInfo} reports. Either field is null when the browser hides it. */
export interface GpuInfo {
    /** The GPU's renderer string. */
    gpu: string | null;
    /** The power preference the WebGL context got. */
    powerPreference: string | null;
}

/** Options for {@link DiceRoller}. */
export interface DiceRollerOptions {
    /** The element the canvas is appended to (required). The canvas follows its size. */
    container: HTMLElement;
    /** Canvas width; defaults to the container's width. */
    width?: number;
    /** Canvas height; defaults to the container's height. */
    height?: number;
    /** Initial throw speed. Default 15. */
    throwSpeed?: number;
    /** Initial throw spin. Default 20. */
    throwSpin?: number;
    /** Called when a `roll()` batch settles (not `addDice()` batches). */
    onRollComplete?: ((total: number, result: RollResult) => void) | null;
    /** Called once per batch as it settles, `roll()` and `addDice()` alike. */
    onBatchSettled?: ((batch: DiceBatch, result: RollResult, roller: DiceRoller) => void) | null;
    /** Audio URLs for collision sounds; one is picked at random per collision. */
    sounds?: readonly string[];
    /** Collision sound volume, 0 to 1. Default 1. */
    soundVolume?: number;
    /** Settled-effect rules; see README "Settled-state effects" and {@link presets}. */
    effects?: readonly EffectRule[] | null;
    /** Default design id for every die; omit for classic dice. */
    set?: string | null;
    /** Canvas pixel ratio. Default: the device ratio capped at 2. Pass 1 to opt out. */
    pixelRatio?: number;
    /** WebGL power preference. Left to the browser when unset. */
    powerPreference?: PowerPreference;
}

/**
 * A 3D dice rolling engine: a three.js scene and a cannon-es world in a canvas inside `container`.
 * Results are predetermined (pass `rolled`) or decided by the physics; see README "API".
 */
export declare class DiceRoller {
    /** @throws Error when `options.container` is missing. */
    constructor(options: DiceRollerOptions);

    /** The element the canvas lives in. */
    readonly container: HTMLElement;
    /** Canvas width in CSS pixels. */
    readonly width: number;
    /** Canvas height in CSS pixels. */
    readonly height: number;
    /** The pixel ratio in use; change it with {@link setPixelRatio}. */
    readonly pixelRatio: number;
    /** Throw speed for later throws. */
    throwSpeed: number;
    /** Throw spin for later throws. */
    throwSpin: number;
    /** Called when a `roll()` batch settles. */
    onRollComplete: ((total: number, result: RollResult) => void) | null;
    /** Called once per batch as it settles. */
    onBatchSettled: ((batch: DiceBatch, result: RollResult, roller: DiceRoller) => void) | null;
    /** The settled-effect rules in use; replace them with {@link setEffectRules}. */
    effectRules: readonly EffectRule[] | null;
    /** Effects currently running. Effects push themselves here; each frame calls their `update()`. */
    effects: EffectInstance[];
    /** Default design id for dice without their own `set`; null for classic. */
    defaultSet: string | null;
    /** Every die on the table, across all batches. */
    readonly dice: Die[];
    /** Batches on the table. */
    readonly diceBatches: DiceBatch[];
    /** True while the animation loop runs (it idles when nothing on the table can change). */
    readonly isAnimating: boolean;
    /** Image cache for decals and design images. */
    readonly decalRegistry: DecalRegistry;
    /** Collision sound player. */
    readonly soundManager: SoundManager;
    /** The three.js scene. */
    readonly scene: THREE.Scene;
    /** The top-down orthographic camera. */
    readonly camera: THREE.OrthographicCamera;
    /** The WebGL renderer; its `domElement` is the canvas. */
    readonly renderer: THREE.WebGLRenderer;
    /** The shadow-casting light. */
    readonly directionalLight: THREE.DirectionalLight;
    /** The shadow-catching floor plane. */
    readonly floor: THREE.Mesh<THREE.PlaneGeometry, THREE.ShadowMaterial>;
    /** World up, as used by {@link getDieValue}. */
    readonly up: THREE.Vector3;
    /** The live physics world. */
    readonly world: CANNON.World;
    /** The physics material of the roller's dice. */
    readonly diceMaterial: CANNON.Material;

    /**
     * Clear the table and roll a fresh batch. Resolves with the batch total. If a later `roll()`
     * wipes the table before these dice settle, the promise never settles.
     */
    roll(diceConfig: readonly DiceConfig[]): Promise<number>;
    /**
     * Add dice to the table as an independent batch, after the dice already rolling settle.
     * Resolves with `cancelled: true` (and an empty result) if the table is wiped first.
     */
    addDice(diceConfig: readonly DiceConfig[]): Promise<AddDiceResult>;
    /** Re-evaluate every die on the table. */
    getCurrentResults(): RollResult;
    /** True while any batch is unresolved, from the moment `roll()` or `addDice()` returns. */
    isRolling(): boolean;
    /**
     * Play an effect now, outside the rule system. Returns the running effect, or null when the
     * spec produced none. `die` may be omitted for 'once' effects such as screenShake.
     */
    playEffect(spec: EffectSpec, die?: Die, extras?: { result?: DieResult; batchResult?: RollResult }): EffectInstance | null;
    /** Shortcut for `playEffect(glow(options), die)`. */
    glow(die: Die, options?: GlowOptions): EffectInstance | null;
    /** Shortcut for `playEffect(scalePulse(options), die)`. */
    scalePulse(die: Die, options?: ScalePulseOptions): EffectInstance | null;
    /** Shortcut for `playEffect(haloRing(options), die)`. */
    haloRing(die: Die, options?: HaloRingOptions): EffectInstance | null;
    /** Replace the settled-effect rules. */
    setEffectRules(rules: readonly EffectRule[] | null): void;
    /** Default design for later rolls; null returns to classic. */
    setDefaultSet(id: string | null): void;
    /**
     * Load fonts, reflections, images, decals and models of these designs and paint their faces
     * ahead of the first roll, one die type per idle period. Optional.
     */
    preloadSets(ids?: readonly string[]): Promise<void>;
    /** Cache decal images before the first roll. Resolves once each has loaded (image) or failed (null). */
    preloadDecals(srcs: readonly string[]): Promise<Array<HTMLImageElement | null>>;
    /** Fade out and clear every die. Unsettled `addDice()` batches resolve as cancelled. */
    reset(): Promise<void>;
    /** Collision sound volume while running, 0 to 1 (clamped). */
    setSoundVolume(volume: number): void;
    /** Mute (`false`) or unmute the collision sounds; the volume is kept. */
    setSoundEnabled(enabled: boolean): void;
    /** Throw speed for later throws. */
    setThrowSpeed(speed: number): void;
    /** Throw spin for later throws. */
    setThrowSpin(spin: number): void;
    /**
     * Redraw at a new pixel ratio while running. `undefined` returns to the default (device
     * ratio capped at 2). Returns the ratio now in use.
     */
    setPixelRatio(ratio?: number): number;
    /** The GPU this roller draws on and the power preference its WebGL context got. */
    getGpuInfo(): GpuInfo;
    /** Tear down WebGL, listeners and physics, and remove the canvas. */
    destroy(): void;
}

/** Options for {@link createDie}. */
export interface CreateDieOptions {
    /** A design id or resolved design; its decals join the die's own. */
    set?: string | DiceSet | null;
    /** `false` asks for the design's procedural die although it has a model for this type. */
    model?: boolean;
}

/**
 * Build one die (mesh and physics body) without a roller, for example a picker preview. Call
 * {@link prepareDiceSets} first when using a design. Adds the mesh to `customScene` and the body
 * to `customWorld` when given.
 */
export declare function createDie(
    type: DieType,
    visible?: boolean,
    isFirst?: boolean,
    targetNumber?: number | null,
    foundClosestIndex?: number | null,
    customMaterial?: CANNON.Material | null,
    customScene?: THREE.Object3D | null,
    customWorld?: CANNON.World | null,
    diceColor?: number | null,
    textColor?: string | null,
    backgroundColor?: string | null,
    isSecret?: boolean,
    decals?: DieDecals | null,
    decalRegistry?: DecalRegistry | null,
    options?: CreateDieOptions,
): Die;

/**
 * The value a die shows with `up` as world up, and the index of that face: `[value, faceIndex]`.
 * With `targetNumber` and `foundClosestIndex`, that face reads as the target.
 */
export declare function getDieValue(
    die: Die,
    up: THREE.Vector3,
    targetNumber?: number | null,
    foundClosestIndex?: number | null,
): [value: number, faceIndex: number];

/** Anything {@link dieMaterials} reads: a die, or a hand-built `{ mesh }` whose mesh has a `material`. */
export interface DieLike {
    mesh?: THREE.Object3D | { material?: THREE.Material | THREE.Material[] } | null;
}

/** Every material on a die's meshes (classic face materials, or a model die's meshes, labels and liquid). */
export declare function dieMaterials(die: DieLike | null | undefined): THREE.Material[];

// ---------------------------------------------------------------------------------------------
// Decals and sounds
// ---------------------------------------------------------------------------------------------

/** Caches `HTMLImageElement`s for decals and design images, keyed by `src`. */
export declare class DecalRegistry {
    constructor();
    /** Loaded images by src. */
    readonly cache: Map<string, HTMLImageElement>;
    /** Loads in flight by src. */
    readonly loading: Map<string, Promise<HTMLImageElement>>;
    /** The loaded image for `src`, if any. */
    get(src: string): HTMLImageElement | undefined;
    /** True once `src` has loaded. */
    has(src: string): boolean;
    /** Load and cache an image. Concurrent calls share one promise. Rejects when the image fails. */
    load(src: string): Promise<HTMLImageElement>;
    /** Load several images; never rejects. Each entry is the image, or null when it failed (logged). */
    preload(srcs: readonly string[]): Promise<Array<HTMLImageElement | null>>;
}

/** Options for {@link SoundManager}. */
export interface SoundManagerOptions {
    /** Volume, 0 to 1. Default 1. */
    volume?: number;
}

/** Loads short impact sounds and plays a random one per collision (Web Audio where it can, `<audio>` otherwise). */
export declare class SoundManager {
    constructor(options?: SoundManagerOptions);
    /** The sounds that loaded (empty until `preload` finishes). Entries are internal. */
    readonly sounds: readonly unknown[];
    /** False while muted. */
    enabled: boolean;
    /** Volume, 0 to 1. */
    volume: number;
    /** Load these sound files; ones that fail are logged and left out. */
    preload(srcs: readonly string[]): Promise<void>;
    /** Play a random loaded sound at `volume` (0 to 1, times the manager's volume). */
    play(volume?: number): void;
    /** Mute (`false`) or unmute. */
    setEnabled(enabled: boolean): void;
    /** Set the volume, clamped to 0 to 1. */
    setVolume(volume: number): void;
}

// ---------------------------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------------------------

/**
 * The colour space OpenDice draws in (`THREE.LinearSRGBColorSpace`): colours and textures reach
 * the canvas as written, without colour management.
 */
export declare const RAW: typeof THREE.LinearSRGBColorSpace;

/**
 * A `THREE.Color` holding `value` unconverted, whatever `THREE.ColorManagement.enabled` says.
 * With `target`, sets that Color instead of making one. `null`/`undefined` leave it unchanged.
 * @throws TypeError for anything else.
 */
export declare function rawColor(value: ColorInput | null | undefined, target?: THREE.Color): THREE.Color;

/**
 * `new Material(params)` with every colour parameter (`color`, `emissive`, `specular`,
 * `specularColor`, `sheenColor`, `attenuationColor`) set unconverted, as {@link rawColor} does.
 */
export declare function rawMaterial<M extends THREE.Material, P>(
    Material: new (params?: P) => M,
    params?: P,
): M;

// ---------------------------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------------------------

/** `'die'`: runs per matching die. `'once'`: runs once per batch (on the first matching die). */
export type EffectScope = 'die' | 'once';

/** What an effect's `create` receives. */
export interface EffectContext {
    /**
     * The die the effect plays on. Always set by rules and per-die `effects`; only
     * `playEffect(spec)` without a die leaves it undefined, which suits 'once' effects alone.
     */
    die: Die;
    /** The die's result, when a rule (or `playEffect` extras) supplied it. */
    result?: DieResult;
    /** The batch's result, when a rule (or `playEffect` extras) supplied it. */
    batchResult?: RollResult;
    /** The roller (its `scene`, `camera`, ...). */
    roller: DiceRoller;
}

/** A running effect. */
export interface EffectInstance {
    /** Called every frame; return true when the effect has finished. */
    update(): boolean;
    /** Called if the dice are cleared mid-effect; dispose what the effect added to the scene. */
    cleanup?(): void;
}

/**
 * An effect spec, as the factories return: `{ scope, create(ctx) }`. Write your own factory
 * returning one (README "Writing your own effect"). `create` may return null to play nothing.
 */
export interface EffectSpec<S extends EffectScope = EffectScope> {
    scope: S;
    create(ctx: EffectContext): EffectInstance | null;
}

/**
 * Which per-die results a rule matches: `'any'` (or omitted), `'clean'` (visible === value),
 * `'variance'` (visible !== value), a partial result to compare field by field, or a predicate.
 */
export type EffectMatch =
    | 'any'
    | 'clean'
    | 'variance'
    | Partial<DieResult>
    | ((result: DieResult, die: Die) => boolean);

/** A settled-effect rule: when a die of a settled batch matches, play these effects. */
export interface EffectRule {
    match?: EffectMatch | null;
    play: EffectSpec | readonly EffectSpec[];
}

/** Options for {@link glow}. */
export interface GlowOptions {
    /** Emissive colour. Default 0xffd166. */
    color?: ColorInput;
    /** Duration in ms. Default 900. */
    duration?: number;
    /** Peak intensity. Default 1.2. */
    intensity?: number;
}
/** Options for {@link scalePulse}. */
export interface ScalePulseOptions {
    /** Peak scale multiplier. Default 1.25. */
    peak?: number;
    /** Duration in ms. Default 500. */
    duration?: number;
}
/** Options for {@link haloRing}. */
export interface HaloRingOptions {
    /** Default 0xffd166. */
    color?: ColorInput;
    /** Duration in ms. Default 1100. */
    duration?: number;
    /** Default 0.9. */
    startRadius?: number;
    /** Default 2.4. */
    endRadius?: number;
    /** Vertical lift in world units. Default 0.6. */
    rise?: number;
    /** Torus tube thickness. Default 0.08. */
    tubeRadius?: number;
}
/** Options for {@link screenShake}. */
export interface ScreenShakeOptions {
    /** Maximum offset in world units. Default 0.3. */
    intensity?: number;
    /** Duration in ms. Default 500. */
    duration?: number;
}
/** Options for {@link slowMoZoom}. */
export interface SlowMoZoomOptions {
    /** Duration in ms. Default 1200. */
    duration?: number;
    /** Camera zoom at the peak. Default 1.6. */
    zoomLevel?: number;
    /** Share of the duration held at the peak. Default 0.4. */
    holdRatio?: number;
}
/** Options for {@link particleBurst}. */
export interface ParticleBurstOptions {
    /** Default 0xffd166. */
    color?: ColorInput;
    /** Default 40. */
    count?: number;
    /** Duration in ms. Default 1100. */
    duration?: number;
    /** Initial speed. Default 3.5. */
    spread?: number;
    /** Default 8. */
    gravity?: number;
    /** Per-second decay. Default 0.6. */
    drag?: number;
    /** Default 0.4. */
    particleSize?: number;
}
/** Options for {@link confetti}. */
export interface ConfettiOptions {
    /** Palette; each piece picks one. */
    colors?: readonly ColorInput[];
    /** Default 60. */
    count?: number;
    /** Duration in ms. Default 2500. */
    duration?: number;
    /** Initial speed. Default 3. */
    spread?: number;
    /** Default 5. */
    gravity?: number;
    /** Long edge of each piece. Default 0.15. */
    size?: number;
    /** Short edge / long edge. Default 0.5. */
    aspect?: number;
}
/** Options for {@link fire}. */
export interface FireOptions {
    /** Particles per second. Default 110. */
    emissionRate?: number;
    /** ms. Default 700. */
    particleLifetime?: number;
    /** Default 0.65. */
    particleSize?: number;
    /** Horizontal jitter around the die. Default 0.35. */
    spread?: number;
    /** Base upward velocity. Default 2.4. */
    rise?: number;
    /** Sideways oscillation amplitude. Default 0.5. */
    wobble?: number;
    /** Velocity decay. Default 0.6. */
    coolFactor?: number;
}
/** Options for {@link trail}. */
export interface TrailOptions {
    /** Default 0x66ccff. */
    color?: ColorInput;
    /** Particles per second. Default 40. */
    emissionRate?: number;
    /** ms. Default 450. */
    particleLifetime?: number;
    /** Default 0.18. */
    particleSize?: number;
    /** Default 0.85. */
    startOpacity?: number;
}
/** Options for {@link bloodSplat} and {@link acidSplat}; each has its own defaults. */
export interface SplatOptions {
    /** Drip and splat colour. */
    color?: ColorInput;
    /** Smoke colour; null disables smoke (bloodSplat's default). */
    smokeColor?: ColorInput | null;
    emissionRate?: number;
    dripSize?: number;
    dripGravity?: number;
    dripEjectionSpeed?: number;
    splatBaseSize?: number;
    /** ms. */
    splatLifetime?: number;
    smokeRatePerSplat?: number;
    /** ms. */
    smokeLifetime?: number;
    smokeSize?: number;
    /** Height below which a drip counts as landed. Default 0.05. */
    floorY?: number;
}
/** Options for {@link frost}. */
export interface FrostOptions {
    crystalColor?: ColorInput;
    mistColor?: ColorInput;
    patchColor?: ColorInput;
    shardColor?: ColorInput;
    shardSpecular?: ColorInput;
    shardEmissive?: ColorInput;
    crystalEmissionRate?: number;
    mistEmissionRate?: number;
    shardEmissionRate?: number;
    crystalSize?: number;
    mistSize?: number;
    shardLength?: number;
    shardWidth?: number;
    crystalLifetime?: number;
    mistLifetime?: number;
    shardLifetime?: number;
    patchLifetime?: number;
    patchBaseSize?: number;
    gravity?: number;
    shardGravity?: number;
    shardEjectionSpeed?: number;
}
/** Options for {@link electric}. */
export interface ElectricOptions {
    /** Outer bolt halo colour. Default 0x55a0ff. */
    color?: ColorInput;
    coreColor?: ColorInput;
    /** Bolts per second while rolling. Default 18. */
    boltRate?: number;
    boltLifetime?: number;
    boltLength?: number;
    trunkSegments?: number;
    trunkJitter?: number;
    branchProbability?: number;
    branchLengthRatio?: number;
    maxDepth?: number;
    sparkRate?: number;
    sparkSize?: number;
    sparkLifetime?: number;
    /** Arcs between settled electric dice. Default true. */
    crossArcEnabled?: boolean;
    crossArcDistance?: number;
    crossArcDelay?: number;
    crossArcDelayVariance?: number;
    crossArcDuration?: number;
    crossArcDurationVariance?: number;
    crossArcCooldownMin?: number;
    crossArcCooldownMax?: number;
    crossArcChance?: number;
    crossArcLifetime?: number;
    crossArcSegments?: number;
    crossArcJitter?: number;
}
/** Options for {@link psychic}. */
export interface PsychicOptions {
    /** Palette; each particle picks one. */
    palette?: readonly ColorInput[];
    orbRate?: number;
    orbSize?: number;
    orbLifetime?: number;
    /** Rings per second. Default 2.2. */
    ringRate?: number;
    ringLifetime?: number;
    ringStartRadius?: number;
    ringEndRadius?: number;
    spiralStrength?: number;
}
/** Options for {@link necrotic}. */
export interface NecroticOptions {
    waveColor?: ColorInput;
    soulColor?: ColorInput;
    waveEmissionRate?: number;
    soulEmissionRate?: number;
    waveTrailLength?: number;
    waveSpeed?: number;
    waveAccel?: number;
    waveLifetime?: number;
    waveWobble?: number;
    waveFrequency?: number;
    soulSize?: number;
    soulSpeed?: number;
    soulAccel?: number;
    soulLifetime?: number;
    spawnRadius?: number;
    consumeRadius?: number;
}
/** Options for {@link radiant}. */
export interface RadiantOptions {
    rayColor?: ColorInput;
    sparkleColor?: ColorInput;
    haloColor?: ColorInput;
    rayEmissionRate?: number;
    sparkleEmissionRate?: number;
    rayLength?: number;
    rayWidth?: number;
    rayLifetime?: number;
    sparkleSize?: number;
    sparkleLifetime?: number;
    haloSize?: number;
}
/** Options for {@link thunder}. */
export interface ThunderOptions {
    ringColor?: ColorInput;
    dustColor?: ColorInput;
    /** Rings per second. Default 1.6. */
    ringRate?: number;
    ringLifetime?: number;
    ringStartRadius?: number;
    ringEndRadius?: number;
    dustRate?: number;
    dustLifetime?: number;
    dustSize?: number;
}
/** Options for {@link slashing}. */
export interface SlashingOptions {
    coreColor?: ColorInput;
    haloColor?: ColorInput;
    /** Strikes per second. Default 2.2. */
    strikeRate?: number;
    singleWeight?: number;
    xWeight?: number;
    zWeight?: number;
    slashLifetime?: number;
    xStrokeDelay?: number;
    zStrokeDelay?: number;
    strikeSize?: number;
    strikeSizeVariance?: number;
    singleLength?: number;
    singleLengthVariance?: number;
    coreRadius?: number;
    haloRadius?: number;
    tubeSegments?: number;
    radialSegments?: number;
    centerJitter?: number;
}

/** Settled: pulse an emissive colour across the die's materials. */
export declare function glow(options?: GlowOptions): EffectSpec<'die'>;
/** Settled: scale the die's mesh up and back. */
export declare function scalePulse(options?: ScalePulseOptions): EffectSpec<'die'>;
/** Settled: an expanding, fading torus under the die. */
export declare function haloRing(options?: HaloRingOptions): EffectSpec<'die'>;
/** Settled: a decaying camera shake (once per batch). */
export declare function screenShake(options?: ScreenShakeOptions): EffectSpec<'once'>;
/** Settled: pan and zoom the camera onto the die, hold, return (once per batch). */
export declare function slowMoZoom(options?: SlowMoZoomOptions): EffectSpec<'once'>;
/** Settled: a burst of glowing sparks. */
export declare function particleBurst(options?: ParticleBurstOptions): EffectSpec<'die'>;
/** Settled: rotating confetti rectangles. */
export declare function confetti(options?: ConfettiOptions): EffectSpec<'die'>;
/** Roll-time: flame particles while the die moves. */
export declare function fire(options?: FireOptions): EffectSpec<'die'>;
/** Roll-time: a fading particle trail behind the die. */
export declare function trail(options?: TrailOptions): EffectSpec<'die'>;
/** Roll-time: red drips and splats on the floor. */
export declare function bloodSplat(options?: SplatOptions): EffectSpec<'die'>;
/** Roll-time: green drips and fizzing puddles. */
export declare function acidSplat(options?: SplatOptions): EffectSpec<'die'>;
/** Roll-time: snow crystals, mist, ice shards and frost patches. */
export declare function frost(options?: FrostOptions): EffectSpec<'die'>;
/** Roll-time: forked lightning, then arcs between nearby settled electric dice. */
export declare function electric(options?: ElectricOptions): EffectSpec<'die'>;
/** Roll-time: drifting glow orbs and expanding rings. */
export declare function psychic(options?: PsychicOptions): EffectSpec<'die'>;
/** Roll-time: dark waveforms and soul motes pulled into the die. */
export declare function necrotic(options?: NecroticOptions): EffectSpec<'die'>;
/** Roll-time: god-rays, sparkles and a floor halo. */
export declare function radiant(options?: RadiantOptions): EffectSpec<'die'>;
/** Roll-time: concussive shockwave rings and dust. */
export declare function thunder(options?: ThunderOptions): EffectSpec<'die'>;
/** Roll-time: single, X and Z sword strikes. */
export declare function slashing(options?: SlashingOptions): EffectSpec<'die'>;

/**
 * Evaluate rules against a settled batch and push the matching effects onto `roller.effects`.
 * The roller does this itself for its `effects` option.
 */
export declare function runEffectsRules(
    rules: readonly EffectRule[] | null | undefined,
    batch: Pick<DiceBatch, 'dice'>,
    batchResult: RollResult,
    roller: DiceRoller,
): void;

/** Ready-made rule sets for the `effects` option. */
export declare const presets: {
    /** Confirmation on every die, a celebration on a natural 20, a red shake on a natural 1. */
    classicCrit: EffectRule[];
    /** A per-die confirmation colour only. */
    subtle: EffectRule[];
    /** Confetti on every clean roll. */
    festive: EffectRule[];
};

/** The effects module as one object: `effects.glow(...)`, `effects.presets`, ... */
export declare const effects: {
    glow: typeof glow;
    scalePulse: typeof scalePulse;
    haloRing: typeof haloRing;
    screenShake: typeof screenShake;
    slowMoZoom: typeof slowMoZoom;
    particleBurst: typeof particleBurst;
    confetti: typeof confetti;
    fire: typeof fire;
    trail: typeof trail;
    bloodSplat: typeof bloodSplat;
    acidSplat: typeof acidSplat;
    frost: typeof frost;
    electric: typeof electric;
    psychic: typeof psychic;
    necrotic: typeof necrotic;
    radiant: typeof radiant;
    thunder: typeof thunder;
    slashing: typeof slashing;
    runEffectsRules: typeof runEffectsRules;
    presets: typeof presets;
};

// ---------------------------------------------------------------------------------------------
// Dice designs (sets): definitions
// ---------------------------------------------------------------------------------------------

/** A design's family; it sets the body's material defaults. */
export type DiceSetFamily = 'gem' | 'glass' | 'metal' | 'textured';
/** Metal presets for edges, inlay numerals, decoration layers and emblems. */
export type MetalName = 'gold' | 'silver' | 'bronze' | 'iron';
/** How numerals are painted. */
export type NumeralStyle = 'flat' | 'engraved' | 'inlay' | 'glow';
/** Procedural body patterns. */
export type PatternKind = 'noise' | 'marble' | 'veins' | 'scales' | 'pour' | 'circuit' | 'felt';
/** Face shapes decoration art is drawn for: d8/d20, d4, d6, d10/d100, d12. */
export type DecorShape = 'tri' | 'triCorners' | 'square' | 'kite' | 'pent';

/** A glow: `#rrggbb` colour and intensity 0 to 4 (default 1). */
export interface GlowSpec {
    color: string;
    intensity?: number | null;
}

/** Fields every pattern takes. */
export interface PatternCommon {
    /** 1 to 12. Default 3. */
    scale?: number | null;
    /** Seed the pattern by face value so no two faces match. Default false. */
    perFace?: boolean | null;
}
/** `noise`, `marble`, `veins` or `scales`: the body colour blended toward `color2`. */
export interface ScalarPattern extends PatternCommon {
    kind: 'noise' | 'marble' | 'veins' | 'scales';
    /** `#rrggbb`. */
    color2: string;
    /** 0 to 1. Default 0.3. */
    contrast?: number | null;
}
/** `pour`: acrylic-pour swirls through a palette. */
export interface PourPattern extends PatternCommon {
    kind: 'pour';
    /** 2 to 6 `#rrggbb` colours. */
    palette: readonly string[];
    /** 0 to 8. Default 4. */
    warp?: number | null;
    /** Thin bright veins between the colours; width 0.005 to 0.1 (default 0.02). */
    lacing?: { color: string; width?: number | null } | null;
    color2?: string | null;
    contrast?: number | null;
}
/** `circuit`: traces and pads on a lattice; the traces are the glow mask for `body.emissive`. */
export interface CircuitPattern extends PatternCommon {
    kind: 'circuit';
    /** Trace colour, `#rrggbb`. */
    color2: string;
    /** 5 to 120. Default 40. */
    density?: number | null;
    /** 6 to 24. Default 12. */
    grid?: number | null;
    /** 0 to 1. Default 0.6. */
    contrast?: number | null;
}
/** `felt`: fine matte grain. */
export interface FeltPattern extends PatternCommon {
    kind: 'felt';
    /** Grain colour. Default: the body colour shaded 35 % darker. */
    color2?: string | null;
    /** 0 to 1. Default 0.3. */
    contrast?: number | null;
}
/** `body.texture`. */
export type BodyPattern = ScalarPattern | PourPattern | CircuitPattern | FeltPattern;

/** An image by URL. */
export interface ImageRef {
    src: string;
}

/** `body`: the die's material. Ranges are validated by `registerDiceSet`. */
export interface DiceSetBody {
    /** `#rrggbb` (required). */
    color: string;
    /** `#rrggbb`; default `color`. */
    depthColor?: string | null;
    /** 0 to 1; default from the family. */
    roughness?: number | null;
    /** 0 to 1; default from the family. */
    metalness?: number | null;
    /** 0 to 1; default from the family. */
    clearcoat?: number | null;
    /** 0 to 1; default from the family. */
    clearcoatRoughness?: number | null;
    glow?: GlowSpec | null;
    /** Lights the pattern's glow mask. */
    emissive?: GlowSpec | null;
    /** 0 to 1; gem and glass default to 0.85, others 0. */
    vignette?: number | null;
    /** Procedural pattern; required for the `textured` family. */
    texture?: BodyPattern | null;
    /** Albedo image in place of the pattern. `fit` 'cover' (default) or 'tile'; `scale` 0.25 to 8 for tiles. */
    image?: { src: string; fit?: 'cover' | 'tile' | null; scale?: number | null } | null;
    /** Tangent-space normal map in place of the generated relief. */
    normalImage?: ImageRef | null;
    /** 0 to 1. Default 0. */
    normalStrength?: number | null;
    /** 0 to 4. Default 1. */
    envMapIntensity?: number | null;
}

/** Numeral fields every style takes. */
export interface NumeralCommon {
    /** `#rrggbb` (required). */
    color: string;
    /** `'OpenDiceNumerals'` (default), `'OpenDiceMono'`, or any family name for the browser to resolve. */
    font?: string | null;
    /** 100 to 900. Default 700. */
    weight?: number | null;
    /** 0.5 to 2. Default 1. */
    scale?: number | null;
    /** A stroke around the glyph; width 0.02 to 0.2 (default 0.08). */
    outline?: { color: string; width?: number | null } | null;
}
/** `numeral`. `inlay` needs a `metal`; `glow` needs a `glow`. */
export type DiceSetNumeral =
    | (NumeralCommon & { style?: 'flat' | 'engraved' | null })
    | (NumeralCommon & { style: 'inlay'; metal: MetalName })
    | (NumeralCommon & { style: 'glow'; glow: GlowSpec });

/** A decoration layer's art: a built-in or registered art id, or an alpha PNG. */
export type DecorSource = { art: string; image?: null } | { image: ImageRef; art?: null };
/** A decoration layer's finish: a metal (which cannot glow) or a colour (glow 0 to 4). */
export type DecorFinish = { metal: MetalName; color?: null; glow?: 0 | null } | { color: string; metal?: null; glow?: number | null };
/**
 * One decoration layer. Built-in arts: `filigree`, `frame`, `corners`, `knotwork`, `vines`; or
 * an id passed to {@link registerDecorArt}.
 */
export type DecorLayer = DecorSource & DecorFinish & {
    /** 0 to 1. Default 0.6. */
    relief?: number | null;
    /** 0.5 to 2. Default 1. */
    scale?: number | null;
};

/**
 * A face emblem replacing a numeral. Built-in arts: `sunburst`, `star`, `crown`, `skull`; or an
 * id passed to {@link registerEmblemArt}. Without `metal` or `color` it takes the numeral colour.
 */
export type EmblemSpec = { art: string; scale?: number | null; relief?: number | null } & (
    | { metal: MetalName; color?: null }
    | { color?: string | null; metal?: null }
);

/** Die types a design can give a 3D model (the d100 keeps its procedural dice). */
export type ModelDieType = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20';

/** `[x, y, z]` in the die frame. */
export type Vec3 = readonly [x: number, y: number, z: number];
/** Quaternion `[x, y, z, w]`. */
export type Quat = readonly [x: number, y: number, z: number, w: number];

/** Places the loaded scene in the die frame: `rotation * (scale * point) + position`. */
export interface ModelTransform {
    scale?: number | null;
    position?: Vec3 | null;
    rotation?: Quat | null;
}
/** The die reads `value` when `up` (die frame) points up. */
export interface ModelFace {
    value: number;
    up: Vec3;
}
/** A number the library draws: a square decal `size` (0.05 to 2) wide, projected along `-normal`, upright towards `up`. */
export interface ModelLabel {
    value: number;
    position: Vec3;
    normal: Vec3;
    up: Vec3;
    size: number;
}
/** Label colours; font and weight come from the design. */
export interface ModelNumeral {
    color?: string | null;
    outline?: { color: string; width?: number | null } | null;
}
/** `liquid`: renders the model as a glass flask with a level draught inside. See README "Liquid". */
export interface ModelLiquid {
    /** Draught colour, `#rrggbb`. */
    color: string;
    /** Surface colour; default `color` lightened. */
    surfaceColor?: string | null;
    /** Intensity 0 to 2 (default 0.3). */
    glow?: { color: string; intensity?: number | null } | null;
    /** Filled share of the draught's volume, 0.05 to 0.95. Default 0.6. */
    level?: number | null;
    /** Share of the hull's inradius, 0.01 to 0.3. Default 0.06. */
    thickness?: number | null;
    /** Glass shell: opacity 0.05 to 0.95 (0.35), roughness 0 to 1 (0.08). */
    glass?: { color?: string | null; opacity?: number | null; roughness?: number | null } | null;
    /** Die-frame height above which the model keeps its own meshes. */
    neck?: number | null;
    /** 0 to 2. Default 1. */
    slosh?: number | null;
}
/** A design's `models` entry for one die type. See README "The `models` entry". */
export interface ModelEntry {
    /** The model file, handed to the loader as is. */
    src: string;
    transform?: ModelTransform | null;
    /** 4 to 128 points within 5 units; the physics body is their convex hull. */
    hull: readonly Vec3[];
    /** One per value of the die. */
    faces: readonly ModelFace[];
    labels?: readonly ModelLabel[] | null;
    numeral?: ModelNumeral | null;
    liquid?: ModelLiquid | null;
}

/**
 * A dice design definition, as passed to {@link registerDiceSet}. Plain JSON-safe data; every
 * field and range is validated (`src/sets/validate.js`) and an invalid one throws naming it.
 */
export interface DiceSetDefinition {
    /** Kebab-case id (`a-z`, `0-9`, single hyphens). `'classic'` is reserved. */
    id: string;
    /** Display name. */
    name: string;
    family: DiceSetFamily;
    body: DiceSetBody;
    /** Edge (chamfer) metal. Default `'none'`. */
    edge?: { metal?: MetalName | 'none' | null } | null;
    numeral: DiceSetNumeral;
    /** One layer, or 1 to 6 layers painted in order. */
    decor?: DecorLayer | readonly DecorLayer[] | null;
    /** Emblems keyed by face value; a bare string is the art id. */
    emblems?: { [faceValue: string]: string | EmblemSpec } | null;
    /** Decals keyed by die type, then face value. */
    decals?: { [T in DieType]?: { [faceValue: string]: DecalOptions } } | null;
    /** 3D models for some die types. See README "Model dice". */
    models?: { [T in ModelDieType]?: ModelEntry } | null;
    /** 1 to 3 `#rrggbb` colours for a picker. */
    swatch: readonly string[];
}

// ---------------------------------------------------------------------------------------------
// Dice designs (sets): resolved form
// ---------------------------------------------------------------------------------------------

/** A glow with its default applied. */
export interface ResolvedGlow {
    readonly color: string;
    readonly intensity: number;
}
/** A pattern with its defaults applied. */
export type ResolvedPattern =
    | { readonly kind: 'noise' | 'marble' | 'veins' | 'scales' | 'felt'; readonly scale: number; readonly perFace: boolean; readonly color2: string; readonly contrast: number }
    | { readonly kind: 'pour'; readonly scale: number; readonly perFace: boolean; readonly palette: readonly string[]; readonly warp: number; readonly lacing: { readonly color: string; readonly width: number } | null; readonly color2: string | null; readonly contrast: number }
    | { readonly kind: 'circuit'; readonly scale: number; readonly perFace: boolean; readonly color2: string; readonly density: number; readonly grid: number; readonly contrast: number };
/** `body` with every default applied. */
export interface ResolvedBody {
    readonly color: string;
    readonly depthColor: string;
    readonly roughness: number;
    readonly metalness: number;
    readonly clearcoat: number;
    readonly clearcoatRoughness: number;
    readonly glow: ResolvedGlow | null;
    readonly emissive: ResolvedGlow | null;
    readonly vignette: number;
    readonly texture: ResolvedPattern | null;
    readonly image: { readonly src: string; readonly fit: 'cover' | 'tile'; readonly scale: number } | null;
    readonly normalImage: { readonly src: string } | null;
    readonly normalStrength: number;
    readonly envMapIntensity: number;
}
/** `numeral` with every default applied. */
export interface ResolvedNumeral {
    readonly font: string;
    readonly weight: number;
    readonly color: string;
    readonly style: NumeralStyle;
    readonly metal: MetalName | null;
    readonly glow: ResolvedGlow | null;
    readonly scale: number;
    readonly outline: { readonly color: string; readonly width: number } | null;
}
/** A decoration layer in canonical form: exactly one of `art`/`image`, at most one of `metal`/`color`. */
export interface ResolvedDecorLayer {
    readonly art: string | null;
    readonly image: { readonly src: string } | null;
    readonly metal: MetalName | null;
    readonly color: string | null;
    readonly relief: number;
    readonly scale: number;
    readonly glow: number;
}
/** An emblem in canonical form. */
export interface ResolvedEmblem {
    readonly art: string;
    readonly metal: MetalName | null;
    readonly color: string | null;
    readonly scale: number;
    readonly relief: number;
}
/** A `models` entry with every default applied (directions normalised). */
export interface ResolvedModelEntry {
    readonly src: string;
    readonly transform: { readonly scale: number; readonly position: Vec3; readonly rotation: Quat };
    readonly hull: readonly Vec3[];
    readonly faces: readonly ModelFace[];
    readonly labels: readonly ModelLabel[];
    readonly numeral: { readonly color: string | null; readonly outline: { readonly color: string; readonly width: number } | null } | null;
    readonly liquid: {
        readonly color: string;
        readonly surfaceColor: string;
        readonly glow: ResolvedGlow | null;
        readonly level: number;
        readonly thickness: number;
        readonly glass: { readonly color: string; readonly opacity: number; readonly roughness: number };
        readonly neck: number | null;
        readonly slosh: number;
    } | null;
}
/** A registered design: validated, defaults applied, deeply frozen. */
export interface ResolvedDiceSet {
    readonly id: string;
    readonly name: string;
    readonly family: DiceSetFamily;
    readonly body: ResolvedBody;
    readonly edge: { readonly metal: MetalName | 'none' };
    readonly numeral: ResolvedNumeral;
    readonly decor: readonly ResolvedDecorLayer[] | null;
    readonly emblems: { readonly [faceValue: string]: ResolvedEmblem } | null;
    readonly decals: { readonly [T in DieType]?: { readonly [faceValue: string]: DecalOptions } } | null;
    readonly models: { readonly [T in ModelDieType]?: ResolvedModelEntry } | null;
    readonly swatch: readonly string[];
}
/** The built-in classic look (flat colours). Not a real recipe: it has no body, numeral or decor. */
export interface ClassicDiceSet {
    readonly id: 'classic';
    readonly name: string;
    readonly family: 'classic';
    readonly swatch: readonly string[];
}
/** What {@link getDiceSet} and {@link resolveSet} return. */
export type DiceSet = ResolvedDiceSet | ClassicDiceSet;

/** A picker-friendly summary from {@link listDiceSets}. */
export interface DiceSetSummary {
    id: string;
    name: string;
    family: DiceSetFamily | 'classic';
    swatch: string[];
}

/** Options for {@link registerDiceSet}. */
export interface RegisterDiceSetOptions {
    /** Replace a design already registered under this id (its cached textures are dropped). */
    replace?: boolean;
}

/**
 * Validate and register a design; returns its id. The library ships no designs.
 * @throws Error naming the failing field; on the reserved id `'classic'`; on an id already
 * registered unless `replace` is true.
 */
export declare function registerDiceSet(definition: DiceSetDefinition, options?: RegisterDiceSetOptions): string;
/** Remove a registered design and its cached textures. Returns whether it was registered. */
export declare function unregisterDiceSet(id: string): boolean;
/** Summaries of classic and every registered design, classic first. */
export declare function listDiceSets(): DiceSetSummary[];
/** The registered design for `id` (`'classic'` gives the classic set), or undefined. */
export declare function getDiceSet(id: string): DiceSet | undefined;
/**
 * Resolve nothing, an id or an already-resolved set to a set. An unknown id warns once and
 * falls back to classic.
 */
export declare function resolveSet(idOrSet?: string | DiceSet | null): DiceSet;
/** The id of the classic look: `'classic'`. */
export declare const CLASSIC_DICE_SET: 'classic';

/** Dispose every cached design texture. Dice on screen re-upload theirs on the next frame. */
export declare function clearDiceSetCaches(): void;

/** Options for {@link installEnvironment}. */
export interface InstallEnvironmentOptions {
    /** Builds the PMREM generator (default: `new THREE.PMREMGenerator(renderer)`). */
    generatorFactory?: (renderer: THREE.WebGLRenderer) => {
        fromScene(scene: THREE.Scene, sigma?: number): { texture: THREE.Texture };
        dispose(): void;
    };
}
/**
 * Build the reflection environment designs use and set it as `scene.environment`, once per
 * scene. Returns the texture, or null without a scene or when generation fails.
 */
export declare function installEnvironment(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene | null | undefined,
    options?: InstallEnvironmentOptions,
): THREE.Texture | null;

/** Load the embedded numeral fonts. Resolves true when all loaded, false when any could not. */
export declare function ensureNumeralFont(): Promise<boolean>;

/** Options for {@link prepareDiceSets}. */
export interface PrepareDiceSetsOptions {
    /** With `scene`, installs the reflection environment. */
    renderer?: THREE.WebGLRenderer;
    scene?: THREE.Scene;
    /** Registry to load the sets' images into (pass the same one to `createDie`). */
    decalRegistry?: DecalRegistry;
    /** Ids or definitions whose images (with `decalRegistry`) and models to load. */
    sets?: ReadonlyArray<string | DiceSetDefinition | DiceSet>;
}
/**
 * Load the numeral fonts and, with a renderer and scene, install the environment; with `sets`,
 * load their models and (with a `decalRegistry`) their images. Call before `createDie(..., { set })`
 * without a roller. Resolves whether the embedded font loaded.
 */
export declare function prepareDiceSets(options?: PrepareDiceSetsOptions): Promise<boolean>;

/**
 * One SVG path of custom art: `d` may use only the commands `M L H V C S Q T A Z` (either case)
 * and numbers. A fill path has `fill: true`; a stroke path has a positive `stroke` width.
 */
export type ArtPath =
    | { d: string; fill: true; stroke?: number | null; rule?: 'nonzero' | 'evenodd' | null }
    | { d: string; fill?: false | null; stroke: number; rule?: 'nonzero' | 'evenodd' | null };

/**
 * Register a decoration art: face shapes mapped to path lists in the unit frame. Shapes left out
 * paint nothing. Ids are kebab-case; built-in ids cannot be replaced.
 * @throws Error on an invalid id, shape or path (nothing is stored).
 */
export declare function registerDecorArt(id: string, shapes: { [S in DecorShape]?: readonly ArtPath[] }): void;
/**
 * Register a face emblem: a path list in the unit circle.
 * @throws Error on an invalid id or path (nothing is stored).
 */
export declare function registerEmblemArt(id: string, paths: readonly ArtPath[]): void;

/** The dice-set registry module as one object. */
export declare const diceSets: {
    /** `'classic'`. */
    CLASSIC: 'classic';
    /** The classic set. */
    CLASSIC_SET: ClassicDiceSet;
    registerDiceSet: typeof registerDiceSet;
    unregisterDiceSet: typeof unregisterDiceSet;
    getDiceSet: typeof getDiceSet;
    listDiceSets: typeof listDiceSets;
    resolveSet: typeof resolveSet;
};

// ---------------------------------------------------------------------------------------------
// Model dice
// ---------------------------------------------------------------------------------------------

/** What a model loader may return: a three object, or an object with a `scene` (a GLTF result). */
export type ModelLoadResult = THREE.Object3D | { scene: THREE.Object3D };
/** Loads one model file. `open-dice-dnd/gltf` provides one for .glb/.gltf. */
export type ModelLoader = (src: string) => ModelLoadResult | PromiseLike<ModelLoadResult>;

/** Options for {@link setModelLoader}. */
export interface SetModelLoaderOptions {
    /** A load taking longer than this counts as failed. Default 20000 ms. */
    timeoutMs?: number;
}
/**
 * Install the function that loads model files (the library fetches nothing itself); null removes
 * it. Loaded models stay cached.
 * @throws TypeError when `fn` is neither a function nor null.
 */
export declare function setModelLoader(fn: ModelLoader | null, options?: SetModelLoaderOptions): void;
/** Forget every loaded model and failure, so the next use loads again. */
export declare function clearModelCache(): void;

/** `['d4', 'd6', 'd8', 'd10', 'd12', 'd20']`. */
export declare const MODEL_DIE_TYPES: readonly ModelDieType[];
/** The values each model die reads (the d10 reads 0 to 9). */
export declare const MODEL_DIE_VALUES: { readonly [T in ModelDieType]: readonly number[] };

/** How fairly a die rolls, from {@link testModelDie} (and part of {@link analyzeModelDie}'s report). */
export interface ModelDieReport {
    /** Throws counted. */
    throws: number;
    /** Share of throws per value. */
    distribution: Record<number, number>;
    /** Chi-square against a fair die. */
    chiSquare: number;
    /** Largest deviation of a value's share from fair. */
    maxDeviation: number;
    /** Share of throws that rested off the chosen faces and read as the nearest one. */
    unusedShare: number;
    /** Readable warnings. */
    warnings: string[];
}
/** {@link analyzeModelDie}'s report. */
export interface AnalyzeModelDieReport extends ModelDieReport {
    /** Distinct resting faces found. */
    restingFaces: number;
    /** Share of throws resting on the chosen faces. */
    coverage: number;
}
/** A `models` entry without `src`, as {@link analyzeModelDie} produces it. */
export interface AnalyzedModel {
    transform: { scale: number; position: Vec3; rotation: Quat };
    hull: Vec3[];
    faces: ModelFace[];
    labels: ModelLabel[];
}
/** Options for {@link analyzeModelDie}. */
export interface AnalyzeModelDieOptions {
    type: ModelDieType;
    /** Default 300. */
    throws?: number;
    /** Default 1. Same model, same seed, same result. */
    seed?: number;
    /** 4 to 128. Default 48. */
    maxHullPoints?: number;
    /** Called with a fraction from 0 to 1. */
    onProgress?: ((fraction: number) => void) | null;
}
/** {@link analyzeModelDie}'s result. */
export type AnalyzeModelDieResult =
    | { ok: true; model: AnalyzedModel; report: AnalyzeModelDieReport }
    | { ok: false; reason: string };
/**
 * The model studio: turn a loaded model into a `models` entry (hull, faces, labels) by throwing
 * it with the roller's physics, and report how fairly it rolls. Add `src` before registering.
 * @throws Error when `options.type` is not a model die type.
 */
export declare function analyzeModelDie(object: THREE.Object3D, options: AnalyzeModelDieOptions): Promise<AnalyzeModelDieResult>;

/** Options for {@link testModelDie}. */
export interface TestModelDieOptions {
    type: ModelDieType;
    /** Default 5000. */
    throws?: number;
    /** Default 1. */
    seed?: number;
    onProgress?: ((fraction: number) => void) | null;
}
/**
 * Throw a saved `models` entry many times and report how fairly it rolls, reading the faces as saved.
 * @throws Error when `options.type` is not a model die type or the entry is invalid.
 */
export declare function testModelDie(model: Omit<ModelEntry, 'src'> & { src?: string }, options: TestModelDieOptions): Promise<ModelDieReport>;

/** What {@link remapModelValues} accepts: a `models` entry (or analysed model) with faces and optional labels. */
export interface RemappableModel {
    faces: readonly ModelFace[];
    labels?: readonly ModelLabel[] | null;
}
/**
 * A copy of a model entry with values renamed through `mapping` (`{ from: to }`) on faces and
 * labels together. `labels` is always an array in the copy.
 * @throws Error unless the mapping is a permutation of the faces' values.
 */
export declare function remapModelValues<M extends RemappableModel>(
    model: M,
    mapping: Readonly<Record<number, number>>,
): Omit<M, 'faces' | 'labels'> & { faces: ModelFace[]; labels: ModelLabel[] };

/** Options for {@link dieShape}. */
export interface DieShapeOptions {
    /** Edge rounding as a share of the die's radius. Default 0.06. */
    rounding?: number;
    /** A short cylinder stood on the highest point, for flasks. */
    stopper?: { radius: number; height: number } | null;
}
/**
 * The classic polyhedron of `type` at the classic size with rounded edges: a group with meshes
 * named `'body'` and, with a stopper, `'stopper'`.
 * @throws Error when `type` is not a model die type.
 */
export declare function dieShape(type: ModelDieType, options?: DieShapeOptions): THREE.Group;
/** A geometry-only GLB of every mesh under `object`, in the frame `object` sits in. */
export declare function shapeToGlb(object: THREE.Object3D): Uint8Array;
