import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { is_ignored, ignore_map, adjust } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	beforeEach(() => {
		ignore_map.clear();
		adjust({ dev: true, runes: false, component_name: 'Test', filename: 'test.svelte' });
	});

	afterEach(() => {
		ignore_map.clear();
		adjust({ dev: false, runes: false, component_name: 'Test', filename: 'test.svelte' });
	});

	it('returns false when the node is not in the ignore map', () => {
		const node = {};
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(false);
	});

	it('returns true when a set in the snapshot contains the code (dev mode)', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(true);
	});

	it('returns false when no set contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['other_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of several sets contains the code', () => {
		const node = {};
		ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'target'])]);
		expect(is_ignored(node, 'target')).toBe(true);
		expect(is_ignored(node, 'b')).toBe(true);
		expect(is_ignored(node, 'missing')).toBe(false);
	});

	it('returns false for an empty snapshot', () => {
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns false for sets that are empty', () => {
		const node = {};
		ignore_map.set(node, [new Set(), new Set()]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('only applies to the specific node', () => {
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		adjust({ dev: false, runes: false, component_name: 'Test', filename: 'test.svelte' });
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns strict booleans', () => {
		const node = {};
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(false);
		expect(is_ignored({}, 'x')).toBe(false);
	});
});
