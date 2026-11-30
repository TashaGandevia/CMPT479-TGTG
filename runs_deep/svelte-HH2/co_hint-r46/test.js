import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';
import { is_ignored } from '../packages/svelte/src/compiler/state.js';

function init(dev) {
	state.reset({
		dev,
		filename: 'Test.svelte',
		rootDir: undefined,
		warningFilter: () => true,
		source: '',
		code: ''
	});
	state.ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		init(true);
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		const node = { type: 'Fake' };
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = { type: 'Fake' };
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		const node = { type: 'Fake' };
		const other = { type: 'Other' };
		state.ignore_map.set(other, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false when the node has an empty list of ignore sets', () => {
		const node = { type: 'Fake' };
		state.ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns true if any of several ignore sets contains the code', () => {
		const node = { type: 'Fake' };
		state.ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a']), new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		init(false);
		const node = { type: 'Fake' };
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = { type: 'A' };
		const b = { type: 'B' };
		state.ignore_map.set(a, [new Set(['code_a'])]);
		state.ignore_map.set(b, [new Set(['code_b'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(a, 'code_b')).toBe(false);
		expect(is_ignored(b, 'code_b')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});
});
