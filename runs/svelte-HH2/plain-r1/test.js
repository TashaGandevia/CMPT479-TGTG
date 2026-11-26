import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function setup(dev) {
	state.reset({ dev, filename: 'test.svelte', warningFilter: () => true });
	// some versions set `dev` in adjust rather than reset; calling both is harmless
	state.adjust({ dev, runes: false, component_name: 'Test' });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when the code is in an ignore set for the node', () => {
		setup(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false in dev mode when the code is not in any set', () => {
		setup(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for a node that is not in the map', () => {
		setup(true);
		expect(is_ignored({ type: 'Unknown' }, 'code_a')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		setup(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a']), new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		setup(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is present', () => {
		setup(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		setup(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		ignore_map.set(b, [new Set(['code_b'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(a, 'code_b')).toBe(false);
		expect(is_ignored(b, 'code_b')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		setup(true);
		const node = {};
		expect(is_ignored(node, 'code_a')).toBe(false);
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(typeof is_ignored(node, 'code_a')).toBe('boolean');
	});
});
