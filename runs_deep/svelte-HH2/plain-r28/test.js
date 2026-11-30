import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, runes: false });
	});

	afterEach(() => {
		ignore_map.clear();
		adjust({ dev: false, runes: false });
	});

	it('returns true when the node has a matching ignored code in dev mode', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not ignored for the node', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false for a node not present in the ignore map', () => {
		const node = {};
		expect(is_ignored(node, 'any_code')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		adjust({ dev: false, runes: false });
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns true if any set in the stack contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['first']), new Set(['second']), new Set(['third'])]);
		expect(is_ignored(node, 'first')).toBe(true);
		expect(is_ignored(node, 'second')).toBe(true);
		expect(is_ignored(node, 'third')).toBe(true);
		expect(is_ignored(node, 'fourth')).toBe(false);
	});

	it('returns false for an empty ignore stack', () => {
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
		ignore_map.set(b, [new Set(['code_b'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(a, 'code_b')).toBe(false);
		expect(is_ignored(b, 'code_b')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns a boolean value', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
		expect(typeof is_ignored(node, 'y')).toBe('boolean');
		expect(typeof is_ignored({}, 'x')).toBe('boolean');
	});
});
