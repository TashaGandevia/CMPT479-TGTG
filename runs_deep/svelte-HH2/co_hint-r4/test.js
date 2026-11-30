import { describe, it, expect, beforeEach } from 'vitest';
import {
	is_ignored,
	ignore_map,
	reset,
	adjust,
	dev
} from '../packages/svelte/src/compiler/state.js';

function setup(devValue) {
	reset({
		dev: devValue,
		filename: 'test.svelte',
		rootDir: undefined,
		warning_filter: () => true
	});
	adjust({
		dev: devValue,
		runes: false,
		component_name: 'Test',
		generate: 'client'
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a set containing the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a', 'code_b'])]);
		expect(dev).toBe(true);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_b')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'other')).toBe(false);
	});

	it('returns false for an unknown node', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('checks across multiple sets in the stack snapshot', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b'])]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(false);
	});

	it('returns false for an empty snapshot', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const n1 = {};
		const n2 = {};
		ignore_map.set(n1, [new Set(['a'])]);
		ignore_map.set(n2, [new Set(['b'])]);
		expect(is_ignored(n1, 'a')).toBe(true);
		expect(is_ignored(n1, 'b')).toBe(false);
		expect(is_ignored(n2, 'b')).toBe(true);
		expect(is_ignored(n2, 'a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		expect(is_ignored(node, 'a')).toBe(false);
		ignore_map.set(node, [new Set(['a'])]);
		expect(is_ignored(node, 'a')).toBe(true);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		setup(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(dev).toBe(false);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
