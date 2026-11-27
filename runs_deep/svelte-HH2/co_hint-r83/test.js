import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	try {
		state.reset({ dev: value, filename: 'test.svelte', warningFilter: undefined });
	} catch (e) {
		// ignore
	}
	try {
		state.adjust({ dev: value, runes: false });
	} catch (e) {
		// ignore
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('sanity: dev is enabled in test setup', () => {
		expect(state.dev).toBe(true);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
	});

	it('returns true when the node has a set containing the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the node has sets but none contain the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['other']), new Set(['another'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns true when any one of several sets contains the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'target'])]);
		expect(is_ignored(node, 'target')).toBe(true);
	});

	it('returns false for an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('returns false for an empty set', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('is keyed by node identity, not structure', () => {
		const node = { type: 'Foo' };
		const other = { type: 'Foo' };
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(other, 'x')).toBe(false);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when dev is false even if the code is ignored', () => {
		const node = {};
		set_dev(false);
		ignore_map.clear();
		ignore_map.set(node, [new Set(['x'])]);
		expect(state.dev).toBe(false);
		expect(is_ignored(node, 'x')).toBe(false);
	});
});
