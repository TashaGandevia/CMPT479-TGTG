import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

function set_dev(value) {
	adjust({ dev: value, filename: 'Test.svelte', rootDir: undefined, warningFilter: undefined });
}

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		set_dev(true);
	});

	it('returns true when dev is on and the node has a set containing the code', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the code is not in any set for the node', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a']), new Set(['code_b'])]);
		expect(is_ignored(node, 'code_c')).toBe(false);
	});

	it('returns false when the node is not in the ignore map', () => {
		expect(is_ignored({}, 'code_a')).toBe(false);
	});

	it('does not confuse different nodes', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(b, 'code_a')).toBe(false);
		expect(is_ignored(a, 'code_a')).toBe(true);
	});

	it('returns false for an empty array of sets', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns true if any one of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a']), new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns a falsy value when dev is off, even if the code is registered', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		set_dev(false);
		expect(is_ignored(node, 'code_a')).toBeFalsy();
	});

	it('responds to dev being toggled back on', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		set_dev(false);
		expect(is_ignored(node, 'code_a')).toBeFalsy();
		set_dev(true);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('is case-sensitive about codes', () => {
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'CODE_A')).toBe(false);
	});
});
