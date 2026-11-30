import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	state.reset({ dev, filename: 'test.svelte' });
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('returns false when the node is not in the ignore map', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when a set for the node contains the code (dev mode)', () => {
		const node = { type: 'Fake' };
		state.ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when no set contains the code', () => {
		const node = { type: 'Fake' };
		state.ignore_map.set(node, [new Set(['foo']), new Set(['bar'])]);
		expect(is_ignored(node, 'baz')).toBe(false);
	});

	it('returns true when any of several sets contains the code', () => {
		const node = { type: 'Fake' };
		state.ignore_map.set(node, [new Set(['foo']), new Set(), new Set(['bar'])]);
		expect(is_ignored(node, 'bar')).toBe(true);
		expect(is_ignored(node, 'foo')).toBe(true);
	});

	it('returns false for an empty array of sets', () => {
		const node = { type: 'Fake' };
		state.ignore_map.set(node, []);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('only considers the given node', () => {
		const a = { type: 'A' };
		const b = { type: 'B' };
		state.ignore_map.set(a, [new Set(['foo'])]);
		expect(is_ignored(a, 'foo')).toBe(true);
		expect(is_ignored(b, 'foo')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = { type: 'Fake' };
		setup(false);
		state.ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(false);
	});

	it('returns strict booleans', () => {
		const node = { type: 'Fake' };
		state.ignore_map.set(node, [new Set(['foo'])]);
		expect(is_ignored(node, 'foo')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'foo')).toBe(false);
	});
});
