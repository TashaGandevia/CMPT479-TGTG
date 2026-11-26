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

	it('sets current on object refs', () => {
		const ref = { current: null };
		const value = { id: 1 };
		applyRef(ref, value, {});
		expect(ref.current).toBe(value);
		expect(options._catchError).not.toHaveBeenCalled();
	});

	it('sets current to null on object refs', () => {
		const ref = { current: { a: 1 } };
		applyRef(ref, null, {});
		expect(ref.current).toBe(null);
	});

	it('calls function refs with the value', () => {
		const ref = vi.fn();
		const value = {};
		applyRef(ref, value, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(value);
	});

	it('stores the cleanup function returned by a function ref', () => {
		const cleanup = vi.fn();
		const ref = vi.fn(() => cleanup);
		applyRef(ref, {}, {});
		expect(ref._unmount).toBe(cleanup);
		expect(cleanup).not.toHaveBeenCalled();
	});

	it('stores undefined when function ref returns nothing', () => {
		const ref = vi.fn();
		applyRef(ref, {}, {});
		expect(ref._unmount).toBeUndefined();
	});

	it('calls function ref with null when no cleanup exists', () => {
		const ref = vi.fn();
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(null);
	});

	it('calls function ref with undefined when no cleanup exists', () => {
		const ref = vi.fn();
		applyRef(ref, undefined, {});
		expect(ref).toHaveBeenCalledTimes(1);
	});

	it('calls the previous cleanup and then the ref again for a non-null value', () => {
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

	it('calls the cleanup but not the ref when value is null', () => {
		const cleanup = vi.fn();
		const ref = vi.fn();
		ref._unmount = cleanup;
		applyRef(ref, null, {});
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('calls the cleanup but not the ref when value is undefined', () => {
		const cleanup = vi.fn();
		const ref = vi.fn();
		ref._unmount = cleanup;
		applyRef(ref, undefined, {});
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('does not treat a non-function _unmount as cleanup', () => {
		const ref = vi.fn(() => 'result');
		ref._unmount = 'not a function';
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledWith(null);
		expect(ref._unmount).toBe('result');
	});

	it('reports errors thrown by function refs via options._catchError', () => {
		const error = new Error('boom');
		const ref = () => {
			throw error;
		};
		const vnode = { type: 'div' };
		expect(() => applyRef(ref, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledTimes(1);
		expect(options._catchError).toHaveBeenCalledWith(error, vnode);
	});

	it('reports errors thrown by the cleanup and does not call the ref', () => {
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

	it('reports errors when the ref is not assignable (null ref)', () => {
		const vnode = {};
		applyRef(null, {}, vnode);
		expect(options._catchError).toHaveBeenCalledTimes(1);
		const [err, passedVNode] = options._catchError.mock.calls[0];
		expect(err).toBeInstanceOf(TypeError);
		expect(passedVNode).toBe(vnode);
	});

	it('reports errors when assigning current throws', () => {
		const error = new Error('setter');
		const ref = {};
		Object.defineProperty(ref, 'current', {
			set() {
				throw error;
			}
		});
		const vnode = {};
		applyRef(ref, 1, vnode);
		expect(options._catchError).toHaveBeenCalledWith(error, vnode);
	});
});
