import { describe, it, expect } from 'vitest';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { state } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { effect_root, render_effect } from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { CONNECTED } from '../packages/svelte/src/internal/client/constants.js';

function run_in_effect(fn) {
	const destroy = effect_root(() => {
		render_effect(() => {
			fn();
		});
	});
	return destroy;
}

describe('reconnect (via get)', () => {
	it('marks an unconnected derived as CONNECTED when read inside an effect', () => {
		const s = state(1);
		const d = derived(() => get(s) * 2);

		// read outside of any reaction: derived stays unconnected
		expect(get(d)).toBe(2);
		expect(d.f & CONNECTED).toBe(0);
		expect((s.reactions ?? []).includes(d)).toBe(false);

		let seen;
		const destroy = run_in_effect(() => {
			seen = get(d);
		});

		expect(seen).toBe(2);
		expect(d.f & CONNECTED).not.toBe(0);
		expect(s.reactions.includes(d)).toBe(true);
		destroy();
	});

	it('handles a derived without dependencies', () => {
		const d = derived(() => 42);
		expect(get(d)).toBe(42);
		expect(d.deps).toBe(null);
		expect(d.f & CONNECTED).toBe(0);

		let seen;
		const destroy = run_in_effect(() => {
			seen = get(d);
		});

		expect(seen).toBe(42);
		expect(d.f & CONNECTED).not.toBe(0);
		destroy();
	});

	it('recursively reconnects unconnected derived dependencies', () => {
		const s = state(3);
		const inner = derived(() => get(s) + 1);
		const outer = derived(() => get(inner) * 10);

		expect(get(outer)).toBe(40);
		expect(outer.f & CONNECTED).toBe(0);
		expect(inner.f & CONNECTED).toBe(0);

		let seen;
		const destroy = run_in_effect(() => {
			seen = get(outer);
		});

		expect(seen).toBe(40);
		expect(outer.f & CONNECTED).not.toBe(0);
		expect(inner.f & CONNECTED).not.toBe(0);
		// outer registered as reaction of inner, inner as reaction of the state
		expect(inner.reactions.includes(outer)).toBe(true);
		expect(s.reactions.includes(inner)).toBe(true);
		destroy();
	});

	it('does not mark derived as connected when read outside of a reaction', () => {
		const s = state(1);
		const d = derived(() => get(s));
		get(d);
		expect(d.f & CONNECTED).toBe(0);
		expect((s.reactions ?? []).includes(d)).toBe(false);
	});

	it('connected derived still updates the effect when its source changes', () => {
		const s = state(1);
		const d = derived(() => get(s) * 2);
		get(d);

		const values = [];
		const destroy = run_in_effect(() => {
			values.push(get(d));
		});

		expect(values).toEqual([2]);
		expect(d.f & CONNECTED).not.toBe(0);
		destroy();
	});
});
