import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, reset, ignore_map } from '../packages/svelte/src/compiler/state.js';

function init(dev) {
	reset({ dev, filename: 'Component.svelte', warningFilter: () => true });
}

describe('is_ignored', () => {
	beforeEach(() => {
		init(true);
		ignore_map.clear();
	});

	it('returns false when node has no entry in the ignore map', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when the code is in the node ignore set (dev mode)', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'baz')).toBe(false);
	});

	it('returns true when any of several sets contains the code', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['foo']), new Set(['bar', 'baz'])]);
		expect(is_ignored(node, 'baz')).toBe(true);
		expect(is_ignored(node, 'foo')).toBe(true);
	});

	it('returns false for an empty array of sets', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns false for empty sets', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('is keyed by node identity', () => {
		const a = { type: 'Fake' };
		const b = { type: 'Fake' };
		ignore_map.set(a, [new Set(['foo'])]);
		expect(is_ignored(a, 'foo')).toBe(true);
		expect(is_ignored(b, 'foo')).toBe(false);
	});

	it('returns false when not in dev mode even if code is ignored', () => {
		const node = { type: 'Fake' };
		init(false);
		ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});
});
