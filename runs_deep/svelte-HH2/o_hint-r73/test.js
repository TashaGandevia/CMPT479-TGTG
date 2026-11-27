import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		source: '',
		filename: 'test.svelte',
		dev,
		warning_filter: () => true
	});
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('returns false for a node not present in the ignore map', () => {
		expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
	});

	it('returns true when the code is in a recorded set (dev mode)', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any recorded set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b'])]);
		expect(is_ignored(node, 'code_c')).toBe(false);
	});

	it('returns true if any one of multiple sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b'])]);
		expect(is_ignored(node, 'code_b')).toBe(true);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false for an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		ignore_map.set(b, [new Set(['code_b'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(a, 'code_b')).toBe(false);
		expect(is_ignored(b, 'code_b')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when not in dev mode, even if the code is recorded', () => {
		setup(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('responds to dev mode being toggled', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		setup(false);
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
