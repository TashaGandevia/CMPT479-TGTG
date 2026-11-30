import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		dev,
		filename: 'test.svelte',
		source: '',
		warning: () => true
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('returns true when node has the code in dev mode', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when node has other codes only', () => {
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false when node is not in the map', () => {
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of the sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'target'])]);
		expect(is_ignored(node, 'target')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('is keyed by node identity', () => {
		const a = { id: 1 };
		const b = { id: 1 };
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		setup(false);
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});
});
