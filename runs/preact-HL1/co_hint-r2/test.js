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
	});

	it('sets current to null on an object ref', () => {
		const ref = { current: {} };
		applyRef(ref, null, {});
		expect(ref.current).toBeNull();
	});

	it('calls a function ref with the value', () => {
		const ref = vi.fn();
		const value = {};
		applyRef(ref, value, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(value);
		expect(options._catchError).not.toHaveBeenCalled();
	});

	it('stores the cleanup function returned by the ref on ref._unmount', () => {
		const cleanup = vi.fn();
		const ref = vi.fn(() => cleanup);
		applyRef(ref, {}, {});
		expect(ref._unmount).toBe(cleanup);
		expect(cleanup).not.toHaveBeenCalled();
	});

	it('calls the previous cleanup before calling the ref again', () => {
		const order = [];
		const cleanup = vi.fn(() => order.push('cleanup'));
		const ref = vi.fn(() => {
			order.push('ref');
			return cleanup;
		});
		applyRef(ref, 'a', {});
		applyRef(ref, 'b', {});
		expect(order).toEqual(['ref', 'cleanup', 'ref']);
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledTimes(2);
		expect(ref).toHaveBeenLastCalledWith('b');
	});

	it('calls the cleanup but not the ref when value is null and a cleanup exists', () => {
		const cleanup = vi.fn();
		const ref = vi.fn(() => cleanup);
		applyRef(ref, {}, {});
		ref.mockClear();
		applyRef(ref, null, {});
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('calls the cleanup but not the ref when value is undefined and a cleanup exists', () => {
		const cleanup = vi.fn();
		const ref = vi.fn(() => cleanup);
		applyRef(ref, {}, {});
		ref.mockClear();
		applyRef(ref, undefined, {});
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('calls the ref with null when no cleanup function exists', () => {
		const ref = vi.fn();
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(null);
	});

	it('calls the ref with null again if previous call returned a non-function', () => {
		const ref = vi.fn(() => 'not a function');
		applyRef(ref, {}, {});
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(2);
		expect(ref).toHaveBeenLastCalledWith(null);
	});

	it('reports errors thrown by a function ref to options._catchError with the vnode', () => {
		const error = new Error('boom');
		const ref = () => {
			throw error;
		};
		const vnode = { type: 'div' };
		expect(() => applyRef(ref, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledTimes(1);
		expect(options._catchError).toHaveBeenCalledWith(error, vnode);
	});

	it('reports errors thrown by a cleanup function to options._catchError', () => {
		const error = new Error('cleanup failed');
		const ref = vi.fn(() => () => {
			throw error;
		});
		const vnode = { type: 'span' };
		applyRef(ref, {}, vnode);
		expect(() => applyRef(ref, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledWith(error, vnode);
		// ref should not have been called a second time because cleanup threw first
		expect(ref).toHaveBeenCalledTimes(1);
	});

	it('reports errors when the ref is null/undefined (cannot set current)', () => {
		const vnode = {};
		expect(() => applyRef(null, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledTimes(1);
		const [err, passedVnode] = options._catchError.mock.calls[0];
		expect(err).toBeInstanceOf(TypeError);
		expect(passedVnode).toBe(vnode);
	});
});
