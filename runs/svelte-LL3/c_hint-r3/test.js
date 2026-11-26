import { describe, it, expect, afterEach } from 'vitest';
import { get, set_active_reaction } from '../packages/svelte/src/internal/client/runtime.js';
import { state } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { CONNECTED } from '../packages/svelte/src/internal/client/constants.js';

function fake_connected_reaction() {
	return { f: CONNECTED, deps: null, reactions: null };
}

describe('reconnect (via get)', () => {
	afterEach(() => {
		set_active_reaction(null);
	});

	it('connects a disconnected derived and its disconnected derived dependencies', () => {
		const s = state(1);
		const d1 = derived(() => get(s));
		const d2 = derived(() => get(d1) + 1);

		// read without an active reaction: deriveds stay disconnected
		expect(get(d2)).toBe(2);
		expect(d2.f & CONNECTED).toBe(0);
		expect(d1.f & CONNECTED).toBe(0);
		expect(s.reactions?.includes(d1) ?? false).toBe(false);

		// read from a connected reaction: should trigger reconnect
		const reaction = fake_connected_reaction();
		set_active_reaction(reaction);
		expect(get(d2)).toBe(2);
		set_active_reaction(null);

		expect(d2.f & CONNECTED).toBe(CONNECTED);
		expect(d1.f & CONNECTED).toBe(CONNECTED);
		expect(d1.reactions).toContain(d2);
		expect(s.reactions).toContain(d1);
	});

	it('does not throw for a derived without dependencies', () => {
		const d = derived(() => 42);
		expect(get(d)).toBe(42);
		expect(d.deps).toBe(null);

		set_active_reaction(fake_connected_reaction());
		expect(() => get(d)).not.toThrow();
		set_active_reaction(null);

		expect(get(d)).toBe(42);
	});

	it('does not re-reconnect dependencies that are already connected', () => {
		const s = state(1);
		const d1 = derived(() => get(s));
		const d2 = derived(() => get(d1) * 2);

		expect(get(d2)).toBe(2);

		// connect d1 first through a connected reaction
		set_active_reaction(fake_connected_reaction());
		get(d1);
		set_active_reaction(null);

		expect(d1.f & CONNECTED).toBe(CONNECTED);
		const count_before = s.reactions.filter((r) => r === d1).length;
		expect(count_before).toBe(1);

		// now connect d2 which depends on already-connected d1
		set_active_reaction(fake_connected_reaction());
		expect(get(d2)).toBe(2);
		set_active_reaction(null);

		expect(d2.f & CONNECTED).toBe(CONNECTED);
		expect(d1.reactions).toContain(d2);
		// d1 was already connected, so it must not have been registered again on s
		expect(s.reactions.filter((r) => r === d1).length).toBe(1);
	});
});
