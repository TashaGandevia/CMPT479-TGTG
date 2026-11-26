import { describe, it, expect } from 'vitest';
import { get, flushSync } from '../packages/svelte/src/internal/client/runtime.js';
import { state, set } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { effect_root, render_effect } from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { CONNECTED, DERIVED } from '../packages/svelte/src/internal/client/constants.js';

function connected(signal) {
	return (signal.f & CONNECTED) !== 0;
}

function reactions_of(signal) {
	return signal.reactions ?? [];
}

describe('reconnect (via get)', () => {
	it('derived is not connected when read outside of an effect', () => {
		const s = state(1);
		const d = derived(() => get(s) * 2);

		expect(get(d)).toBe(2);
		expect(connected(d)).toBe(false);
		expect(reactions_of(s)).not.toContain(d);
	});

	it('connects a derived that is read inside an effect and registers it on its deps', () => {
		const s = state(1);
		const d = derived(() => get(s) * 2);
		let seen;

		const teardown = effect_root(() => {
			render_effect(() => {
				seen = get(d);
			});
		});
		flushSync();

		expect(seen).toBe(2);
		expect(d.f & DERIVED).not.toBe(0);
		expect(connected(d)).toBe(true);
		expect(reactions_of(s)).toContain(d);

		teardown();
	});

	it('reconnects a previously computed, disconnected derived to its deps when read in an effect', () => {
		const s = state(1);
		const d = derived(() => get(s) + 1);

		// compute while disconnected
		expect(get(d)).toBe(2);
		expect(connected(d)).toBe(false);
		expect(d.deps).not.toBeNull();
		expect(reactions_of(s)).not.toContain(d);

		let seen;
		const teardown = effect_root(() => {
			render_effect(() => {
				seen = get(d);
			});
		});
		flushSync();

		expect(seen).toBe(2);
		expect(connected(d)).toBe(true);
		expect(reactions_of(s).filter((r) => r === d).length).toBe(1);

		teardown();
	});

	it('recursively reconnects nested disconnected deriveds', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) * 10);

		let seen;
		let teardown = effect_root(() => {
			render_effect(() => {
				seen = get(d2);
			});
		});
		flushSync();

		expect(seen).toBe(20);
		expect(connected(d2)).toBe(true);
		expect(connected(d1)).toBe(true);
		expect(reactions_of(s)).toContain(d1);
		expect(reactions_of(d1)).toContain(d2);

		// tear down: derived chain should disconnect
		teardown();
		expect(connected(d2)).toBe(false);
		expect(connected(d1)).toBe(false);
		expect(reactions_of(s)).not.toContain(d1);
		expect(reactions_of(d1)).not.toContain(d2);

		// read again in a new effect: reconnect should restore the whole chain
		let seen2;
		teardown = effect_root(() => {
			render_effect(() => {
				seen2 = get(d2);
			});
		});
		flushSync();

		expect(seen2).toBe(20);
		expect(connected(d2)).toBe(true);
		expect(connected(d1)).toBe(true);
		expect(reactions_of(s)).toContain(d1);
		expect(reactions_of(d1)).toContain(d2);

		// and updates propagate
		set(s, 2);
		flushSync();
		expect(seen2).toBe(30);

		teardown();
	});

	it('does not duplicate registration on a shared dependency in a diamond graph', () => {
		const s = state(1);
		const base = derived(() => get(s));
		const left = derived(() => get(base) + 1);
		const right = derived(() => get(base) + 2);
		const top = derived(() => get(left) + get(right));

		let seen;
		let teardown = effect_root(() => {
			render_effect(() => {
				seen = get(top);
			});
		});
		flushSync();
		expect(seen).toBe(5);
		teardown();

		expect(connected(top)).toBe(false);
		expect(connected(base)).toBe(false);

		let seen2;
		teardown = effect_root(() => {
			render_effect(() => {
				seen2 = get(top);
			});
		});
		flushSync();

		expect(seen2).toBe(5);
		expect(connected(top)).toBe(true);
		expect(connected(left)).toBe(true);
		expect(connected(right)).toBe(true);
		expect(connected(base)).toBe(true);
		expect(reactions_of(base).filter((r) => r === left).length).toBe(1);
		expect(reactions_of(base).filter((r) => r === right).length).toBe(1);
		expect(reactions_of(s).filter((r) => r === base).length).toBe(1);

		teardown();
	});

	it('handles a derived without dependencies', () => {
		const d = derived(() => 42);
		let seen;

		const teardown = effect_root(() => {
			render_effect(() => {
				seen = get(d);
			});
		});
		flushSync();

		expect(seen).toBe(42);
		expect(connected(d)).toBe(true);

		teardown();
	});
});
