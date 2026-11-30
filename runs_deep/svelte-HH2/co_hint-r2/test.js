import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		source: '',
		filename: 'Test.svelte',
		dev,
		warning_filter: () => true
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
	});

	it('returns true when the code is in one of the ignore sets for the node', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a', 'b'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('checks across multiple sets', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const n1 = { type: 'A' };
		const n2 = { type: 'B' };
		ignore_map.set(n1, [new Set(['a'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('returns false when not in dev mode, even if code is ignored', () => {
		setup(false);
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(false);
	});
});
