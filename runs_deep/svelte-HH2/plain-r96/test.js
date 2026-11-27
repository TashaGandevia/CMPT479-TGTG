import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, runes: true });
	});

	it('returns true when the node has a matching ignored code in dev mode', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false for a different node object even if another one is registered', () => {
		const a = { type: 'A' };
		const b = { type: 'A' };
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns true if any of the sets in the list contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a']), new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false when the list of sets is empty', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false when the sets are empty', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		adjust({ dev: false, runes: true });
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('reflects changes to the ignore map', () => {
		const node = {};
		expect(is_ignored(node, 'code_a')).toBe(false);
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		ignore_map.delete(node);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
