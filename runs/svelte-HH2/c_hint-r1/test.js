import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	reset({
		dev: value,
		filename: 'test.svelte',
		rootDir: undefined,
		warning_filter: () => true
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('returns false for a node that is not in the ignore map', () => {
		const node = {};
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when the node has a matching ignored code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the node has ignores but not the given code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns true if any of the sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b', 'code_c'])]);
		expect(is_ignored(node, 'code_c')).toBe(true);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_d')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode, even if code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		set_dev(false);
		// reset clears the map, so re-add
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});
});
