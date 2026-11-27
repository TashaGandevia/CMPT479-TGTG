import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust, dev } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({ dev: value, runes: true, component_name: 'Test' });
}

describe('is_ignored', () => {
	beforeEach(() => {
		reset({ warning_filter: () => true, filename: 'test.svelte' });
		ignore_map.clear();
		set_dev(true);
	});

	it('sets dev mode for the tests', () => {
		expect(dev).toBe(true);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({ type: 'Unknown' }, 'some_code')).toBe(false);
	});

	it('returns true when the node has a set containing the code', () => {
		const node = { type: 'Node' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Node' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns true when any one of several sets contains the code', () => {
		const node = { type: 'Node' };
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b']), new Set(['code_c'])]);
		expect(is_ignored(node, 'code_c')).toBe(true);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_d')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = { type: 'Node' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false for an empty set', () => {
		const node = { type: 'Node' };
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = { type: 'A' };
		const b = { type: 'B' };
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = { type: 'Node' };
		ignore_map.set(node, [new Set(['code_a'])]);
		set_dev(false);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = { type: 'Node' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'nope')).toBe(false);
	});

	it('is cleared of ignores after reset', () => {
		const node = { type: 'Node' };
		ignore_map.set(node, [new Set(['code_a'])]);
		reset({ warning_filter: () => true, filename: 'test.svelte' });
		set_dev(true);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
