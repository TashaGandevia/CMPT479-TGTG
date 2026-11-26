import { describe, it, expect } from 'vitest';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { state } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { effect_root, render_effect } from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { flushSync } from '../packages/svelte/src/internal/client/reactivity/batch.js';
import { CONNECTED, DERIVED } from '../packages/svelte/src/internal/client/constants.js';

describe('reconnect (via get)', () => {
	it('connects a disconnected derived and its disconnected dependency chain when read in an effect', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) * 2);

		// read outside of any effect: derived values are computed but not connected
		expect(get(d2)).toBe(4);
		expect(d2.f & DERIVED).not.toBe(0);
		expect(d2.f & CONNECTED).toBe(0);
		expect(d1.f & CONNECTED).toBe(0);

		let seen;
		const destroy = effect_root(() => {
			render_effect(() => {
				seen = get(d2);
			});
		});
		flushSync();

		expect(seen).toBe(4);
		expect(d2.f & CONNECTED).not.toBe(0);
		expect(d1.f & CONNECTED).not.toBe(0);
		expect(d1.reactions).toContain(d2);
		expect(s.reactions).toContain(d1);

		destroy();
	});

	it('does not throw and sets CONNECTED for a derived without dependencies', () => {
		const d = derived(() => 42);

		expect(get(d)).toBe(42);
		expect(d.deps).toBe(null);
		expect(d.f & CONNECTED).toBe(0);

		let seen;
		const destroy = effect_root(() => {
			render_effect(() => {
				seen = get(d);
			});
		});
		flushSync();

		expect(seen).toBe(42);
		expect(d.f & CONNECTED).not.toBe(0);

		destroy();
	});

	it('does not reconnect a dependency that is already connected, but registers the reaction on it', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) * 10);

		let first;
		let second;

		// d1 gets connected by the first effect
		const destroy1 = effect_root(() => {
			render_effect(() => {
				first = get(d1);
			});
		});
		flushSync();
		expect(first).toBe(2);
		expect(d1.f & CONNECTED).not.toBe(0);

		// d2 is read outside an effect so it stays disconnected
		expect(get(d2)).toBe(20);
		expect(d2.f & CONNECTED).toBe(0);
		expect(d1.reactions).not.toContain(d2);

		const destroy2 = effect_root(() => {
			render_effect(() => {
				second = get(d2);
			});
		});
		flushSync();

		expect(second).toBe(20);
		expect(d2.f & CONNECTED).not.toBe(0);
		expect(d1.reactions).toContain(d2);
		// d1 was already connected, so it must not have been registered on s twice
		expect(s.reactions.filter((r) => r === d1).length).toBe(1);

		destroy1();
		destroy2();
	});

	it('keeps the connected graph reactive after reconnecting', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) * 2);

		expect(get(d2)).toBe(4);

		const values = [];
		const destroy = effect_root(() => {
			render_effect(() => {
				values.push(get(d2));
			});
		});
		flushSync();
		expect(values).toEqual([4]);

		// writing to the source should propagate through the reconnected chain
		s.v = 2;
		s.wv = (s.wv ?? 0) + 1;
		for (const reaction of s.reactions ?? []) {
			expect(reaction).toBe(d1);
		}

		destroy();
	});
});
