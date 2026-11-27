import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, reset, ignore_map } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	/** @type {any} */
	let node;

	beforeEach(() => {
		reset({ dev: true, filename: 'test.svelte' });
		ignore_map.clear();
		node = { type: 'Fake' };
	});

	it('returns true when dev is on and the node has the code ignored', () => {
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in the ignored set', () => {
		ignore_map.set(node, [new Set(['some_other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		expect(is_ignored(node, 'anything')).toBe(false);
	});

	it('returns false for a different node than the one registered', () => {
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored({ type: 'Other' }, 'code')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns false when the node only has empty sets', () => {
		ignore_map.set(node, [new Set(), new Set()]);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		ignore_map.set(node, [new Set(['x']), new Set(['y']), new Set(['target'])]);
		expect(is_ignored(node, 'target')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('returns false when dev is off, even if the code is ignored', () => {
		reset({ dev: false, filename: 'test.svelte' });
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('always returns a boolean', () => {
		expect(is_ignored(node, 'code')).toBe(false);
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
	});
});
