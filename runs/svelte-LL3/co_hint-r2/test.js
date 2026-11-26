import { describe, it, expect } from 'vitest';
import { get, set_active_reaction, set_active_effect } from '../packages/svelte/src/internal/client/runtime.js';
import { state, set } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { render_effect, effect_root } from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { flushSync } from '../packages/svelte/src/internal/client/reactivity/batch.js';
import { CONNECTED } from '../packages/svelte/src/internal/client/constants.js';

describe('reconnect (via get)', () => {
	it('reconnects a disconnected derived chain when read inside an effect', () => {
		const s = state(1);
		const d1 = derived(() => get(s) * 2);
		const d2 = derived(() => get(d1) + 1);

		// read outside any reaction: derived chain is computed but not connected
		expect(get(d2)).toBe(3);
		expect(d2.f & CONNECTED).toBe(0);
		expect(d1.f & CONNECTED).toBe(0);
		expect(s.reactions === null || !s.reactions.includes(d1)).toBe(true);

		const seen = [];
		const destroy = effect_root(() => {
			render_effect(() => {
				seen.push(get(d2));
			});
		});

		expect(seen[0]).toBe(3);

		// the whole chain is now connected
		expect(d2.f & CONNECTED).not.toBe(0);
		expect(d1.f & CONNECTED).not.toBe(0);
		expect(s.reactions).not.toBe(null);
		expect(s.reactions.includes(d1)).toBe(true);
		expect(d1.reactions).not.toBe(null);
		expect(d1.reactions.includes(d2)).toBe(true);
		expect(d2.reactions).not.toBe(null);

		// and updates propagate through the reconnected chain
		set(s, 5);
		flushSync();
		expect(seen[seen.length - 1]).toBe(11);

		destroy();
	});

	it('does not duplicate reactions on a dependency that is already connected', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) + 1);

		// make d1 connected through an effect first
		const seen = [];
		const destroy = effect_root(() => {
			render_effect(() => {
				seen.push(get(d1));
			});
		});
		expect(d1.f & CONNECTED).not.toBe(0);

		// d2 computed outside any reaction: disconnected
		expect(get(d2)).toBe(3);
		expect(d2.f & CONNECTED).toBe(0);

		const seen2 = [];
		const destroy2 = effect_root(() => {
			render_effect(() => {
				seen2.push(get(d2));
			});
		});

		expect(d2.f & CONNECTED).not.toBe(0);
		expect(d1.reactions.filter((r) => r === d2).length).toBe(1);
		expect(s.reactions.filter((r) => r === d1).length).toBe(1);

		set(s, 10);
		flushSync();
		expect(seen[seen.length - 1]).toBe(11);
		expect(seen2[seen2.length - 1]).toBe(12);

		destroy();
		destroy2();
	});

	it('connects a derived without dependencies when read in an effect', () => {
		const d = derived(() => 42);
		expect(get(d)).toBe(42);

		const seen = [];
		const destroy = effect_root(() => {
			render_effect(() => {
				seen.push(get(d));
			});
		});

		expect(seen).toEqual([42]);
		expect(d.deps === null || d.deps.length === 0).toBe(true);
		destroy();
	});

	it('does not connect a derived when read outside of any reaction', () => {
		set_active_reaction(null);
		set_active_effect(null);
		const s = state(1);
		const d = derived(() => get(s));
		expect(get(d)).toBe(1);
		expect(d.f & CONNECTED).toBe(0);
		expect(s.reactions === null || s.reactions.length === 0).toBe(true);
	});
});
