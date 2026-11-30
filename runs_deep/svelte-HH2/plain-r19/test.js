import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust, reset } from '../packages/svelte/src/compiler/state.js';
import * as state from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	try {
		reset({ filename: 'test.svelte', rootDir: undefined, dev: value, warning: () => true });
	} catch {
		// ignore, adjust below handles the setup
	}
	try {
		adjust({ dev: value, runes: false });
	} catch {
		// ignore
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('has dev enabled for the test setup', () => {
		expect(state.dev).toBe(true);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
	});

	it('returns true when the code is in the ignore set of a node', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when the node has ignores but not for the given code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when any set in the stack contains the code', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'some_code']), new Set()]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false for an empty stack', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, []);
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
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when dev is disabled even if the code is ignored', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['some_code'])]);
		set_dev(false);
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(state.dev).toBeFalsy();
		expect(is_ignored(node, 'some_code')).toBe(false);
	});
});
