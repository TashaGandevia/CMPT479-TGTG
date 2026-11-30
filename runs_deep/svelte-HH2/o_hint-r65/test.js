import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	reset({
		filename: 'test.svelte',
		dev: value,
		generate: 'client',
		warningFilter: () => true
	});
	adjust({ dev: value, runes: true, generate: 'client' });
}

describe('is_ignored', () => {
	beforeEach(() => {
		setDev(true);
		ignore_map.clear();
	});

	it('returns true when node has a matching ignored code in dev mode', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when code is not in any set', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for an unknown node', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('finds the code in any of the sets in the stack', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('returns false for an empty snapshot array', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		expect(is_ignored({}, 'x')).toBe(false);
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		const node = {};
		setDev(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
