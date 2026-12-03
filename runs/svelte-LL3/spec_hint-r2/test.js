import { describe, it, expect, afterEach } from 'vitest';
import { get, set_active_reaction, active_reaction } from '../packages/svelte/src/internal/client/runtime.js';
import { derived } from '../packages/svelte/src/internal/client/reactivity/deriveds.js';
import { state } from '../packages/svelte/src/internal/client/reactivity/sources.js';
import { CONNECTED } from '../packages/svelte/src/internal/client/constants.js';

function read_in_connected_reaction(signal) {
	const previous = active_reaction;
	set_active_reaction({ f: CONNECTED, deps: null, reactions: null });
	try {
		return get(signal);
	} finally {
		set_active_reaction(previous);
	}
}

describe('reconnect (via get)', () => {
	afterEach(() => {
		set_active_reaction(null);
	});

	it('marks a disconnected derived as connected and registers it with its dependencies', () => {
		const s = state(1);
		const d = derived(() => get(s) * 2);

		// compute outside of any reaction: derived stays disconnected
		expect(get(d)).toBe(2);
		expect(d.f & CONNECTED).toBe(0);
		expect(s.reactions === null || !s.reactions.includes(d)).toBe(true);

		// read from a connected reaction: triggers reconnect
		expect(read_in_connected_reaction(d)).toBe(2);

		expect(d.f & CONNECTED).not.toBe(0);
		expect(s.reactions).toContain(d);
	});

	it('recursively reconnects disconnected derived dependencies', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);
		const d2 = derived(() => get(d1) + 1);

		expect(get(d2)).toBe(3);
		expect(d1.f & CONNECTED).toBe(0);
		expect(d2.f & CONNECTED).toBe(0);

		expect(read_in_connected_reaction(d2)).toBe(3);

		expect(d2.f & CONNECTED).not.toBe(0);
		expect(d1.f & CONNECTED).not.toBe(0);
		expect(d1.reactions).toContain(d2);
		expect(s.reactions).toContain(d1);
	});

	it('does not recurse into derived dependencies that are already connected', () => {
		const s = state(1);
		const d1 = derived(() => get(s) + 1);

		// connect d1 first
		expect(read_in_connected_reaction(d1)).toBe(2);
		expect(d1.f & CONNECTED).not.toBe(0);
		expect(s.reactions.filter((r) => r === d1).length).toBe(1);

		const d2 = derived(() => get(d1) + 1);
		expect(get(d2)).toBe(3);
		expect(d2.f & CONNECTED).toBe(0);

		expect(read_in_connected_reaction(d2)).toBe(3);

		expect(d2.f & CONNECTED).not.toBe(0);
		expect(d1.reactions).toContain(d2);
		// d1 was already connected, so it must not have been registered again with s
		expect(s.reactions.filter((r) => r === d1).length).toBe(1);
	});

	it('handles a derived without dependencies', () => {
		const d = derived(() => 5);

		expect(get(d)).toBe(5);
		expect(d.f & CONNECTED).toBe(0);

		expect(read_in_connected_reaction(d)).toBe(5);

		expect(d.f & CONNECTED).not.toBe(0);
	});

	it('does not reconnect when read outside of a reaction', () => {
		const s = state(1);
		const d = derived(() => get(s));

		get(d);
		get(d);

		expect(d.f & CONNECTED).toBe(0);
		expect(s.reactions === null || !s.reactions.includes(d)).toBe(true);
	});
});
