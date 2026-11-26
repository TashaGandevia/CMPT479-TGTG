import { describe, it, expect } from 'vitest';
import { get, set_active_reaction, set_active_effect } from '../packages/svelte/src/internal/client/runtime.js';
import { state } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { render_effect, effect_root } from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { flushSync } from '../packages/svelte/src/internal/client/reactivity/batch.js';
import { CONNECTED } from '../packages/svelte/src/internal/client/constants.js';

describe('reconnect (via get)', () => {
	it('reconnects an unconnected, clean derived to its dependencies when read in an effect', () => {
		set_active_reaction(null);
		set_active_effect(null);

		const s = state(1);
		const d = derived(() => get(s) * 2);

		// read outside any reaction: computed, but not connected
		expect(get(d)).toBe(2);
		expect(d.f & CONNECTED).toBe(0);
		expect((s.reactions ?? []).includes(d)).toBe(false);

		let seen;
		const destroy = effect_root(() => {
			render_effect(() => {
				seen = get(d);
			});
		});
		flushSync();

		expect(seen).toBe(2);
		expect(d.f & CONNECTED).not.toBe(0);
		expect(s.reactions).not.toBeNull();
		expect(s.reactions.includes(d)).toBe(true);

		destroy();
	});

	it('recursively reconnects unconnected derived dependencies', () => {
		set_active_reaction(null);
		set_active_effect(null);

		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) + 1);

		expect(get(d2)).toBe(3);
		expect(d1.f & CONNECTED).toBe(0);
		expect(d2.f & CONNECTED).toBe(0);
		expect((s.reactions ?? []).includes(d1)).toBe(false);
		expect((d1.reactions ?? []).includes(d2)).toBe(false);

		let seen;
		const destroy = effect_root(() => {
			render_effect(() => {
				seen = get(d2);
			});
		});
		flushSync();

		expect(seen).toBe(3);
		expect(d2.f & CONNECTED).not.toBe(0);
		expect(d1.f & CONNECTED).not.toBe(0);
		expect(d1.reactions.includes(d2)).toBe(true);
		expect(s.reactions.includes(d1)).toBe(true);

		destroy();
	});

	it('handles a derived with no dependencies', () => {
		set_active_reaction(null);
		set_active_effect(null);

		const d = derived(() => 42);
		expect(get(d)).toBe(42);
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

	it('keeps the reconnected derived reactive to source changes', () => {
		set_active_reaction(null);
		set_active_effect(null);

		const s = state(1);
		const d = derived(() => get(s) * 10);
		expect(get(d)).toBe(10);

		const seen = [];
		const destroy = effect_root(() => {
			render_effect(() => {
				seen.push(get(d));
			});
		});
		flushSync();
		expect(seen).toEqual([10]);

		// write via the internal set through importing lazily to avoid unused import noise
		return import('../packages/svelte/src/internal/client/reactivity/sources.js').then(({ set }) => {
			set(s, 2);
			flushSync();
			expect(seen[seen.length - 1]).toBe(20);
			destroy();
		});
	});
});
