import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, generate: 'client' });
	});

	it('returns true in dev mode when the node has the code ignored', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'other_code')).toBe(false);
	});

	it('returns false for a node not in the map', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for a different node object even if structurally equal', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored({ type: 'Fake' }, 'some_code')).toBe(false);
	});

	it('returns false when dev is false even if the code is ignored', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['some_code'])]);
		adjust({ dev: false, generate: 'client' });
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('checks across multiple sets in the ignore list', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['first']), new Set(['second', 'third'])]);
		expect(is_ignored(node, 'first')).toBe(true);
		expect(is_ignored(node, 'third')).toBe(true);
		expect(is_ignored(node, 'fourth')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for empty sets', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		adjust({ dev: false, generate: 'client' });
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
