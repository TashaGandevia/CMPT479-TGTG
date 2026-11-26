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

	it('sets current on an object ref', () => {
		const ref = { current: null };
		const value = {};
		applyRef(ref, value, {});
		expect(ref.current).toBe(value);
		expect(options._catchError).not.toHaveBeenCalled();
	});

	it('sets current to null on an object ref', () => {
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

	it('calls previous cleanup before calling ref again with a new value', () => {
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
		expect(ref).toHaveBeenCalledWith(value);
		expect(ref._unmount).toBe(newCleanup);
	});

	it('calls cleanup but not ref when value is null and a cleanup exists', () => {
		const cleanup = vi.fn();
		const ref = vi.fn();
		ref._unmount = cleanup;
		applyRef(ref, null, {});
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
		expect(options._catchError).not.toHaveBeenCalled();
	});

	it('does not call ref when value is undefined and a cleanup exists', () => {
		const cleanup = vi.fn();
		const ref = vi.fn();
		ref._unmount = cleanup;
		applyRef(ref, undefined, {});
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('calls ref with null when there is no cleanup function', () => {
		const ref = vi.fn();
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(null);
	});

	it('sets _unmount to the (non-function) return value of ref', () => {
		const ref = vi.fn(() => 'not a function');
		applyRef(ref, {}, {});
		expect(ref._unmount).toBe('not a function');
		// A subsequent call should not try to invoke it as cleanup
		applyRef(ref, {}, {});
		expect(ref).toHaveBeenCalledTimes(2);
		expect(options._catchError).not.toHaveBeenCalled();
	});

	it('reports errors thrown by a function ref via options._catchError', () => {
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
		const err = new Error('cleanup fail');
		const ref = vi.fn();
		ref._unmount = () => {
			throw err;
		};
		const vnode = {};
		applyRef(ref, {}, vnode);
		expect(ref).not.toHaveBeenCalled();
		expect(options._catchError).toHaveBeenCalledWith(err, vnode);
	});

	it('reports an error when the ref is null/undefined', () => {
		const vnode = {};
		expect(() => applyRef(null, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledTimes(1);
		const [err, passedVnode] = options._catchError.mock.calls[0];
		expect(err).toBeInstanceOf(TypeError);
		expect(passedVnode).toBe(vnode);
	});
});
