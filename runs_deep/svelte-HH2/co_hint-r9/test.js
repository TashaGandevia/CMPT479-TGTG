import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function setup(dev) {
	state.reset({
		source: '',
		filename: 'test.svelte',
		warning_filter: () => true
	});
	state.adjust({ dev, runes: true });
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('returns false for a node not in the ignore map', () => {
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns true when the node has a set containing the code (dev mode)', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when any of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('only applies to the specific node', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['some_code'])]);
		expect(is_ignored(a, 'some_code')).toBe(true);
		expect(is_ignored(b, 'some_code')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		setup(false);
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});
});
