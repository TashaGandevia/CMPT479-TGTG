import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { applyRef } from '../src/diff/index.js';
import options from '../src/options.js';

describe('applyRef', () => {
	let originalCatchError;
	let catchErrorMock;

	beforeEach(() => {
		originalCatchError = options._catchError;
		catchErrorMock = vi.fn();
		options._catchError = catchErrorMock;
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
			expect(catchErrorMock).not.toHaveBeenCalled();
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

		it('reports errors to options._catchError with the vnode when ref is invalid', () => {
			const vnode = { type: 'div' };
			applyRef(null, {}, vnode);
			expect(catchErrorMock).toHaveBeenCalledTimes(1);
			const [err, passedVNode] = catchErrorMock.mock.calls[0];
			expect(err).toBeInstanceOf(TypeError);
			expect(passedVNode).toBe(vnode);
		});

		it('reports errors thrown by a setter on current', () => {
			const error = new Error('setter failed');
			const ref = {
				set current(v) {
					throw error;
				}
			};
			const vnode = {};
			applyRef(ref, 1, vnode);
			expect(catchErrorMock).toHaveBeenCalledWith(error, vnode);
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

		it('calls the function with null when there is no previous cleanup', () => {
			const ref = vi.fn();
			applyRef(ref, null, {});
			expect(ref).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledWith(null);
		});

		it('stores the returned cleanup function on ref._unmount', () => {
			const cleanup = vi.fn();
			const ref = vi.fn(() => cleanup);
			applyRef(ref, {}, {});
			expect(ref._unmount).toBe(cleanup);
			expect(cleanup).not.toHaveBeenCalled();
		});

		it('stores undefined in _unmount when ref returns nothing', () => {
			const ref = vi.fn();
			applyRef(ref, {}, {});
			expect('_unmount' in ref).toBe(true);
			expect(ref._unmount).toBeUndefined();
		});

		it('calls previous cleanup and then ref again when value is non-null', () => {
			const order = [];
			const cleanup1 = vi.fn(() => order.push('cleanup1'));
			const cleanup2 = vi.fn();
			const ref = vi.fn(v => {
				order.push('ref:' + v);
				return ref.mock.calls.length === 1 ? cleanup1 : cleanup2;
			});

			applyRef(ref, 'a', {});
			applyRef(ref, 'b', {});

			expect(order).toEqual(['ref:a', 'cleanup1', 'ref:b']);
			expect(cleanup1).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledTimes(2);
			expect(ref._unmount).toBe(cleanup2);
		});

		it('calls cleanup but does not call ref when value is null and a cleanup exists', () => {
			const cleanup = vi.fn();
			const ref = vi.fn(() => cleanup);

			applyRef(ref, {}, {});
			expect(ref).toHaveBeenCalledTimes(1);

			applyRef(ref, null, {});
			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledTimes(1);
		});

		it('treats undefined value like null when a cleanup exists (loose comparison)', () => {
			const cleanup = vi.fn();
			const ref = vi.fn(() => cleanup);

			applyRef(ref, {}, {});
			applyRef(ref, undefined, {});

			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledTimes(1);
		});

		it('still calls ref with a falsy but non-null value after cleanup', () => {
			const cleanup = vi.fn();
			const ref = vi.fn(() => cleanup);

			applyRef(ref, {}, {});
			applyRef(ref, 0, {});

			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledTimes(2);
			expect(ref).toHaveBeenLastCalledWith(0);
		});

		it('calls ref when previous _unmount is not a function, even with null value', () => {
			const ref = vi.fn();
			ref._unmount = 'not a function';
			applyRef(ref, null, {});
			expect(ref).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledWith(null);
		});

		it('does not throw nor call catchError on success', () => {
			const ref = vi.fn();
			expect(() => applyRef(ref, {}, {})).not.toThrow();
			expect(catchErrorMock).not.toHaveBeenCalled();
		});

		it('reports errors thrown by the ref function', () => {
			const error = new Error('ref failed');
			const ref = vi.fn(() => {
				throw error;
			});
			const vnode = { type: 'span' };

			expect(() => applyRef(ref, {}, vnode)).not.toThrow();
			expect(catchErrorMock).toHaveBeenCalledTimes(1);
			expect(catchErrorMock).toHaveBeenCalledWith(error, vnode);
		});

		it('reports errors thrown by the cleanup function and does not call ref again', () => {
			const error = new Error('cleanup failed');
			const ref = vi.fn();
			ref._unmount = vi.fn(() => {
				throw error;
			});
			const vnode = {};

			expect(() => applyRef(ref, {}, vnode)).not.toThrow();
			expect(catchErrorMock).toHaveBeenCalledWith(error, vnode);
			expect(ref).not.toHaveBeenCalled();
		});
	});
});
