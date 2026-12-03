import { describe, it, expect, vi, afterEach } from 'vitest';
import { applyRef } from '../src/diff/index.js';
import options from '../src/options.js';

describe('applyRef', () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	describe('object refs', () => {
		it('sets current to the value', () => {
			const ref = { current: null };
			const value = { id: 1 };
			applyRef(ref, value, {});
			expect(ref.current).toBe(value);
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
	});

	describe('function refs', () => {
		it('calls the function with the value', () => {
			const ref = vi.fn();
			const value = { el: true };
			applyRef(ref, value, {});
			expect(ref).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledWith(value);
		});

		it('stores the returned cleanup function on ref._unmount', () => {
			const cleanup = vi.fn();
			const ref = vi.fn(() => cleanup);
			applyRef(ref, {}, {});
			expect(ref._unmount).toBe(cleanup);
			// cleanup must not be called yet
			expect(cleanup).not.toHaveBeenCalled();
		});

		it('stores undefined in _unmount when the ref returns nothing', () => {
			const ref = vi.fn();
			applyRef(ref, {}, {});
			expect('_unmount' in ref).toBe(true);
			expect(ref._unmount).toBeUndefined();
		});

		it('calls with null when there is no previous cleanup function', () => {
			const ref = vi.fn();
			applyRef(ref, null, {});
			expect(ref).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledWith(null);
		});

		it('calls the previous cleanup before calling the ref again with a new value', () => {
			const order = [];
			const cleanup = vi.fn(() => order.push('cleanup'));
			const newCleanup = vi.fn();
			const ref = vi.fn(() => {
				order.push('ref');
				return newCleanup;
			});
			ref._unmount = cleanup;

			const value = {};
			applyRef(ref, value, {});

			expect(order).toEqual(['cleanup', 'ref']);
			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).toHaveBeenCalledWith(value);
			expect(ref._unmount).toBe(newCleanup);
		});

		it('calls the cleanup but not the ref when value is null and a cleanup exists', () => {
			const cleanup = vi.fn();
			const ref = vi.fn();
			ref._unmount = cleanup;

			applyRef(ref, null, {});

			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).not.toHaveBeenCalled();
			expect(ref._unmount).toBe(cleanup);
		});

		it('treats undefined like null (loose comparison) when a cleanup exists', () => {
			const cleanup = vi.fn();
			const ref = vi.fn();
			ref._unmount = cleanup;

			applyRef(ref, undefined, {});

			expect(cleanup).toHaveBeenCalledTimes(1);
			expect(ref).not.toHaveBeenCalled();
		});

		it('does not treat a non-function _unmount as a cleanup', () => {
			const ref = vi.fn(() => 'not-a-function');
			ref._unmount = 'something';

			applyRef(ref, null, {});

			// _unmount is not a function so ref is called even with null value
			expect(ref).toHaveBeenCalledWith(null);
			expect(ref._unmount).toBe('not-a-function');
		});

		it('treats falsy but non-null values (0, false, "") as real values', () => {
			const cleanup = vi.fn();
			const ref = vi.fn();
			ref._unmount = cleanup;

			applyRef(ref, 0, {});
			expect(ref).toHaveBeenCalledWith(0);

			applyRef(ref, false, {});
			expect(ref).toHaveBeenCalledWith(false);

			applyRef(ref, '', {});
			expect(ref).toHaveBeenCalledWith('');
		});
	});

	describe('error handling', () => {
		it('forwards errors thrown by a function ref to options._catchError', () => {
			const spy = vi.spyOn(options, '_catchError').mockImplementation(() => {});
			const error = new Error('boom');
			const ref = () => {
				throw error;
			};
			const vnode = { type: 'div' };

			expect(() => applyRef(ref, {}, vnode)).not.toThrow();
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy).toHaveBeenCalledWith(error, vnode);
		});

		it('forwards errors thrown by the cleanup function and skips calling the ref', () => {
			const spy = vi.spyOn(options, '_catchError').mockImplementation(() => {});
			const error = new Error('cleanup failed');
			const ref = vi.fn();
			ref._unmount = () => {
				throw error;
			};
			const vnode = {};

			applyRef(ref, {}, vnode);

			expect(ref).not.toHaveBeenCalled();
			expect(spy).toHaveBeenCalledWith(error, vnode);
		});

		it('forwards errors when the ref is null/undefined (cannot set current)', () => {
			const spy = vi.spyOn(options, '_catchError').mockImplementation(() => {});
			const vnode = {};

			expect(() => applyRef(null, {}, vnode)).not.toThrow();
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy.mock.calls[0][0]).toBeInstanceOf(TypeError);
			expect(spy.mock.calls[0][1]).toBe(vnode);
		});

		it('does not call options._catchError on success', () => {
			const spy = vi.spyOn(options, '_catchError').mockImplementation(() => {});
			applyRef({ current: null }, {}, {});
			applyRef(() => {}, {}, {});
			expect(spy).not.toHaveBeenCalled();
		});
	});
});
