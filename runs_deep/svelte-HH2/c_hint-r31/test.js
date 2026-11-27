import { describe, it, expect } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	adjust({ dev: value, runes: false });
}

describe('is_ignored', () => {
	it('returns false when dev is false even if the code is ignored', () => {
		ignore_map.clear();
		setDev(false);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns true in dev mode when the code is in an ignore set for the node', () => {
		ignore_map.clear();
		setDev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
		ignore_map.clear();
		setDev(false);
	});

	it('returns false in dev mode when the node has no entry', () => {
		ignore_map.clear();
		setDev(true);
		expect(is_ignored({}, 'some_code')).toBe(false);
		setDev(false);
	});

	it('returns false in dev mode when the code is not in any set', () => {
		ignore_map.clear();
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
		ignore_map.clear();
		setDev(false);
	});

	it('returns true if any of several sets contains the code', () => {
		ignore_map.clear();
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'z'])]);
		expect(is_ignored(node, 'z')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'w')).toBe(false);
		ignore_map.clear();
		setDev(false);
	});

	it('returns false for an empty array of sets', () => {
		ignore_map.clear();
		setDev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.clear();
		setDev(false);
	});

	it('distinguishes between different nodes', () => {
		ignore_map.clear();
		setDev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['x'])]);
		expect(is_ignored(a, 'x')).toBe(true);
		expect(is_ignored(b, 'x')).toBe(false);
		ignore_map.clear();
		setDev(false);
	});
});
