import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({ dev: value, filename: 'Test.svelte', runes: false });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
	});

	it('returns true when a set for the node contains the code (dev mode)', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when no set contains the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when any one of multiple sets contains the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for empty sets', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = { type: 'A' };
		const b = { type: 'B' };
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['some_code'])]);
		set_dev(false);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = { type: 'Foo' };
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		set_dev(false);
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
