import { describe, it, expect, afterEach } from 'vitest';
import * as THREE from 'three';
import { RAW, rawColor, rawMaterial } from '../../src/color.js';

// OpenDice draws without colour management, as on three r130: every colour it sets reaches the
// GPU as written, whatever the host app's THREE.ColorManagement setting.
describe('raw colours', () => {
    const enabled = THREE.ColorManagement.enabled;
    afterEach(() => { THREE.ColorManagement.enabled = enabled; });

    for (const managed of [true, false]) {
        describe(`with ColorManagement.enabled = ${managed}`, () => {
            it('a hex number is stored as written', () => {
                THREE.ColorManagement.enabled = managed;
                const c = rawColor(0x808040);
                expect(c.r).toBeCloseTo(0x80 / 255, 6);
                expect(c.g).toBeCloseTo(0x80 / 255, 6);
                expect(c.b).toBeCloseTo(0x40 / 255, 6);
            });

            it('a CSS string is stored as written', () => {
                THREE.ColorManagement.enabled = managed;
                const c = rawColor('#d4af37');
                expect(c.getHex(RAW)).toBe(0xd4af37);
                expect(c.r).toBeCloseTo(0xd4 / 255, 6);
            });

            it('rawMaterial sets every colour parameter as written and keeps the rest', () => {
                THREE.ColorManagement.enabled = managed;
                const m = rawMaterial(THREE.MeshPhysicalMaterial, { color: 0x336699, emissive: '#102030', sheenColor: 0x808080, roughness: 0.3 });
                expect(m.color.getHex(RAW)).toBe(0x336699);
                expect(m.color.g).toBeCloseTo(0x66 / 255, 6);
                expect(m.emissive.getHex(RAW)).toBe(0x102030);
                expect(m.sheenColor.r).toBeCloseTo(0x80 / 255, 6);
                expect(m.roughness).toBe(0.3);
            });
        });
    }

    it('a Color is copied as it is', () => {
        const source = new THREE.Color().setRGB(0.1, 0.2, 0.3);
        const c = rawColor(source);
        expect(c).not.toBe(source);
        expect([c.r, c.g, c.b]).toEqual([0.1, 0.2, 0.3]);
    });

    it('sets a target Color when given one', () => {
        const target = new THREE.Color();
        expect(rawColor(0xff0000, target)).toBe(target);
        expect(target.getHex(RAW)).toBe(0xff0000);
    });

    it('leaves out colour parameters that are not given, and does not change the params object', () => {
        const params = { color: 0x123456, opacity: 0.5 };
        const m = rawMaterial(THREE.MeshBasicMaterial, params);
        expect(params.color).toBe(0x123456);
        expect(m.opacity).toBe(0.5);
        expect(m.color.getHex(RAW)).toBe(0x123456);
    });

    it('rejects a value that is not a colour', () => {
        expect(() => rawColor({})).toThrow(/not a colour/);
    });
});
