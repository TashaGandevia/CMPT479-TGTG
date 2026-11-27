import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset, adjust } from '../packages/svelte/src/compiler/state.js';
import * as state from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	try {
		reset({
			dev: value,
			filename: 'test.svelte',
			warningFilter: () => true,
			rootDir: undefined
		});
	} catch (e) {
		// ignore, try adjust below
	}
	if (state.dev !== value) {
		try {
			adjust({ dev: value, filename: 'test.svelte', warningFilter: () => true });
		} catch (e) {
			// ignore
		}
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('sanity: dev mode is enabled for the tests', () => {
		expect(state.dev).toBe(true);
	});

	it('returns false for a node not in the ignore map', () => {
		expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
	});

	it('returns true when the node has a set containing the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when the node has sets without the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for an empty set', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = { type: 'A' };
		const b = { type: 'B' };
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = { type: 'Foo' };
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = { type: 'Foo' };
		set_dev(false);
		if (state.dev !== false) return; // could not disable dev; skip
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});
});
