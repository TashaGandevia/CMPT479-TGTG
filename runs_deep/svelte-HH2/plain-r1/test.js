import { describe, it, expect, afterEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

/**
 * Set the `dev` flag of the compiler state using whichever setter works.
 * @param {boolean} value
 */
function set_dev(value) {
	const options = {
		dev: value,
		filename: 'test.svelte',
		rootDir: undefined,
		runes: false,
		warningFilter: () => true
	};
	const attempts = [
		() => state.adjust(options),
		() => state.reset(options),
		() => state.reset({ ...options, source: '' })
	];
	for (const attempt of attempts) {
		try {
			attempt();
		} catch {
			continue;
		}
		if (!!state.dev === value) return;
	}
	throw new Error('Could not set dev state to ' + value);
}

describe('is_ignored', () => {
	afterEach(() => {
		ignore_map.clear();
	});

	it('returns true in dev mode when the node has a matching ignored code', () => {
		set_dev(true);
		const node = { type: 'Fragment' };
		ignore_map.set(node, [new Set(['a11y_missing_attribute'])]);
		expect(is_ignored(node, 'a11y_missing_attribute')).toBe(true);
	});

	it('returns false in dev mode when the code is not ignored', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'other_code')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		set_dev(true);
		expect(is_ignored({}, 'some_code')).toBe(false);
	});

	it('returns false when the node has an empty ignore stack snapshot', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('returns true if any of the sets in the snapshot contains the code', () => {
		set_dev(true);
		const node = {};
		ignore_map.set(node, [new Set(['first']), new Set(['second', 'third'])]);
		expect(is_ignored(node, 'first')).toBe(true);
		expect(is_ignored(node, 'third')).toBe(true);
		expect(is_ignored(node, 'fourth')).toBe(false);
	});

	it('returns false when not in dev mode even if the code is ignored', () => {
		set_dev(false);
		const node = {};
		ignore_map.set(node, [new Set(['some_code'])]);
		expect(is_ignored(node, 'some_code')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		set_dev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code'])]);
		ignore_map.set(b, [new Set(['other'])]);
		expect(is_ignored(a, 'code')).toBe(true);
		expect(is_ignored(b, 'code')).toBe(false);
		expect(is_ignored(b, 'other')).toBe(true);
	});

	it('always returns a boolean', () => {
		set_dev(true);
		const node = {};
		expect(is_ignored(node, 'x')).toBe(false);
		ignore_map.set(node, [new Set(['x'])]);
		expect(is_ignored(node, 'x')).toBe(true);
		set_dev(false);
		expect(typeof is_ignored(node, 'x')).toBe('boolean');
	});
});
