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
		it('sets current on an object ref', () => {
			const ref = { current: null };
			const value = { a: 1 };
			applyRef(ref, value, {});
			expect(ref.current).toBe(value);
			expect(options._catchError).not.toHaveBeenCalled();
		});

		it('sets current to null when value is null', () => {
			const ref = { current: { x: 1 } };
			applyRef(ref, null, {});
			expect(ref.current).toBeNull();
		});

		it('sets current to undefined when value is undefined', () => {
			const ref = { current: 5 };
			applyRef(ref, undefined, {});
			expect(ref.current).toBeUndefined();
		});

		it('adds current if the object ref does not have one', () => {
			const ref = {};
			applyRef(ref, 'abc', {});
			expect(ref.current).toBe('abc');
		});
	});

	describe('function refs', () => {
		it('calls the function ref with the value', () => {
			const ref = vi.fn();
			const value = {};
			applyRef(ref, value, {});
			expect(ref).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledWith(value);
		});

		it('calls the function ref with null when unmounting and no cleanup exists', () => {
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

		it('stores undefined in _unmount if ref returns nothing', () => {
			const ref = vi.fn();
			applyRef(ref, {}, {});
			expect(ref._unmount).toBeUndefined();
		});

		it('calls previous cleanup before calling ref again with a new value', () => {
			const order = [];
			const cleanup1 = vi.fn(() => order.push('cleanup1'));
			const cleanup2 = vi.fn(() => order.push('cleanup2'));
			const ref = vi
				.fn()
				.mockImplementationOnce(() => {
					order.push('ref1');
					return cleanup1;
				})
				.mockImplementationOnce(() => {
					order.push('ref2');
					return cleanup2;
				});

			const v1 = {};
			const v2 = {};
			applyRef(ref, v1, {});
			applyRef(ref, v2, {});

			expect(order).toEqual(['ref1', 'cleanup1', 'ref2']);
			expect(ref).toHaveBeenNthCalledWith(1, v1);
			expect(ref).toHaveBeenNthCalledWith(2, v2);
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

		it('calls cleanup but does not call ref when value is undefined and a cleanup exists', () => {
			const cleanup = vi.fn();
			const ref = vi.fn(() => cleanup);
			applyRef(ref, {}, {});

			applyRef(ref, undefined, {});
			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledTimes(1);
		});

		it('calls ref when a cleanup exists and value is non-null (falsy but not nullish)', () => {
			const cleanup = vi.fn();
			const ref = vi.fn(() => cleanup);
			applyRef(ref, {}, {});
			applyRef(ref, 0, {});
			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledTimes(2);
			expect(ref).toHaveBeenLastCalledWith(0);
		});

		it('does not call the catch handler on success', () => {
			applyRef(vi.fn(), {}, {});
			expect(options._catchError).not.toHaveBeenCalled();
		});
	});

	describe('error handling', () => {
		it('reports errors thrown by a function ref to options._catchError with the vnode', () => {
			const err = new Error('boom');
			const ref = vi.fn(() => {
				throw err;
			});
			const vnode = { type: 'div' };
			expect(() => applyRef(ref, {}, vnode)).not.toThrow();
			expect(options._catchError).toHaveBeenCalledTimes(1);
			expect(options._catchError).toHaveBeenCalledWith(err, vnode);
		});

		it('reports errors thrown by a cleanup function and does not call ref', () => {
			const err = new Error('cleanup failed');
			const ref = vi.fn();
			ref._unmount = () => {
				throw err;
			};
			const vnode = {};
			expect(() => applyRef(ref, {}, vnode)).not.toThrow();
			expect(options._catchError).toHaveBeenCalledWith(err, vnode);
			expect(ref).not.toHaveBeenCalled();
		});

		it('reports an error when the ref is null/undefined (cannot set current)', () => {
			const vnode = {};
			expect(() => applyRef(null, {}, vnode)).not.toThrow();
			expect(options._catchError).toHaveBeenCalledTimes(1);
			const [error, passedVnode] = options._catchError.mock.calls[0];
			expect(error).toBeInstanceOf(TypeError);
			expect(passedVnode).toBe(vnode);
		});

		it('reports an error when setting current on a frozen object ref in strict mode', () => {
			const ref = Object.freeze({ current: null });
			const vnode = {};
			applyRef(ref, {}, vnode);
			expect(options._catchError).toHaveBeenCalledTimes(1);
			expect(options._catchError.mock.calls[0][1]).toBe(vnode);
		});
	});
});
