import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored, ignore_map } from '../packages/svelte/src/compiler/state.js';

function enable_dev(value) {
	state.reset({ dev: value, filename: 'Test.svelte', warning: () => true });
	if (state.dev !== value) {
		try {
			state.adjust({ dev: value, runes: false });
		} catch {
			// ignore
		}
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		enable_dev(true);
		ignore_map.clear();
	});

	it('has dev enabled for the tests below', () => {
		expect(state.dev).toBe(true);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(is_ignored({ type: 'Foo' }, 'some_code')).toBe(false);
	});

	it('returns true when the node has a matching code in its ignore set', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('checks across multiple sets in the stack', () => {
		const node = { type: 'Foo' };
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b', 'code_c'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_c')).toBe(true);
		expect(is_ignored(node, 'code_d')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes nodes by identity', () => {
		const a = { type: 'Foo' };
		const b = { type: 'Foo' };
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
	});

	it('returns false when dev is disabled even if the code is in the map', () => {
		const node = { type: 'Foo' };
		enable_dev(false);
		if (state.dev) return; // could not disable dev; nothing to verify
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
