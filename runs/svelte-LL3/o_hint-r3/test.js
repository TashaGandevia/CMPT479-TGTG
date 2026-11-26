import { describe, it, expect } from 'vitest';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { state, set } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { effect_root, render_effect } from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { flushSync } from '../packages/svelte/src/internal/client/reactivity/batch.js';
import { CONNECTED } from '../packages/svelte/src/internal/client/constants.js';

function run_in_effect(fn) {
	const cleanup = effect_root(() => {
		render_effect(() => {
			fn();
		});
	});
	return cleanup;
}

describe('reconnect (via get)', () => {
	it('reads of an unconnected derived outside of an effect do not register reactions', () => {
		const s = state(1);
		const d = derived(() => get(s) * 2);

		expect(get(d)).toBe(2);
		expect((d.f & CONNECTED) === 0).toBe(true);
		expect(s.reactions === null || !s.reactions.includes(d)).toBe(true);
	});

	it('reconnects a previously computed, disconnected derived when read in an effect', () => {
		const s = state(1);
		const d = derived(() => get(s) * 2);

		// compute outside of any effect -> not connected
		get(d);
		expect(s.reactions === null || !s.reactions.includes(d)).toBe(true);

		let seen;
		const cleanup = run_in_effect(() => {
			seen = get(d);
		});

		expect(seen).toBe(2);
		expect((d.f & CONNECTED) !== 0).toBe(true);
		expect(s.reactions).not.toBeNull();
		expect(s.reactions.includes(d)).toBe(true);

		if (typeof cleanup === 'function') cleanup();
	});

	it('recursively reconnects nested disconnected deriveds', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) * 10);

		expect(get(d2)).toBe(20);
		expect((d1.f & CONNECTED) === 0).toBe(true);
		expect((d2.f & CONNECTED) === 0).toBe(true);

		let seen;
		const cleanup = run_in_effect(() => {
			seen = get(d2);
		});

		expect(seen).toBe(20);
		expect((d2.f & CONNECTED) !== 0).toBe(true);
		expect((d1.f & CONNECTED) !== 0).toBe(true);
		expect(d1.reactions.includes(d2)).toBe(true);
		expect(s.reactions.includes(d1)).toBe(true);

		if (typeof cleanup === 'function') cleanup();
	});

	it('does not add duplicate reactions to already-connected dependencies', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) * 10);

		let seen;
		const cleanup = run_in_effect(() => {
			// d1 gets connected first by this read
			get(d1);
			seen = get(d2);
		});

		expect(seen).toBe(20);
		expect((d1.f & CONNECTED) !== 0).toBe(true);
		expect(s.reactions.filter((r) => r === d1).length).toBe(1);
		expect(d1.reactions.filter((r) => r === d2).length).toBe(1);

		if (typeof cleanup === 'function') cleanup();
	});

	it('a derived without dependencies is simply marked connected', () => {
		const d = derived(() => 42);
		expect(get(d)).toBe(42);

		let seen;
		const cleanup = run_in_effect(() => {
			seen = get(d);
		});

		expect(seen).toBe(42);
		expect(d.deps === null || d.deps.length === 0).toBe(true);

		if (typeof cleanup === 'function') cleanup();
	});

	it('updates propagate to the effect after reconnection', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) * 10);

		// compute while disconnected
		get(d2);

		const log = [];
		const cleanup = run_in_effect(() => {
			log.push(get(d2));
		});

		expect(log).toEqual([20]);

		set(s, 2);
		flushSync();

		expect(log).toEqual([20, 30]);

		if (typeof cleanup === 'function') cleanup();
	});
});
