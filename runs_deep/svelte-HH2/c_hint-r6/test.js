import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	for (const fn of [state.adjust, state.reset]) {
		try {
			fn({
				dev: value,
				filename: 'test.svelte',
				warningFilter: () => true,
				rootDir: undefined
			});
		} catch {
			// try the next way of setting state
		}
		if (state.dev === value) return;
	}
	throw new Error('could not set dev state');
}

describe('is_ignored', () => {
	let node;

	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
		node = { type: 'Fragment' };
	});

	it('returns true when dev is on and the node has a matching ignored code', () => {
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		ignore_map.set(node, [new Set(['some_other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		ignore_map.set({ type: 'Other' }, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns false when the node has an empty ignore list', () => {
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('checks all sets in the stack', () => {
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'd'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(true);
		expect(is_ignored(node, 'e')).toBe(false);
	});

	it('distinguishes between nodes', () => {
		const other = { type: 'Other' };
		ignore_map.set(node, [new Set(['x'])]);
		ignore_map.set(other, [new Set(['y'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(false);
		expect(is_ignored(other, 'y')).toBe(true);
		expect(is_ignored(other, 'x')).toBe(false);
	});

	it('returns false when dev is off even if the code is ignored', () => {
		ignore_map.set(node, [new Set(['x'])]);
		set_dev(false);
		// reset may have cleared the map; re-populate
		ignore_map.set(node, [new Set(['x'])]);
		expect(state.dev).toBe(false);
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
