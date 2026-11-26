import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { applyRef } from '../src/diff/index.js';
import options from '../src/options';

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
			const value = {};
			applyRef(ref, value, {});
			expect(ref.current).toBe(value);
			expect(options._catchError).not.toHaveBeenCalled();
		});

		it('sets current to null', () => {
			const ref = { current: {} };
			applyRef(ref, null, {});
			expect(ref.current).toBeNull();
		});

		it('sets current to undefined', () => {
			const ref = { current: {} };
			applyRef(ref, undefined, {});
			expect(ref.current).toBeUndefined();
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

		it('stores the returned cleanup function on ref._unmount', () => {
			const cleanup = vi.fn();
			const ref = vi.fn(() => cleanup);
			applyRef(ref, {}, {});
			expect(ref._unmount).toBe(cleanup);
			expect(cleanup).not.toHaveBeenCalled();
		});

		it('stores a non-function return value as _unmount without error', () => {
			const ref = vi.fn(() => 'nope');
			applyRef(ref, {}, {});
			expect(ref._unmount).toBe('nope');
			expect(options._catchError).not.toHaveBeenCalled();
		});

		it('calls ref with null when there is no previous cleanup', () => {
			const ref = vi.fn();
			applyRef(ref, null, {});
			expect(ref).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledWith(null);
		});

		it('calls ref with undefined when there is no previous cleanup', () => {
			const ref = vi.fn();
			applyRef(ref, undefined, {});
			expect(ref).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledWith(undefined);
		});

		it('calls previous cleanup before invoking ref again with a value', () => {
			const order = [];
			const newCleanup = () => order.push('new-cleanup');
			const ref = vi.fn(() => {
				order.push('ref');
				return newCleanup;
			});
			const oldCleanup = vi.fn(() => order.push('old-cleanup'));
			ref._unmount = oldCleanup;

			const value = {};
			applyRef(ref, value, {});

			expect(oldCleanup).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledWith(value);
			expect(order).toEqual(['old-cleanup', 'ref']);
			expect(ref._unmount).toBe(newCleanup);
		});

		it('calls cleanup but not ref when value is null and cleanup exists', () => {
			const ref = vi.fn();
			const cleanup = vi.fn();
			ref._unmount = cleanup;

			applyRef(ref, null, {});

			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).not.toHaveBeenCalled();
		});

		it('calls cleanup but not ref when value is undefined and cleanup exists', () => {
			const ref = vi.fn();
			const cleanup = vi.fn();
			ref._unmount = cleanup;

			applyRef(ref, undefined, {});

			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).not.toHaveBeenCalled();
		});

		it('calls ref with falsy but non-null values even if cleanup exists', () => {
			const ref = vi.fn();
			const cleanup = vi.fn();
			ref._unmount = cleanup;

			applyRef(ref, 0, {});

			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledWith(0);
		});

		it('does not treat a non-function _unmount as cleanup', () => {
			const ref = vi.fn();
			ref._unmount = 'not a function';
			applyRef(ref, null, {});
			expect(ref).toHaveBeenCalledWith(null);
		});
	});

	describe('error handling', () => {
		it('reports errors thrown by a function ref', () => {
			const error = new Error('boom');
			const ref = vi.fn(() => {
				throw error;
			});
			const vnode = { type: 'div' };

			expect(() => applyRef(ref, {}, vnode)).not.toThrow();
			expect(options._catchError).toHaveBeenCalledTimes(1);
			expect(options._catchError).toHaveBeenCalledWith(error, vnode);
		});

		it('reports errors thrown by a cleanup function and skips ref', () => {
			const error = new Error('cleanup failed');
			const ref = vi.fn();
			ref._unmount = () => {
				throw error;
			};
			const vnode = {};

			applyRef(ref, {}, vnode);

			expect(ref).not.toHaveBeenCalled();
			expect(options._catchError).toHaveBeenCalledWith(error, vnode);
		});

		it('reports an error when ref is null/undefined', () => {
			const vnode = {};
			expect(() => applyRef(null, {}, vnode)).not.toThrow();
			expect(options._catchError).toHaveBeenCalledTimes(1);
			const [err, passedVNode] = options._catchError.mock.calls[0];
			expect(err).toBeInstanceOf(TypeError);
			expect(passedVNode).toBe(vnode);
		});

		it('reports an error when setting current throws', () => {
			const error = new Error('readonly');
			const ref = {};
			Object.defineProperty(ref, 'current', {
				set() {
					throw error;
				}
			});
			const vnode = {};
			applyRef(ref, {}, vnode);
			expect(options._catchError).toHaveBeenCalledWith(error, vnode);
		});

		it('does not call _catchError on success', () => {
			applyRef(vi.fn(), {}, {});
			applyRef({ current: null }, {}, {});
			expect(options._catchError).not.toHaveBeenCalled();
		});
	});
});
