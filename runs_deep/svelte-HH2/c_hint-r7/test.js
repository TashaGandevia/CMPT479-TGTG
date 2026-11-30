import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	reset({ dev: value, filename: 'test.svelte', warningFilter: () => true });
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
	});

	it('returns true when the node has a matching code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when the node has only other codes', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false for an empty array of sets', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false when the node is ignored but dev is false', () => {
		const node = { type: 'Foo' };
		set_dev(false);
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = { type: 'A' };
		const b = { type: 'B' };
		ignore_map.set(a, [new Set(['some_code'])]);
		expect(is_ignored(a, 'some_code')).toBe(true);
		expect(is_ignored(b, 'some_code')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(false);
		expect(is_ignored({}, 'y')).toBe(false);
	});
});
