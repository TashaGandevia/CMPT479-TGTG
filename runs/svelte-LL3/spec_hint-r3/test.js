import { describe, it, expect, afterEach } from 'vitest';
import { get, set_active_reaction, set_active_effect } from '../packages/svelte/src/internal/client/runtime.js';
import { state } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { CONNECTED, DERIVED } from '../packages/svelte/src/internal/client/constants.js';

function fake_connected_reaction() {
	return { f: CONNECTED, deps: null, reactions: null, fn: null };
}

describe('reconnect (via get)', () => {
	afterEach(() => {
		set_active_reaction(null);
		set_active_effect(null);
	});

	it('does not connect a derived read outside of any reaction', () => {
		const s = state(1);
		const d = derived(() => get(s) + 1);

		expect(get(d)).toBe(2);
		expect(d.f & CONNECTED).toBe(0);
		expect(s.reactions ?? []).not.toContain(d);
	});

	it('connects a previously computed, disconnected derived when read by a connected reaction', () => {
		const s = state(1);
		const d = derived(() => get(s) + 1);

		// compute once while disconnected
		expect(get(d)).toBe(2);
		expect(d.f & CONNECTED).toBe(0);

		const reaction = fake_connected_reaction();
		set_active_reaction(reaction);

		expect(get(d)).toBe(2);

		expect(d.f & CONNECTED).toBe(CONNECTED);
		expect(d.deps).toContain(s);
		expect(s.reactions).toContain(d);
	});

	it('recursively reconnects disconnected derived dependencies', () => {
		const s = state(1);
		const d1 = derived(() => get(s) * 2);
		const d2 = derived(() => get(d1) + 1);

		expect(get(d2)).toBe(3);
		expect(d1.f & CONNECTED).toBe(0);
		expect(d2.f & CONNECTED).toBe(0);

		set_active_reaction(fake_connected_reaction());

		expect(get(d2)).toBe(3);

		expect(d2.f & CONNECTED).toBe(CONNECTED);
		expect(d1.f & CONNECTED).toBe(CONNECTED);
		expect(d1.f & DERIVED).toBe(DERIVED);
		expect(d1.reactions).toContain(d2);
		expect(s.reactions).toContain(d1);
	});

	it('sets the CONNECTED flag on a derived with no dependencies', () => {
		const d = derived(() => 5);

		expect(get(d)).toBe(5);
		expect(d.deps).toBe(null);
		expect(d.f & CONNECTED).toBe(0);

		set_active_reaction(fake_connected_reaction());

		expect(get(d)).toBe(5);
		expect(d.f & CONNECTED).toBe(CONNECTED);
		expect(d.deps).toBe(null);
	});

	it('does not re-register reactions on already connected dependencies', () => {
		const s = state(1);
		const d1 = derived(() => get(s) * 2);
		const d2 = derived(() => get(d1) + 1);

		// connect d1 first via a connected reaction
		set_active_reaction(fake_connected_reaction());
		get(d1);
		expect(d1.f & CONNECTED).toBe(CONNECTED);

		const before = (s.reactions ?? []).filter((r) => r === d1).length;

		// now read d2 (disconnected) and then connect it
		set_active_reaction(null);
		get(d2);
		set_active_reaction(fake_connected_reaction());
		get(d2);

		expect(d2.f & CONNECTED).toBe(CONNECTED);
		expect(d1.reactions).toContain(d2);
		const after = (s.reactions ?? []).filter((r) => r === d1).length;
		expect(after).toBe(before);
	});
});
