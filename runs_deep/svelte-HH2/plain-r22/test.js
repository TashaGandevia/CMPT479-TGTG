import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { is_ignored, ignore_map, reset } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		reset({ dev: true, generate: 'client', filename: 'test.svelte' });
		ignore_map.clear();
	});

	afterEach(() => {
		ignore_map.clear();
	});

	it('returns true when the node has an ignore set containing the code (dev mode)', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false when the code is not in any ignore set', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['some_other_code'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'any_code')).toBe(false);
	});

	it('returns false for a node with an empty ignore list', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'any_code')).toBe(false);
	});

	it('returns true if any of multiple sets contains the code', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a']), new Set(['b', 'c']), new Set()]);
		expect(is_ignored(node, 'a')).toBe(true);
		expect(is_ignored(node, 'c')).toBe(true);
		expect(is_ignored(node, 'd')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const node1 = { type: 'One' };
		const node2 = { type: 'Two' };
		ignore_map.set(node1, [new Set(['code'])]);
		ignore_map.set(node2, [new Set(['other'])]);
		expect(is_ignored(node1, 'code')).toBe(true);
		expect(is_ignored(node2, 'code')).toBe(false);
		expect(is_ignored(node2, 'other')).toBe(true);
	});

	it('returns false when not in dev mode even if the code is in the ignore map', () => {
		reset({ dev: false, generate: 'client', filename: 'test.svelte' });
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code'])]);
		expect(is_ignored(node, 'code')).toBe(false);
	});
});
