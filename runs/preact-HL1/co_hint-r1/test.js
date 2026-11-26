import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { applyRef } from '../src/diff/index.js';
import options from '../src/options.js';

describe('applyRef', () => {
	let originalCatchError;

	beforeEach(() => {
		originalCatchError = options._catchError;
		options._catchError = vi.fn();
	});

	afterEach(() => {
		options._catchError = originalCatchError;
	});

	describe('object refs', () => {
		it('sets current to the given value', () => {
			const ref = { current: null };
			const value = { id: 1 };
			applyRef(ref, value, {});
			expect(ref.current).toBe(value);
			expect(options._catchError).not.toHaveBeenCalled();
		});

		it('sets current to null when value is null', () => {
			const ref = { current: { a: 1 } };
			applyRef(ref, null, {});
			expect(ref.current).toBeNull();
		});

		it('sets current to undefined when value is undefined', () => {
			const ref = { current: 5 };
			applyRef(ref, undefined, {});
			expect(ref.current).toBeUndefined();
		});

		it('reports error via options._catchError when ref is null', () => {
			const vnode = { type: 'div' };
			applyRef(null, 1, vnode);
			expect(options._catchError).toHaveBeenCalledTimes(1);
			const [err, passedVNode] = options._catchError.mock.calls[0];
			expect(err).toBeInstanceOf(TypeError);
			expect(passedVNode).toBe(vnode);
		});

		it('reports error if setting current throws', () => {
			const error = new Error('frozen');
			const ref = {
				set current(v) {
					throw error;
				}
			};
			const vnode = {};
			applyRef(ref, 1, vnode);
			expect(options._catchError).toHaveBeenCalledWith(error, vnode);
		});
	});

	describe('function refs', () => {
		it('calls the function with the value', () => {
			const ref = vi.fn();
			const value = {};
			applyRef(ref, value, {});
			expect(ref).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledWith(value);
		});

		it('calls the function with null on first call (no cleanup yet)', () => {
			const ref = vi.fn();
			applyRef(ref, null, {});
			expect(ref).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledWith(null);
		});

		it('stores returned cleanup function on ref._unmount', () => {
			const cleanup = vi.fn();
			const ref = vi.fn(() => cleanup);
			applyRef(ref, {}, {});
			expect(ref._unmount).toBe(cleanup);
			expect(cleanup).not.toHaveBeenCalled();
		});

		it('stores undefined in _unmount when ref returns nothing', () => {
			const ref = vi.fn();
			applyRef(ref, {}, {});
			expect(ref._unmount).toBeUndefined();
		});

		it('calls previous cleanup before calling ref again with a new value', () => {
			const order = [];
			const cleanup1 = vi.fn(() => order.push('cleanup1'));
			const cleanup2 = vi.fn(() => order.push('cleanup2'));
			let n = 0;
			const ref = vi.fn(v => {
				order.push('ref');
				return ++n === 1 ? cleanup1 : cleanup2;
			});

			applyRef(ref, 'a', {});
			applyRef(ref, 'b', {});

			expect(order).toEqual(['ref', 'cleanup1', 'ref']);
			expect(cleanup1).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledTimes(2);
			expect(ref).toHaveBeenLastCalledWith('b');
			expect(ref._unmount).toBe(cleanup2);
		});

		it('calls cleanup but not ref when value is null and cleanup exists', () => {
			const cleanup = vi.fn();
			const ref = vi.fn(() => cleanup);
			applyRef(ref, {}, {});
			ref.mockClear();

			applyRef(ref, null, {});

			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).not.toHaveBeenCalled();
		});

		it('calls cleanup but not ref when value is undefined and cleanup exists', () => {
			const cleanup = vi.fn();
			const ref = vi.fn(() => cleanup);
			applyRef(ref, {}, {});
			ref.mockClear();

			applyRef(ref, undefined, {});

			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).not.toHaveBeenCalled();
		});

		it('treats a non-function return value as no cleanup', () => {
			const ref = vi.fn(() => 'not a function');
			applyRef(ref, {}, {});
			expect(ref._unmount).toBe('not a function');

			applyRef(ref, null, {});
			// No cleanup function, so ref is called with null
			expect(ref).toHaveBeenCalledTimes(2);
			expect(ref).toHaveBeenLastCalledWith(null);
		});

		it('treats falsy non-null values like 0 as real values', () => {
			const cleanup = vi.fn();
			const ref = vi.fn(() => cleanup);
			applyRef(ref, {}, {});
			applyRef(ref, 0, {});
			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledTimes(2);
			expect(ref).toHaveBeenLastCalledWith(0);
		});

		it('reports error with vnode if the ref function throws', () => {
			const error = new Error('boom');
			const ref = vi.fn(() => {
				throw error;
			});
			const vnode = { type: 'span' };
			applyRef(ref, {}, vnode);
			expect(options._catchError).toHaveBeenCalledTimes(1);
			expect(options._catchError).toHaveBeenCalledWith(error, vnode);
		});

		it('reports error if cleanup throws and does not call ref again', () => {
			const error = new Error('cleanup failed');
			const cleanup = vi.fn(() => {
				throw error;
			});
			const ref = vi.fn(() => cleanup);
			applyRef(ref, {}, {});
			ref.mockClear();

			const vnode = {};
			applyRef(ref, {}, vnode);

			expect(options._catchError).toHaveBeenCalledWith(error, vnode);
			expect(ref).not.toHaveBeenCalled();
		});

		it('does not call _catchError on success', () => {
			const ref = vi.fn(() => () => {});
			applyRef(ref, {}, {});
			applyRef(ref, null, {});
			expect(options._catchError).not.toHaveBeenCalled();
		});
	});
});
