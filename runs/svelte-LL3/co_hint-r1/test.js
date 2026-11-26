import { describe, it, expect } from 'vitest';
import { get, flushSync } from '../packages/svelte/src/internal/client/runtime.js';
import { state, set } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { effect_root, render_effect } from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { CONNECTED, DERIVED } from '../packages/svelte/src/internal/client/constants.js';

function count(arr, item) {
	return (arr ?? []).filter((x) => x === item).length;
}

describe('reconnect (via get)', () => {
	it('connects a disconnected derived to its dependencies when read inside an effect', () => {
		const s = state(1);
		const d = derived(() => get(s) * 2);

		// read outside of any reaction: computes, but is not connected
		expect(get(d)).toBe(2);
		expect(d.f & CONNECTED).toBe(0);
		expect(count(s.reactions, d)).toBe(0);

		let seen;
		const destroy = effect_root(() => {
			render_effect(() => {
				seen = get(d);
			});
		});

		expect(seen).toBe(2);
		expect(d.f & CONNECTED).not.toBe(0);
		expect(count(s.reactions, d)).toBe(1);

		destroy();
	});

	it('recursively reconnects disconnected derived dependencies', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) * 10);

		expect(get(d2)).toBe(20);
		expect(d1.f & CONNECTED).toBe(0);
		expect(d2.f & CONNECTED).toBe(0);
		expect(count(s.reactions, d1)).toBe(0);
		expect(count(d1.reactions, d2)).toBe(0);

		let seen;
		const destroy = effect_root(() => {
			render_effect(() => {
				seen = get(d2);
			});
		});

		expect(seen).toBe(20);
		expect((d1.f & DERIVED) !== 0).toBe(true);
		expect(d1.f & CONNECTED).not.toBe(0);
		expect(d2.f & CONNECTED).not.toBe(0);
		expect(count(s.reactions, d1)).toBe(1);
		expect(count(d1.reactions, d2)).toBe(1);
		expect(count(d2.reactions, d2)).toBe(0);

		destroy();
	});

	it('reconnected derived propagates updates to the effect', () => {
		const s = state(1);
		const d = derived(() => get(s) * 2);
		get(d);

		const values = [];
		const destroy = effect_root(() => {
			render_effect(() => {
				values.push(get(d));
			});
		});

		expect(values).toEqual([2]);

		set(s, 5);
		flushSync();

		expect(values).toEqual([2, 10]);

		destroy();
	});

	it('handles a derived without dependencies', () => {
		const d = derived(() => 42);
		expect(get(d)).toBe(42);

		let seen;
		const destroy = effect_root(() => {
			render_effect(() => {
				seen = get(d);
			});
		});

		expect(seen).toBe(42);
		expect(d.deps).toBe(null);

		destroy();
	});

	it('does not add duplicate reactions when an already connected derived is read again', () => {
		const s = state(1);
		const d = derived(() => get(s) + 1);

		const destroy = effect_root(() => {
			render_effect(() => {
				get(d);
				get(d);
			});
		});

		expect(d.f & CONNECTED).not.toBe(0);
		expect(count(s.reactions, d)).toBe(1);

		destroy();
	});
});
