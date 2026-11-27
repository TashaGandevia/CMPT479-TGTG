import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function configure(dev) {
	reset({
		filename: 'Test.svelte',
		dev,
		runes: false,
		warningFilter: () => true
	});
	try {
		adjust({ dev, runes: false });
	} catch {
		// ignore if adjust has a different signature
	}
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		configure(true);
	});

	it('returns true when the node has a matching code in dev mode', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node has no matching code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for a node not in the map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false for an empty array of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('matches if any of the sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('uses node identity, not structural equality', () => {
		const node = { a: 1 };
		const other = { a: 1 };
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(other, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when not in dev mode, even with a matching code', () => {
		configure(false);
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
