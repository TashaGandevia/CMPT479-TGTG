import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	const node = { type: 'Fake', id: 1 };
	const other = { type: 'Fake', id: 2 };

	beforeEach(() => {
		ignore_map.clear();
	});

	afterEach(() => {
		ignore_map.clear();
		adjust({ dev: false, runes: false });
	});

	it('returns false when dev is false even if the code is ignored', () => {
		adjust({ dev: false, runes: false });
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns true in dev mode when the code is in an ignore set for the node', () => {
		adjust({ dev: true, runes: false });
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false in dev mode when the code is not ignored', () => {
		adjust({ dev: true, runes: false });
		ignore_map.set(node, [new Set(['some_other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false for a node with no entry in the ignore map', () => {
		adjust({ dev: true, runes: false });
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(other, 'code_a')).toBe(false);
	});

	it('returns true if any of the sets in the list contains the code', () => {
		adjust({ dev: true, runes: false });
		ignore_map.set(node, [new Set(['x']), new Set(['y']), new Set(['target'])]);
		expect(is_ignored(node, 'target')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		adjust({ dev: true, runes: false });
		ignore_map.set(node, []);
		expect(is_ignored(node, 'anything')).toBe(false);
	});

	it('returns false for empty sets', () => {
		adjust({ dev: true, runes: false });
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'anything')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		adjust({ dev: true, runes: false });
		ignore_map.set(node, [new Set(['code_a'])]);
		ignore_map.set(other, [new Set(['code_b'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_b')).toBe(false);
		expect(is_ignored(other, 'code_b')).toBe(true);
		expect(is_ignored(other, 'code_a')).toBe(false);
	});

	it('always returns a strict boolean', () => {
		adjust({ dev: true, runes: false });
		expect(is_ignored(node, 'nope')).toBe(false);
		ignore_map.set(node, [new Set(['yes'])]);
		expect(is_ignored(node, 'yes')).toBe(true);
		adjust({ dev: false, runes: false });
		expect(is_ignored(node, 'yes')).toBe(false);
	});
});
