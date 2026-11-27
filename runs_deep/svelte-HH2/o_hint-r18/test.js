import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function set_dev(dev) {
	reset({
		dev,
		filename: 'Test.svelte',
		source: '',
		warningFilter: () => true,
		rootDir: undefined
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		set_dev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false in dev mode when the code is not ignored', () => {
		set_dev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false when the node is not in the map', () => {
		set_dev(true);
		expect(is_ignored({ type: 'Unknown' }, 'code_a')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('checks across multiple sets in the stack snapshot', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'z'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(true);
		expect(is_ignored(node, 'w')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		ignore_map.set(b, [new Set(['code_b'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(a, 'code_b')).toBe(false);
		expect(is_ignored(b, 'code_b')).toBe(true);
	});

	it('always returns a boolean', () => {
		set_dev(true);
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});
});
