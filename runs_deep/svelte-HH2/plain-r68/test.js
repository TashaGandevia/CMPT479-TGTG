import { describe, it, expect, beforeEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

function setup(dev) {
	reset({
		dev,
		filename: 'test.svelte',
		warning: () => true,
		runes: false
	});
}

describe('is_ignored', () => {
	beforeEach(() => {
		setup(true);
	});

	it('returns false when the node is not in the ignore map', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when the code is in the node ignore set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true when at least one of several sets contains the code', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['some_code', 'c'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('returns false for an empty list of sets', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for an empty set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set()]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('distinguishes nodes by identity', () => {
		const a = { type: 'Fake' };
		const b = { type: 'Fake' };
		ignore_map.set(a, [new Set(['some_code'])]);
		expect(is_ignored(a, 'some_code')).toBe(true);
		expect(is_ignored(b, 'some_code')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		setup(false);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});
});
