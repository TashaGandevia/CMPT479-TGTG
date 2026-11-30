import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

/**
 * Set the `dev` flag using the module's own functions (live binding is read via namespace).
 * @param {boolean} value
 */
function set_dev(value) {
	try {
		state.reset({
			warning: () => true,
			filename: 'test.svelte',
			dev: value
		});
	} catch {
		// ignore, fall back to adjust below
	}
	if (state.dev !== value) {
		state.adjust({ dev: value, runes: false, generate: 'client', filename: 'test.svelte' });
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('has dev enabled for the test setup', () => {
		expect(state.dev).toBe(true);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
	});

	it('returns true when the node has a set containing the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when the node has sets but none contain the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['other']), new Set(['another'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when any one of several sets contains the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'target']), new Set()]);
		expect(is_ignored(node, 'target')).toBe(true);
	});

	it('returns false when the node maps to an empty array', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('returns false when the node maps to an empty set', () => {
		const node = {};
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'x')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('uses node identity, not structural equality', () => {
		const a = { type: 'Foo' };
		const b = { type: 'Foo' };
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns a strict boolean', () => {
		const node = {};
		expect(is_ignored(node, 'code')).toBe(false);
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(true);
	});

	it('returns false when dev is false even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		set_dev(false);
		expect(state.dev).toBe(false);
		expect(is_ignored(node, 'code')).toBe(false);
	});

	it('returns true again once dev is re-enabled', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code'])]);
		set_dev(false);
		expect(is_ignored(node, 'code')).toBe(false);
		set_dev(true);
		expect(is_ignored(node, 'code')).toBe(true);
	});
});
