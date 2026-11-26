import { describe, it, expect } from 'vitest';
import { get } from '../packages/svelte/src/internal/client/runtime.js';
import { state } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import {
	effect_root,
	render_effect
} from '../packages/svelte/src/internal/client/reactivity/effects.js';
import { flushSync } from '../packages/svelte/src/internal/client/reactivity/batch.js';
import { CONNECTED } from '../packages/svelte/src/internal/client/constants.js';

function run_in_effect(fn) {
	const destroy = effect_root(() => {
		render_effect(() => {
			fn();
		});
	});
	flushSync();
	return destroy;
}

describe('reconnect (via get)', () => {
	it('does not connect a derived that is read outside of any reaction', () => {
		const source = state(1);
		const d = derived(() => get(source) * 2);

		expect(get(d)).toBe(2);
		expect((d.f & CONNECTED) === 0).toBe(true);
		expect(source.reactions ?? []).not.toContain(d);
	});

	it('connects a derived and registers it on its dependencies when read in an effect', () => {
		const source = state(1);
		const d = derived(() => get(source) * 2);

		const destroy = run_in_effect(() => {
			expect(get(d)).toBe(2);
		});

		expect((d.f & CONNECTED) !== 0).toBe(true);
		expect(source.reactions).toContain(d);
		destroy();
	});

	it('reconnects a derived that was previously computed while disconnected', () => {
		const source = state(3);
		const d = derived(() => get(source) + 1);

		// computed outside of an effect: stays disconnected
		expect(get(d)).toBe(4);
		expect((d.f & CONNECTED) === 0).toBe(true);
		expect(d.deps).not.toBe(null);

		const destroy = run_in_effect(() => {
			expect(get(d)).toBe(4);
		});

		expect((d.f & CONNECTED) !== 0).toBe(true);
		expect(source.reactions).toContain(d);
		destroy();
	});

	it('recursively reconnects chained deriveds', () => {
		const source = state(1);
		const d1 = derived(() => get(source) + 1);
		const d2 = derived(() => get(d1) * 10);

		// compute while disconnected
		expect(get(d2)).toBe(20);
		expect((d1.f & CONNECTED) === 0).toBe(true);
		expect((d2.f & CONNECTED) === 0).toBe(true);

		const destroy = run_in_effect(() => {
			expect(get(d2)).toBe(20);
		});

		expect((d2.f & CONNECTED) !== 0).toBe(true);
		expect((d1.f & CONNECTED) !== 0).toBe(true);
		expect(d1.reactions).toContain(d2);
		expect(source.reactions).toContain(d1);
		destroy();
	});

	it('handles a derived without dependencies', () => {
		const d = derived(() => 42);

		const destroy = run_in_effect(() => {
			expect(get(d)).toBe(42);
		});

		expect((d.f & CONNECTED) !== 0).toBe(true);
		destroy();
	});

	it('does not duplicate connection of an already connected derived dependency', () => {
		const source = state(1);
		const d1 = derived(() => get(source) + 1);
		const d2 = derived(() => get(d1) + 1);
		const d3 = derived(() => get(d1) + 2);

		const destroy = run_in_effect(() => {
			expect(get(d2)).toBe(3);
			expect(get(d3)).toBe(4);
		});

		expect((d1.f & CONNECTED) !== 0).toBe(true);
		expect(d1.reactions).toContain(d2);
		expect(d1.reactions).toContain(d3);
		expect(source.reactions).toContain(d1);
		destroy();
	});
});
