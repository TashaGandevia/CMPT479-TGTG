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

	it('sets current on an object ref', () => {
		const ref = { current: null };
		const value = { id: 1 };
		applyRef(ref, value, {});
		expect(ref.current).toBe(value);
		expect(options._catchError).not.toHaveBeenCalled();
	});

	it('sets current to null on an object ref when value is null', () => {
		const ref = { current: { a: 1 } };
		applyRef(ref, null, {});
		expect(ref.current).toBeNull();
	});

	it('calls a function ref with the value', () => {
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

	it('stores a non-function return value as _unmount without calling it', () => {
		const ref = vi.fn(() => 42);
		applyRef(ref, {}, {});
		expect(ref._unmount).toBe(42);
	});

	it('calls the previous cleanup before calling ref again with a new value', () => {
		const order = [];
		const cleanup = vi.fn(() => order.push('cleanup'));
		const ref = vi.fn(() => {
			order.push('ref');
			return cleanup;
		});
		applyRef(ref, {}, {});
		order.length = 0;
		const newValue = {};
		applyRef(ref, newValue, {});
		expect(order).toEqual(['cleanup', 'ref']);
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenLastCalledWith(newValue);
	});

	it('calls cleanup but does not call ref when value is null and cleanup exists', () => {
		const cleanup = vi.fn();
		const ref = vi.fn(() => cleanup);
		applyRef(ref, {}, {});
		expect(ref).toHaveBeenCalledTimes(1);

		applyRef(ref, null, {});
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledTimes(1);
	});

	it('treats undefined like null when a cleanup exists', () => {
		const cleanup = vi.fn();
		const ref = vi.fn(() => cleanup);
		applyRef(ref, {}, {});
		applyRef(ref, undefined, {});
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledTimes(1);
	});

	it('calls a function ref with null when it has no cleanup function', () => {
		const ref = vi.fn();
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(null);
	});

	it('calls ref again with null if previous call returned no cleanup', () => {
		const ref = vi.fn();
		applyRef(ref, {}, {});
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(2);
		expect(ref).toHaveBeenLastCalledWith(null);
	});

	it('reports errors thrown by a function ref to options._catchError', () => {
		const error = new Error('boom');
		const ref = vi.fn(() => {
			throw error;
		});
		const vnode = { type: 'div' };
		expect(() => applyRef(ref, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledTimes(1);
		expect(options._catchError).toHaveBeenCalledWith(error, vnode);
	});

	it('reports errors thrown by a cleanup function and does not call ref', () => {
		const error = new Error('cleanup fail');
		const ref = vi.fn();
		ref._unmount = () => {
			throw error;
		};
		const vnode = {};
		applyRef(ref, {}, vnode);
		expect(ref).not.toHaveBeenCalled();
		expect(options._catchError).toHaveBeenCalledWith(error, vnode);
	});

	it('reports an error when the ref is null (cannot set current)', () => {
		const vnode = {};
		expect(() => applyRef(null, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledTimes(1);
		const [err, passedVNode] = options._catchError.mock.calls[0];
		expect(err).toBeInstanceOf(TypeError);
		expect(passedVNode).toBe(vnode);
	});

	it('reports an error when assigning current throws on an object ref', () => {
		const error = new Error('setter fail');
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
});
