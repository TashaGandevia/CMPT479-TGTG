import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function setup(dev) {
	state.reset({ filename: 'test.svelte', dev, warning: () => true });
	state.adjust({ dev, runes: true, generate: 'client' });
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
		ignore_map.clear();
	});

	it('returns true when dev is on and the code is in an ignore set for the node', () => {
		expect(state.dev).toBe(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node has no entry', () => {
		expect(is_ignored({ type: 'Other' }, 'some_code')).toBe(false);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns true if any one of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['x'])]);
		expect(is_ignored(n1, 'x')).toBe(true);
		expect(is_ignored(n2, 'x')).toBe(false);
	});

	it('returns false when dev is off, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		setup(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
