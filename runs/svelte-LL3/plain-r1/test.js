import { describe, it, expect } from 'vitest';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { state, set } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { effect_root, render_effect } from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { flushSync } from '../packages/svelte/src/internal/client/reactivity/batch.js';
import { CONNECTED } from '../packages/svelte/src/internal/client/constants.js';

describe('reconnect (via get)', () => {
	it('reconnects an unconnected derived to its dependencies when read in a reaction', () => {
		const s = state(1);
		const d = derived(() => get(s) * 2);

		// read outside any reaction: computes but does not connect
		expect(get(d)).toBe(2);
		expect((d.f & CONNECTED) === 0).toBe(true);
		expect((s.reactions ?? []).includes(d)).toBe(false);

		let seen;
		const destroy = effect_root(() => {
			render_effect(() => {
				seen = get(d);
			});
		});

		expect(seen).toBe(2);
		expect((d.f & CONNECTED) !== 0).toBe(true);
		expect(s.reactions).not.toBeNull();
		expect(s.reactions.includes(d)).toBe(true);

		destroy();
	});

	it('recursively reconnects nested unconnected deriveds', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) * 10);

		expect(get(d2)).toBe(20);
		expect((d1.f & CONNECTED) === 0).toBe(true);
		expect((d2.f & CONNECTED) === 0).toBe(true);

		let seen;
		const destroy = effect_root(() => {
			render_effect(() => {
				seen = get(d2);
			});
		});

		expect(seen).toBe(20);
		expect((d2.f & CONNECTED) !== 0).toBe(true);
		expect((d1.f & CONNECTED) !== 0).toBe(true);
		expect(d1.reactions.includes(d2)).toBe(true);
		expect(s.reactions.includes(d1)).toBe(true);

		destroy();
	});

	it('propagates updates through reconnected deriveds', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) * 10);

		get(d2);

		const values = [];
		const destroy = effect_root(() => {
			render_effect(() => {
				values.push(get(d2));
			});
		});

		expect(values).toEqual([20]);

		set(s, 2);
		flushSync();
		expect(values).toEqual([20, 30]);

		set(s, 5);
		flushSync();
		expect(values).toEqual([20, 30, 60]);

		destroy();
	});

	it('handles a derived without dependencies', () => {
		const d = derived(() => 5);
		expect(get(d)).toBe(5);

		let seen;
		const destroy = effect_root(() => {
			render_effect(() => {
				seen = get(d);
			});
		});

		expect(seen).toBe(5);
		expect((d.f & CONNECTED) !== 0).toBe(true);

		destroy();
	});

	it('does not connect a derived when read outside of a reaction', () => {
		const s = state(3);
		const d = derived(() => get(s));

		expect(get(d)).toBe(3);
		expect(get(d)).toBe(3);
		expect((d.f & CONNECTED) === 0).toBe(true);
		expect((s.reactions ?? []).includes(d)).toBe(false);
	});
});
