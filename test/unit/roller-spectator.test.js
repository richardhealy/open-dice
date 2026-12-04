import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setCanvasFactories } from '../../src/sets/canvas-factory.js';
import { SoundManager } from '../../src/sound-manager.js';
import { makeRecordingCanvas } from './helpers/canvas-stub.js';
import { headlessRoller } from './helpers/roller.js';

// Spectator replay (issue #22): empty batches, wiped addDice() batches, isRolling() right
// after addDice(), the sound setters and following the container's size.

/** A roller whose frames are driven by hand: `frame()` runs one requestAnimationFrame tick 1/60 s later. */
function drivenRoller(over = {}) {
    const r = headlessRoller({ renderer: { render() {} }, isAnimating: false, lastTime: undefined, animationFrameId: null, floor: null, onRollComplete: null, onBatchSettled: null, _pendingAdds: 0, ...over });
    let queue = [];
    let t = 1000;
    vi.stubGlobal('requestAnimationFrame', (cb) => { queue.push(cb); return queue.length; });
    const frame = () => { const q = queue; queue = []; t += 1000 / 60; q.forEach((cb) => cb(t)); };
    return { r, frame };
}

/** A prediction that resolves when the test says so. */
function deferPredictions(r) {
    const calls = [];
    const real = r._predict.bind(r);
    r._predict = (config) => new Promise((resolve, reject) => calls.push({ config, go: () => real(config).then(resolve, reject) }));
    return calls;
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Track a promise's state without awaiting it. */
function watch(promise) {
    const state = { settled: false, value: undefined };
    promise.then((value) => { state.settled = true; state.value = value; });
    return state;
}

async function settle(r, frame, state, frames = 3000) {
    for (let i = 0; i < frames && !state.settled; i++) { frame(); await null; }
}

describe('spectator replay', () => {
    let restore;
    beforeEach(() => { restore = setCanvasFactories({ canvas: (size) => makeRecordingCanvas(size) }); });
    afterEach(() => { restore(); vi.unstubAllGlobals(); });

    describe('empty batches', () => {
        it('addDice([]) resolves at once with an empty result', async () => {
            const { r } = drivenRoller();
            const result = await r.addDice([]);
            expect(result).toEqual({ total: 0, variances: [], results: [] });
            expect(r.isRolling()).toBe(false);
        });

        it('roll([]) resolves with 0 and clears the table', async () => {
            const { r, frame } = drivenRoller();
            const first = watch(r.roll([{ dice: 'd6', rolled: 3 }]));
            await flush();
            await settle(r, frame, first);
            expect(r.dice.length).toBe(1);
            expect(await r.roll([])).toBe(0);
            expect(r.dice.length).toBe(0);
            expect(r.isRolling()).toBe(false);
        });

        it('an empty batch does not hold up a later addDice()', async () => {
            const { r, frame } = drivenRoller();
            await r.addDice([]);
            const added = watch(r.addDice([{ dice: 'd8', rolled: 5 }]));
            await new Promise((resolve) => setTimeout(resolve, 120));
            expect(r.dice.length).toBe(1);
            await settle(r, frame, added);
            expect(added.value.total).toBe(5);
        });

        it('an unresolved empty batch already on the table does not block addDice()', async () => {
            const { r, frame } = drivenRoller();
            // As an older build left it: a batch with no dice that nothing ever resolves.
            r.diceBatches.push({ dice: [], type: 'added', resolved: false, resolve() {} });
            const added = watch(r.addDice([{ dice: 'd4', rolled: 2 }]));
            await new Promise((resolve) => setTimeout(resolve, 120));
            expect(r.dice.length).toBe(1);
            await settle(r, frame, added);
            expect(added.value.total).toBe(2);
        });
    });

    describe('wiped addDice() batches', () => {
        const cancelled = { total: 0, variances: [], results: [], cancelled: true };

        it('resolve with cancelled: true when a roll() wipes the table', async () => {
            const { r } = drivenRoller();
            const added = watch(r.addDice([{ dice: 'd6', rolled: 4 }]));
            await flush();
            expect(r.dice.length).toBe(1);
            r.roll([{ dice: 'd20' }]);
            await flush();
            expect(added.settled).toBe(true);
            expect(added.value).toEqual(cancelled);
        });

        it('resolve with cancelled: true when reset() wipes the table', async () => {
            const { r } = drivenRoller();
            vi.stubGlobal('performance', { now: () => 0 });
            const added = watch(r.addDice([{ dice: 'd6', rolled: 4 }]));
            await flush();
            r.reset();
            await flush();
            expect(added.value).toEqual(cancelled);
        });

        it('resolve with cancelled: true when the table is wiped while the prediction runs', async () => {
            const { r } = drivenRoller();
            const calls = deferPredictions(r);
            const added = watch(r.addDice([{ dice: 'd6', rolled: 4 }]));
            await flush();
            expect(calls.length).toBe(1);
            r._clearDice();
            calls[0].go();
            await flush();
            expect(added.value).toEqual(cancelled);
            expect(r.dice.length).toBe(0);
        });

        it('resolve with cancelled: true when the roller is destroyed', async () => {
            const { r } = drivenRoller({ renderer: { render() {}, dispose() {} }, _resizeObserver: null, _boundResizeHandler: () => {} });
            vi.stubGlobal('window', { removeEventListener() {} });
            vi.stubGlobal('cancelAnimationFrame', () => {});
            const added = watch(r.addDice([{ dice: 'd6', rolled: 4 }]));
            await flush();
            r.destroy();
            await flush();
            expect(added.value).toEqual(cancelled);
        });

        it('a batch that settled keeps its result when a later roll() wipes it', async () => {
            const { r, frame } = drivenRoller();
            const added = watch(r.addDice([{ dice: 'd6', rolled: 4 }]));
            await flush();
            await settle(r, frame, added);
            r.roll([{ dice: 'd20' }]);
            await flush();
            expect(added.value.total).toBe(4);
            expect(added.value.cancelled).toBeUndefined();
        });

        it('a roll() wiped by a later roll() still never settles, as before', async () => {
            const { r } = drivenRoller();
            const first = watch(r.roll([{ dice: 'd6', rolled: 4 }]));
            await flush();
            r.roll([{ dice: 'd20' }]);
            await flush();
            await new Promise((resolve) => setTimeout(resolve, 20));
            expect(first.settled).toBe(false);
        });
    });

    describe('isRolling()', () => {
        it('is true as soon as addDice() returns', () => {
            const { r } = drivenRoller();
            r.addDice([{ dice: 'd6' }]);
            expect(r.isRolling()).toBe(true);
        });

        it('is true while addDice() waits for the dice already rolling', async () => {
            const { r } = drivenRoller();
            r.roll([{ dice: 'd6' }]);
            await flush();
            r.addDice([{ dice: 'd8' }]);
            r.diceBatches[0].resolved = true;   // the first batch settles; addDice's wait polls every 50 ms
            expect(r.isRolling()).toBe(true);
        });

        it('is false again once the added dice settle', async () => {
            const { r, frame } = drivenRoller();
            const added = watch(r.addDice([{ dice: 'd6', rolled: 1 }]));
            await settle(r, frame, added);
            await flush();
            expect(r.isRolling()).toBe(false);
        });
    });

    describe('sound settings', () => {
        it('setSoundVolume() and setSoundEnabled() change the sound while the roller runs', () => {
            const soundManager = new SoundManager({ volume: 1 });
            const { r } = drivenRoller({ soundManager });
            r.setSoundVolume(0.25);
            expect(soundManager.volume).toBe(0.25);
            r.setSoundVolume(3);
            expect(soundManager.volume).toBe(1);
            r.setSoundEnabled(false);
            expect(soundManager.enabled).toBe(false);
            r.setSoundEnabled(true);
            expect(soundManager.enabled).toBe(true);
        });
    });

    describe('container size', () => {
        function observedRoller(size) {
            let callback = null;
            const observer = { observe: vi.fn(), disconnect: vi.fn() };
            vi.stubGlobal('ResizeObserver', class { constructor(cb) { callback = cb; return observer; } });
            const container = { get clientWidth() { return size.w; }, get clientHeight() { return size.h; } };
            const { r } = drivenRoller({ container, width: size.w, height: size.h });
            r._handleResize = vi.fn();
            r._observeContainer();
            return { r, observer, fire: () => callback([]), container };
        }

        it('resizes when only the container changes size', () => {
            const size = { w: 800, h: 600 };
            const { r, observer, fire, container } = observedRoller(size);
            expect(observer.observe).toHaveBeenCalledWith(container);
            fire();   // the first report, at the size the roller already has
            expect(r._handleResize).not.toHaveBeenCalled();
            size.w = 500;
            fire();
            expect(r._handleResize).toHaveBeenCalledTimes(1);
        });

        it('ignores a container with no size (hidden), and resizes once it shows again', () => {
            const size = { w: 800, h: 600 };
            const { r, fire } = observedRoller(size);
            size.w = 0; size.h = 0;
            fire();
            expect(r._handleResize).not.toHaveBeenCalled();
            size.w = 700; size.h = 500;
            fire();
            expect(r._handleResize).toHaveBeenCalledTimes(1);
        });

        it('falls back to the window resize event alone where ResizeObserver does not exist', () => {
            vi.stubGlobal('ResizeObserver', undefined);
            const { r } = drivenRoller({ container: { clientWidth: 800, clientHeight: 600 } });
            r._observeContainer();
            expect(r._resizeObserver).toBeNull();
        });
    });
});
