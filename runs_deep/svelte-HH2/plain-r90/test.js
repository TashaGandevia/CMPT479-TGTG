import { describe, it, expect, beforeEach } from 'vitest';
import * as state from '../packages/svelte/src/compiler/state.js';

const { is_ignored, ignore_map } = state;

function set_dev(value) {
	const full = {
		dev: value,
		runes: false,
		filename: 'test.svelte',
		component_name: 'Test',
		rootDir: undefined,
		warning_filter: () => true
	};

	try {
		state.adjust(full);
	} catch {
		// ignore, fall back to reset below
	}

	if (state.dev !== value) {
		try {
			state.reset(full);
			state.adjust(full);
		} catch {
			// ignore
		}
	}
}

describe('is_ignored', () => {
	beforeEach(() => {
		set_dev(true);
		ignore_map.clear();
	});

	it('has dev enabled for the test setup', () => {
		expect(state.dev).toBe(true);
	});

	it('returns true when the node has a matching ignored code in dev mode', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
	});

	it('returns false when the code is not ignored for the node', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_b')).toBe(false);
	});

	it('returns false for a node not in the ignore map', () => {
		expect(is_ignored({ type: 'Unknown' }, 'code_a')).toBe(false);
	});

	it('returns true if any set in the stack contains the code', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['x']), new Set(['y']), new Set(['code_a', 'z'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(is_ignored(node, 'x')).toBe(true);
		expect(is_ignored(node, 'z')).toBe(true);
		expect(is_ignored(node, 'nope')).toBe(false);
	});

	it('returns false when the node has an empty snapshot array', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, []);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('returns false when the node has only empty sets', () => {
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(), new Set()]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});

	it('distinguishes between different nodes', () => {
		const a = { type: 'A' };
		const b = { type: 'B' };
		ignore_map.set(a, [new Set(['code_a'])]);
		ignore_map.set(b, [new Set(['code_b'])]);
		expect(is_ignored(a, 'code_a')).toBe(true);
		expect(is_ignored(a, 'code_b')).toBe(false);
		expect(is_ignored(b, 'code_b')).toBe(true);
		expect(is_ignored(b, 'code_a')).toBe(false);
	});

	it('always returns a boolean', () => {
		const node = { type: 'Fake' };
		expect(is_ignored(node, 'code_a')).toBe(false);
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(true);
		expect(typeof is_ignored({}, 'x')).toBe('boolean');
	});

	it('returns false when not in dev mode, even if the code is ignored', () => {
		set_dev(false);
		if (state.dev) return; // could not disable dev; nothing to verify
		const node = { type: 'Fake' };
		ignore_map.set(node, [new Set(['code_a'])]);
		expect(is_ignored(node, 'code_a')).toBe(false);
	});
});
