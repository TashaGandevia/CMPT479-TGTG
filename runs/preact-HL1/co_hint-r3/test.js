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

	it('stores the return value of a function ref as _unmount', () => {
		const cleanup = vi.fn();
		const ref = vi.fn(() => cleanup);
		applyRef(ref, {}, {});
		expect(ref._unmount).toBe(cleanup);
		expect(cleanup).not.toHaveBeenCalled();
	});

	it('calls previous cleanup before calling the ref again with a new value', () => {
		const order = [];
		const cleanup1 = vi.fn(() => order.push('cleanup1'));
		const cleanup2 = vi.fn(() => order.push('cleanup2'));
		const ref = vi.fn(v => {
			order.push('ref:' + v);
			return v === 'a' ? cleanup1 : cleanup2;
		});

		applyRef(ref, 'a', {});
		applyRef(ref, 'b', {});

		expect(order).toEqual(['ref:a', 'cleanup1', 'ref:b']);
		expect(ref._unmount).toBe(cleanup2);
		expect(cleanup2).not.toHaveBeenCalled();
	});

	it('calls cleanup but not the ref when value is null and a cleanup exists', () => {
		const cleanup = vi.fn();
		const ref = vi.fn(() => cleanup);
		applyRef(ref, {}, {});
		ref.mockClear();

		applyRef(ref, null, {});
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('calls cleanup but not the ref when value is undefined and a cleanup exists', () => {
		const cleanup = vi.fn();
		const ref = vi.fn(() => cleanup);
		applyRef(ref, {}, {});
		ref.mockClear();

		applyRef(ref, undefined, {});
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('calls a function ref with null when it has no cleanup function', () => {
		const ref = vi.fn();
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(null);
	});

	it('calls a function ref with undefined when it has no cleanup function', () => {
		const ref = vi.fn();
		applyRef(ref, undefined, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(undefined);
	});

	it('calls the ref again with null when previous call returned a non-function', () => {
		const ref = vi.fn(() => 'not a function');
		applyRef(ref, {}, {});
		expect(ref._unmount).toBe('not a function');
		ref.mockClear();

		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(null);
	});

	it('does not call the cleanup again as a ref and works for repeated non-null values', () => {
		const cleanup = vi.fn();
		const ref = vi.fn(() => cleanup);
		applyRef(ref, 1, {});
		applyRef(ref, 2, {});
		applyRef(ref, 3, {});
		expect(ref).toHaveBeenCalledTimes(3);
		expect(cleanup).toHaveBeenCalledTimes(2);
	});

	it('reports errors thrown by a function ref via options._catchError', () => {
		const error = new Error('boom');
		const ref = () => {
			throw error;
		};
		const vnode = { type: 'div' };
		expect(() => applyRef(ref, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledTimes(1);
		expect(options._catchError).toHaveBeenCalledWith(error, vnode);
	});

	it('reports errors thrown by a cleanup function and does not call the ref', () => {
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

	it('reports errors when the ref is an invalid object (null)', () => {
		const vnode = {};
		expect(() => applyRef(null, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledTimes(1);
		const [err, passedVnode] = options._catchError.mock.calls[0];
		expect(err).toBeInstanceOf(TypeError);
		expect(passedVnode).toBe(vnode);
	});

	it('reports errors when setting current on a frozen ref object in strict mode', () => {
		const ref = Object.freeze({ current: null });
		const vnode = {};
		applyRef(ref, {}, vnode);
		// ES modules are strict, so assignment to a frozen object throws
		expect(options._catchError).toHaveBeenCalledTimes(1);
		expect(options._catchError.mock.calls[0][1]).toBe(vnode);
	});
});
