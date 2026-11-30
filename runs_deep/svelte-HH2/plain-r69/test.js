import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, reset, ignore_map } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({ dev, filename: 'Test.svelte', warning_filter: () => true, warningFilter: () => true });
	ignore_map.clear();
}

describe('is_ignored', () => {
	let node;

	beforeEach(() => {
		node = { type: 'Fake' };
	});

	it('returns true in dev mode when the code is in an ignore set for the node', () => {
		setup(true);
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false in dev mode when the code is not ignored', () => {
		setup(true);
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		setup(true);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false for a different node than the one registered', () => {
		setup(true);
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored({ type: 'Other' }, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		setup(false);
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('checks across multiple ignore sets', () => {
		setup(true);
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b', 'code_c'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'code_c')).toBe(true);
		expect(is_ignored(node, 'code_d')).toBe(false);
	});

	it('returns false for an empty list of ignore sets', () => {
		setup(true);
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false for an empty ignore set', () => {
		setup(true);
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('reflects dev mode changes via reset', () => {
		setup(true);
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		reset({ dev: false, filename: 'Test.svelte', warning_filter: () => true, warningFilter: () => true });
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
