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

	it('returns false when the code is not in any ignore set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'bar')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({}, 'foo')).toBe(false);
	});

	it('returns false for a node with an empty ignore stack', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('checks all sets in the stack', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['x'])]);
		expect(is_ignored(n1, 'x')).toBe(true);
		expect(is_ignored(n2, 'x')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		adjust({ dev: false, runes: false });
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
		expect(typeof is_ignored({}, 'x')).toBe('boolean');
		adjust({ dev: false, runes: false });
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
	});
});
