import { describe, it, expect } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		dev,
		filename: 'test.svelte',
		warningFilter: () => true
	});
}

describe('is_ignored', () => {
	it('returns true in dev mode when the node has the code ignored', () => {
		setup(true);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the code is not in the ignore set', () => {
		setup(true);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		setup(true);
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		setup(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns true if any of the sets for the node contains the code', () => {
		setup(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		setup(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('does not leak ignores between different nodes', () => {
		setup(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});
});
