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

	it('calls a function ref with the value and stores its return value as _unmount', () => {
		const cleanup = vi.fn();
		const ref = vi.fn(() => cleanup);
		const value = {};
		applyRef(ref, value, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(value);
		expect(ref._unmount).toBe(cleanup);
		expect(cleanup).not.toHaveBeenCalled();
	});

	it('calls a function ref with null when there is no previous cleanup', () => {
		const ref = vi.fn();
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(null);
		expect(ref._unmount).toBeUndefined();
	});

	it('calls the previous cleanup and then the ref again when value is not null', () => {
		const order = [];
		const oldCleanup = vi.fn(() => order.push('cleanup'));
		const newCleanup = vi.fn();
		const ref = vi.fn(() => {
			order.push('ref');
			return newCleanup;
		});
		ref._unmount = oldCleanup;
		const value = {};

		applyRef(ref, value, {});

		expect(oldCleanup).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(value);
		expect(order).toEqual(['cleanup', 'ref']);
		expect(ref._unmount).toBe(newCleanup);
	});

	it('calls the previous cleanup but not the ref when value is null', () => {
		const oldCleanup = vi.fn();
		const ref = vi.fn();
		ref._unmount = oldCleanup;

		applyRef(ref, null, {});

		expect(oldCleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
		expect(ref._unmount).toBe(oldCleanup);
	});

	it('calls the previous cleanup but not the ref when value is undefined', () => {
		const oldCleanup = vi.fn();
		const ref = vi.fn();
		ref._unmount = oldCleanup;

		applyRef(ref, undefined, {});

		expect(oldCleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('stores a non-function return value in _unmount and calls the ref again next time', () => {
		const ref = vi.fn(() => 'not a function');
		applyRef(ref, {}, {});
		expect(ref._unmount).toBe('not a function');

		// _unmount is not a function so ref is called even with null
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(2);
		expect(ref).toHaveBeenLastCalledWith(null);
	});

	it('does not call options._catchError on success for function refs', () => {
		const ref = vi.fn();
		applyRef(ref, {}, {});
		expect(options._catchError).not.toHaveBeenCalled();
	});

	it('reports errors thrown by a function ref to options._catchError with the vnode', () => {
		const error = new Error('boom');
		const ref = vi.fn(() => {
			throw error;
		});
		const vnode = { type: 'div' };

		expect(() => applyRef(ref, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledTimes(1);
		expect(options._catchError).toHaveBeenCalledWith(error, vnode);
	});

	it('reports errors thrown by the previous cleanup and does not call the ref', () => {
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

	it('reports errors when the ref is null/undefined', () => {
		const vnode = {};
		expect(() => applyRef(null, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledTimes(1);
		const [err, passedVnode] = options._catchError.mock.calls[0];
		expect(err).toBeInstanceOf(TypeError);
		expect(passedVnode).toBe(vnode);
	});

	it('reports errors when setting current on a frozen object ref in strict mode', () => {
		const ref = Object.freeze({ current: null });
		const vnode = {};
		applyRef(ref, {}, vnode);
		// ES modules are strict, so assignment to a frozen object throws
		expect(options._catchError).toHaveBeenCalledTimes(1);
		expect(options._catchError.mock.calls[0][1]).toBe(vnode);
		expect(ref.current).toBeNull();
	});
});
