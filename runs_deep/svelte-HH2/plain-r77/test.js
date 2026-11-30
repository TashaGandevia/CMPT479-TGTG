import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	reset({ dev: value, filename: '(unknown)', warning: () => true });
	adjust({ dev: value, runes: true, filename: '(unknown)', component_name: 'Test' });
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('returns true when dev is on and the node has a matching ignored code', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the node has no entry in the ignore map', () => {
		expect(is_ignored({ type: 'Unknown' }, 'code_a')).toBe(false);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_b'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns true when any of the sets in the stack contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a']), new Set(['z'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false for empty sets', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('uses node identity, not structural equality', () => {
		const a = { type: 'T' };
		const b = { type: 'T' };
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns false when dev is off, even if the code is ignored', () => {
		const node = {};
		set_dev(false);
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns strict booleans', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'other')).toBe(false);
		expect(is_ignored({}, 'code_a')).toBe(false);
	});
});
