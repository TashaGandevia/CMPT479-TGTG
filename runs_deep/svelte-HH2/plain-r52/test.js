import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({ dev, filename: 'Component.svelte', warning: () => true });
	ignore_map.clear();
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('returns false when the node has no entry in ignore_map', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when the node has a matching code in dev mode', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when any one of several sets contains the code', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'target'])]);
		expect(is_ignored(node, 'target')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('returns false when the ignore list is empty', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for empty sets', () => {
		const node = { type: 'Fake' };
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

	it('returns false when not in dev mode even if the code is ignored', () => {
		setup(false);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns a boolean value', () => {
		const node = { type: 'Fake' };
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
		ignore_map.set(node, [new Set(['x'])]);
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
	});
});
