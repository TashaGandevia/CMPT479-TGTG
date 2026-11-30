import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

function setDev(value) {
	try {
		state.adjust({ dev: value });
	} catch {
		// ignore, fall back below
	}
	if (state.dev !== value) {
		try {
			state.reset({
				dev: value,
				filename: 'test.svelte',
				warning_filter: () => true
			});
		} catch {
			// ignore
		}
	}
	if (state.dev !== value) {
		throw new Error('Unable to set dev flag for test');
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		state.ignore_map.clear();
		setDev(true);
	});

	it('returns true when dev is on and the node has a matching ignore code', () => {
		const node = { type: 'Fake' };
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(state.is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the code is not in the ignore set', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(state.is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for a node that is not in the ignore map', () => {
		expect(state.is_ignored({}, 'code_a')).toBe(false);
	});

	it('returns true if any set in the node snapshot contains the code', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['x']), new Set(['y', 'code_a'])]);
		expect(state.is_ignored(node, 'code_a')).toBe(true);
		expect(state.is_ignored(node, 'y')).toBe(true);
		expect(state.is_ignored(node, 'x')).toBe(true);
		expect(state.is_ignored(node, 'z')).toBe(false);
	});

	it('returns false for an empty snapshot array', () => {
		const node = {};
		state.ignore_map.set(node, []);
		expect(state.is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false when sets are empty', () => {
		const node = {};
		state.ignore_map.set(node, [new Set()]);
		expect(state.is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false when dev is off, even if the code is ignored', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['code_a'])]);
		setDev(false);
		expect(state.is_ignored(node, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = {};
		state.ignore_map.set(node, [new Set(['code_a'])]);
		expect(typeof state.is_ignored(node, 'code_a')).toBe('boolean');
		expect(typeof state.is_ignored(node, 'nope')).toBe('boolean');
		expect(typeof state.is_ignored({}, 'nope')).toBe('boolean');
		setDev(false);
		expect(typeof state.is_ignored(node, 'code_a')).toBe('boolean');
	});

	it('distinguishes between different nodes', () => {
		const a = {};
		const b = {};
		state.ignore_map.set(a, [new Set(['code_a'])]);
		expect(state.is_ignored(a, 'code_a')).toBe(true);
		expect(state.is_ignored(b, 'code_a')).toBe(false);
	});
});
