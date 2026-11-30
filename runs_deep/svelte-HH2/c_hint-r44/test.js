import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: false, runes: false });
	});

	it('returns false when dev is false even if the code is ignored', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		adjust({ dev: false, runes: false });
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		adjust({ dev: true, runes: false });
		expect(is_ignored({ type: 'Other' }, 'some_code')).toBe(false);
	});

	it('returns true when dev is true and the code is in one of the sets', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c'])]);
		adjust({ dev: true, runes: false });
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		adjust({ dev: true, runes: false });
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty ignore list', () => {
		const node = { type: 'Fragment' };
		ignore_map.set(node, []);
		adjust({ dev: true, runes: false });
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('only applies to the specific node', () => {
		const n1 = { id: 1 };
		const n2 = { id: 2 };
		ignore_map.set(n1, [new Set(['a'])]);
		adjust({ dev: true, runes: false });
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('always returns a boolean', () => {
		adjust({ dev: true, runes: false });
		expect(is_ignored({}, 'x')).toBe(false);
		adjust({ dev: false, runes: false });
		expect(is_ignored({}, 'x')).toBe(false);
	});
});
