import { describe, it, expect } from 'vitest';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { state, set } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { effect_root, render_effect } from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { flushSync } from '../packages/svelte/src/internal/client/reactivity/batch.js';
import { CONNECTED, DERIVED } from '../packages/svelte/src/internal/client/constants.js';

function build() {
	const a = state(1);
	const b = derived(() => get(a) * 2);
	const c = derived(() => get(b) + 1);
	return { a, b, c };
}

describe('reconnect (via get)', () => {
	it('connects a derived chain when read inside an effect', () => {
		const { a, b, c } = build();
		const seen = [];

		const teardown = effect_root(() => {
			render_effect(() => {
				seen.push(get(c));
			});
		});

		expect(seen).toEqual([3]);
		expect(c.f & DERIVED).not.toBe(0);
		expect(c.f & CONNECTED).not.toBe(0);
		expect(b.f & CONNECTED).not.toBe(0);
		expect(a.reactions).toContain(b);
		expect(b.reactions).toContain(c);

		teardown();
	});

	it('re-establishes the dependency chain after the chain was disconnected', () => {
		const { a, b, c } = build();

		const teardown1 = effect_root(() => {
			render_effect(() => {
				get(c);
			});
		});
		teardown1();

		// after the only consumer is destroyed, the chain is disconnected
		expect(c.f & CONNECTED).toBe(0);
		expect(b.f & CONNECTED).toBe(0);
		expect((a.reactions ?? []).includes(b)).toBe(false);

		const seen = [];
		const teardown2 = effect_root(() => {
			render_effect(() => {
				seen.push(get(c));
			});
		});

		expect(seen).toEqual([3]);

		// reconnect marked both deriveds connected and re-registered reactions
		expect(c.f & CONNECTED).not.toBe(0);
		expect(b.f & CONNECTED).not.toBe(0);
		expect(a.reactions.filter((r) => r === b).length).toBe(1);
		expect(b.reactions.filter((r) => r === c).length).toBe(1);

		// the reconnected chain is reactive again
		set(a, 2);
		flushSync();
		expect(seen).toEqual([3, 5]);

		teardown2();
	});

	it('handles a derived without dependencies when reconnecting', () => {
		const d = derived(() => 42);

		const teardown1 = effect_root(() => {
			render_effect(() => {
				get(d);
			});
		});
		teardown1();

		const seen = [];
		const teardown2 = effect_root(() => {
			render_effect(() => {
				seen.push(get(d));
			});
		});

		expect(seen).toEqual([42]);
		expect(d.f & CONNECTED).not.toBe(0);

		teardown2();
	});

	it('does not duplicate reactions when a connected derived is read again', () => {
		const { a, b, c } = build();
		const seen = [];

		const teardown = effect_root(() => {
			render_effect(() => {
				seen.push(get(c));
				seen.push(get(c));
			});
		});

		expect(seen).toEqual([3, 3]);
		expect(a.reactions.filter((r) => r === b).length).toBe(1);
		expect(b.reactions.filter((r) => r === c).length).toBe(1);

		teardown();
	});
});
