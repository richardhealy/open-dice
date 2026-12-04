import * as THREE from 'three';

/**
 * OpenDice draws without colour management, as it did on three r130: colours and textures go
 * to the GPU as they are written, lighting works on those values, and the canvas shows the
 * result unconverted (the renderer's output colour space is linear, see renderer-options.js).
 *
 * Since r152, three converts a colour given as a hex number or CSS string from sRGB to its
 * linear working space whenever `THREE.ColorManagement.enabled` is true (the default, and a
 * global the host app may change). Every colour OpenDice sets goes through these helpers, so
 * it reaches the GPU as written whatever that setting: the dice look as they did on r130.
 *
 * A custom effect that builds its own materials can use them too: `rawColor(0xff8800)`, or
 * `rawMaterial(THREE.SpriteMaterial, { color: 0xff8800, ... })`.
 */
export const RAW = THREE.LinearSRGBColorSpace;

/** Material parameters that hold a colour. */
const COLOR_KEYS = ['color', 'emissive', 'specular', 'specularColor', 'sheenColor', 'attenuationColor'];

/**
 * A THREE.Color holding `value` unconverted: a hex number, a CSS colour string, or another
 * Color (copied as it is). With `target`, sets that Color instead of making one.
 * @param {number|string|THREE.Color} value
 * @param {THREE.Color} [target]
 * @returns {THREE.Color}
 */
export function rawColor(value, target = new THREE.Color()) {
    if (value && value.isColor) return target.copy(value);
    if (typeof value === 'number') return target.setHex(value, RAW);
    if (typeof value === 'string') return target.setStyle(value, RAW);
    if (value == null) return target;
    throw new TypeError(`open-dice-dnd: not a colour: ${value}`);
}

/**
 * `new Material(params)` with every colour parameter set unconverted (see rawColor).
 * @template {THREE.Material} M
 * @param {new (params?: object) => M} Material - A three material class.
 * @param {object} [params]
 * @returns {M}
 */
export function rawMaterial(Material, params = {}) {
    const raw = { ...params };
    for (const key of COLOR_KEYS) {
        if (raw[key] != null) raw[key] = rawColor(raw[key]);
    }
    return new Material(raw);
}
