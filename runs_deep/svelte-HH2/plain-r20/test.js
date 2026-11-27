import { describe, it, expect } from 'vitest';
import { is_ignored, adjust, ignore_map } from '../packages/svelte/src/compiler/state.js';

describe('is_ignored', () => {
	const cleanup = () => {
		ignore_map.clear();
		adjust({ dev: false, runes: false });
	};

	it('returns false when dev is false, even if the code is ignored', () => {
		try {
			const node = {};
			ignore_map.set(node, [new Set(['some_code'])]);
			adjust({ dev: false, runes: false });
			expect(is_ignored(node, 'some_code')).toBe(false);
		} finally {
			cleanup();
		}
	});

	it('returns true in dev mode when the node has the code in an ignore set', () => {
		try {
			const node = {};
			ignore_map.set(node, [new Set(['some_code'])]);
			adjust({ dev: true, runes: false });
			expect(is_ignored(node, 'some_code')).toBe(true);
		} finally {
			cleanup();
		}
	});

	it('returns false in dev mode when the node is not in the ignore map', () => {
		try {
			adjust({ dev: true, runes: false });
			expect(is_ignored({}, 'some_code')).toBe(false);
		} finally {
			cleanup();
		}
	});

	it('returns false in dev mode when the code is not in any ignore set', () => {
		try {
			const node = {};
			ignore_map.set(node, [new Set(['other_code'])]);
			adjust({ dev: true, runes: false });
			expect(is_ignored(node, 'some_code')).toBe(false);
		} finally {
			cleanup();
		}
	});

	it('returns true if any one of several ignore sets contains the code', () => {
		try {
			const node = {};
			ignore_map.set(node, [new Set(['a']), new Set(['b']), new Set(['c', 'some_code'])]);
			adjust({ dev: true, runes: false });
			expect(is_ignored(node, 'some_code')).toBe(true);
			expect(is_ignored(node, 'a')).toBe(true);
			expect(is_ignored(node, 'zzz')).toBe(false);
		} finally {
			cleanup();
		}
	});

	it('returns false for a node with an empty list of ignore sets', () => {
		try {
			const node = {};
			ignore_map.set(node, []);
			adjust({ dev: true, runes: false });
			expect(is_ignored(node, 'some_code')).toBe(false);
		} finally {
			cleanup();
		}
	});

	it('distinguishes between different nodes', () => {
		try {
			const a = {};
			const b = {};
			ignore_map.set(a, [new Set(['code'])]);
			adjust({ dev: true, runes: false });
			expect(is_ignored(a, 'code')).toBe(true);
			expect(is_ignored(b, 'code')).toBe(false);
		} finally {
			cleanup();
		}
	});
});
