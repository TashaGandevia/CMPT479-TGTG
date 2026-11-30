import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		reset({ dev: true, filename: 'test.svelte' });
		ignore_map.clear();
	});

	it('returns false for a node that is not in the ignore map', () => {
		const node = { type: 'Foo' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when the node has a set containing the code (dev mode)', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when the code is not in any set for the node', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['other_code']), new Set(['another'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when any one of several sets contains the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when the node has an empty array of sets', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('only applies to the specific node', () => {
		const a = { type: 'A' };
		const b = { type: 'B' };
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		reset({ dev: false, filename: 'test.svelte' });
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = { type: 'Foo' };
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
		ignore_map.set(node, [new Set(['x'])]);
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
	});
});
