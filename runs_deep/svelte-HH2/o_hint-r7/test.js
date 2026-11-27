import { describe, it, expect } from 'vitest';
import {
	is_ignored,
	ignore_map,
	reset,
	adjust
} from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	reset({ filename: 'test.svelte', dev: value });
	adjust({ dev: value, runes: false });
}

describe('is_ignored', () => {
	it('returns true in dev mode when the node has a matching ignored code', () => {
		setDev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the code is not in any set', () => {
		setDev(true);
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		setDev(true);
		expect(is_ignored({ type: 'Unknown' }, 'code_a')).toBe(false);
	});

	it('returns true if any of the sets contains the code', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'y')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(false);
	});

	it('returns false when the node has an empty list of sets', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false when not in dev mode, even with a matching code', () => {
		setDev(false);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns a strict boolean', () => {
		setDev(true);
		const node = {};
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
		expect(is_ignored({}, 'nope')).toBe(false);
	});

	it('distinguishes nodes by identity', () => {
		setDev(true);
		const a = {};
		const b = {};
		ignore_map.set(a, [new Set(['code_a'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});
});
