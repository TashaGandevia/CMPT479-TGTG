import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({
		dev: value,
		filename: '/test/Component.svelte',
		rootDir: undefined,
		warningFilter: () => true
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		set_dev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false in dev mode when the code is not ignored', () => {
		set_dev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false in dev mode when the node is not in the ignore map', () => {
		set_dev(true);
		expect(is_ignored({ type: 'Unknown' }, 'code_a')).toBe(false);
	});

	it('returns true when any set in the list contains the code', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false when the list of sets is empty', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
