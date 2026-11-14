import { describe, it, expect, vi } from 'vitest';
// await_block is exported under the name "await", so the team imports the
// whole module and calls $.await, the same way compiled Svelte code does.
import * as $ from '../packages/svelte/src/internal/server/index.js';
import { BLOCK_OPEN, BLOCK_OPEN_ELSE } from '../packages/svelte/src/internal/server/hydration.js';

// await_block only calls renderer.push, so a fake renderer that records
// what was pushed is enough to observe its output.
function fakeRenderer() {
	const out = [];
	return { out, push: (s) => out.push(s) };
}

describe('await_block (via $.await)', () => {
	it('opens a pending block and runs pending_fn for a promise', () => {
		const r = fakeRenderer();
		const pending = vi.fn();
		const then = vi.fn();
		$.await(r, Promise.resolve(1), pending, then);
		expect(r.out).toEqual([BLOCK_OPEN]);
		expect(pending).toHaveBeenCalledTimes(1);
		expect(then).not.toHaveBeenCalled();
	});

	it('handles a promise with no pending_fn', () => {
		const r = fakeRenderer();
		const then = vi.fn();
		expect(() => $.await(r, Promise.resolve(1), null, then)).not.toThrow();
		expect(r.out).toEqual([BLOCK_OPEN]);
		expect(then).not.toHaveBeenCalled();
	});

	it('attaches a rejection handler so a rejected promise is not left unhandled', () => {
		const r = fakeRenderer();
		const promise = Promise.reject(new Error('boom'));
		const thenSpy = vi.spyOn(promise, 'then');
		$.await(r, promise, null, null);
		expect(thenSpy).toHaveBeenCalledWith(null, expect.any(Function));
	});

	it('opens an else block and passes a plain value to then_fn', () => {
		const r = fakeRenderer();
		const pending = vi.fn();
		const then = vi.fn();
		$.await(r, 42, pending, then);
		expect(r.out).toEqual([BLOCK_OPEN_ELSE]);
		expect(then).toHaveBeenCalledWith(42);
		expect(pending).not.toHaveBeenCalled();
	});

	it('does nothing for a plain value when there is no then_fn', () => {
		const r = fakeRenderer();
		expect(() => $.await(r, 42, null, null)).not.toThrow();
		expect(r.out).toEqual([]);
	});
});
