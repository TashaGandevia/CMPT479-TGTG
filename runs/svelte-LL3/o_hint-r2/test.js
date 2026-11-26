import { describe, it, expect } from 'vitest';
import { get, active_reaction } from '../packages/svelte/src/internal/client/runtime.js';
import { state, set } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { effect_root, render_effect } from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { flushSync } from '../packages/svelte/src/internal/client/reactivity/batch.js';
import { CONNECTED } from '../packages/svelte/src/internal/client/constants.js';

const connected = (s) => (s.f & CONNECTED) !== 0;
const count = (arr, item) => (arr ?? []).filter((x) => x === item).length;

describe('reconnect (via get)', () => {
	it('connects a disconnected derived chain when read inside an effect', () => {
		const s = state(1);
		const d1 = derived(() => get(s));
		const d2 = derived(() => get(d1) + 1);

		// read outside of any reaction: nothing gets connected
		expect(get(d2)).toBe(2);
		expect(connected(d2)).toBe(false);
		expect(connected(d1)).toBe(false);
		expect(count(s.reactions, d1)).toBe(0);

		let seen;
		const teardown = effect_root(() => {
			render_effect(() => {
				seen = get(d2);
			});
		});

		expect(seen).toBe(2);
		expect(connected(d2)).toBe(true);
		expect(connected(d1)).toBe(true);
		expect(count(s.reactions, d1)).toBe(1);
		expect(count(d1.reactions, d2)).toBe(1);

		teardown();
	});

	it('connected chain propagates updates to the effect', () => {
		const s = state(1);
		const d1 = derived(() => get(s));
		const d2 = derived(() => get(d1) * 10);
		get(d2);

		const seen = [];
		const teardown = effect_root(() => {
			render_effect(() => {
				seen.push(get(d2));
			});
		});

		expect(seen).toEqual([10]);
		set(s, 2);
		flushSync();
		expect(seen).toEqual([10, 20]);

		teardown();
	});

	it('does not duplicate reactions for shared (diamond) dependencies', () => {
		const s = state(1);
		const d1 = derived(() => get(s));
		const d2a = derived(() => get(d1) + 1);
		const d2b = derived(() => get(d1) + 2);
		const d3 = derived(() => get(d2a) + get(d2b));

		expect(get(d3)).toBe(5);
		expect(connected(d1)).toBe(false);

		let seen;
		const teardown = effect_root(() => {
			render_effect(() => {
				seen = get(d3);
			});
		});

		expect(seen).toBe(5);
		for (const d of [d1, d2a, d2b, d3]) expect(connected(d)).toBe(true);
		expect(count(d1.reactions, d2a)).toBe(1);
		expect(count(d1.reactions, d2b)).toBe(1);
		expect(count(d2a.reactions, d3)).toBe(1);
		expect(count(d2b.reactions, d3)).toBe(1);
		expect(count(s.reactions, d1)).toBe(1);

		teardown();
	});

	it('handles a derived with no dependencies', () => {
		const d = derived(() => 42);
		let seen;
		const teardown = effect_root(() => {
			render_effect(() => {
				seen = get(d);
			});
		});
		expect(seen).toBe(42);
		expect(connected(d)).toBe(true);
		teardown();
	});

	it('reconnects again after the previous effect was destroyed', () => {
		const s = state(1);
		const d1 = derived(() => get(s));
		const d2 = derived(() => get(d1) + 1);

		const teardown1 = effect_root(() => {
			render_effect(() => {
				get(d2);
			});
		});
		expect(connected(d2)).toBe(true);
		teardown1();
		flushSync();
		expect(connected(d2)).toBe(false);
		expect(connected(d1)).toBe(false);
		expect(count(s.reactions, d1)).toBe(0);

		let seen;
		const teardown2 = effect_root(() => {
			render_effect(() => {
				seen = get(d2);
			});
		});
		expect(seen).toBe(2);
		expect(connected(d2)).toBe(true);
		expect(connected(d1)).toBe(true);
		expect(count(s.reactions, d1)).toBe(1);
		expect(count(d1.reactions, d2)).toBe(1);

		set(s, 5);
		flushSync();
		expect(seen).toBe(6);

		teardown2();
	});

	it('does not connect when read outside an effect', () => {
		const s = state(1);
		const d = derived(() => get(s));
		expect(active_reaction).toBe(null);
		expect(get(d)).toBe(1);
		expect(connected(d)).toBe(false);
	});
});
