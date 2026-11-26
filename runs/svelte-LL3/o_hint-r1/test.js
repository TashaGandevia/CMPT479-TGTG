import { describe, it, expect } from 'vitest';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { state, set } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { effect_root, render_effect } from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { flushSync } from '../packages/svelte/src/internal/client/reactivity/batch.js';
import { CONNECTED } from '../packages/svelte/src/internal/client/constants.js';

describe('reconnect (via get)', () => {
	it('connects a previously computed, disconnected derived when read inside an effect', () => {
		const s = state(1);
		const d = derived(() => get(s) * 2);

		// read outside any effect: derived is not connected
		expect(get(d)).toBe(2);
		expect((d.f & CONNECTED) === 0).toBe(true);
		expect((s.reactions ?? []).includes(d)).toBe(false);

		const seen = [];
		const destroy = effect_root(() => {
			render_effect(() => {
				seen.push(get(d));
			});
		});

		expect(seen).toEqual([2]);
		expect((d.f & CONNECTED) !== 0).toBe(true);
		expect(s.reactions.includes(d)).toBe(true);

		// reactivity continues to work through the reconnected derived
		set(s, 5);
		flushSync();
		expect(seen).toEqual([2, 10]);

		destroy();
	});

	it('recursively reconnects disconnected derived dependencies', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) * 10);

		expect(get(d2)).toBe(20);
		expect((d1.f & CONNECTED) === 0).toBe(true);
		expect((d2.f & CONNECTED) === 0).toBe(true);

		const seen = [];
		const destroy = effect_root(() => {
			render_effect(() => {
				seen.push(get(d2));
			});
		});

		expect(seen).toEqual([20]);
		expect((d2.f & CONNECTED) !== 0).toBe(true);
		expect((d1.f & CONNECTED) !== 0).toBe(true);
		expect(d1.reactions.includes(d2)).toBe(true);
		expect(s.reactions.includes(d1)).toBe(true);

		set(s, 2);
		flushSync();
		expect(seen).toEqual([20, 30]);

		destroy();
	});

	it('does not re-register on dependencies that are already connected', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) * 10);

		// compute d2 (and d1) while disconnected
		expect(get(d2)).toBe(20);

		const seenA = [];
		const seenB = [];
		const destroy = effect_root(() => {
			// connects d1 only
			render_effect(() => {
				seenA.push(get(d1));
			});
			// reconnects d2; d1 is already connected so must not be reconnected again
			render_effect(() => {
				seenB.push(get(d2));
			});
		});

		expect(seenA).toEqual([2]);
		expect(seenB).toEqual([20]);
		expect((d1.f & CONNECTED) !== 0).toBe(true);
		expect((d2.f & CONNECTED) !== 0).toBe(true);
		expect(d1.reactions.filter((r) => r === d2).length).toBe(1);

		set(s, 3);
		flushSync();
		expect(seenA).toEqual([2, 4]);
		expect(seenB).toEqual([20, 40]);

		destroy();
	});
});
