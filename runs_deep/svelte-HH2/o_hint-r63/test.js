import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		dev,
		filename: 'test.svelte',
		rootDir: undefined,
		warningFilter: () => true
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({ type: 'Text' }, 'some_code')).toBe(false);
	});

	it('returns true when the node has a matching code in dev mode', () => {
		const node = { type: 'Text' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node has ignores but not the requested code', () => {
		const node = { type: 'Text' };
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns true when any set among several contains the code', () => {
		const node = { type: 'Text' };
		ignore_map.set(node, [new Set(['x']), new Set(['y']), new Set(['target'])]);
		expect(is_ignored(node, 'target')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		const node = { type: 'Text' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'anything')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = { type: 'A' };
		const b = { type: 'B' };
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns false when not in dev mode, even if code is in the map', () => {
		setup(false);
		const node = { type: 'Text' };
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = { type: 'Text' };
		expect(is_ignored(node, 'code')).toBe(false);
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
	});
});
