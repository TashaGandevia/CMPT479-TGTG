import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { applyRef } from '../src/diff/index.js';
import options from '../src/options.js';

describe('applyRef', () => {
	let originalCatchError;
	let catchSpy;

	beforeEach(() => {
		originalCatchError = options._catchError;
		catchSpy = vi.fn();
		options._catchError = catchSpy;
	});

	afterEach(() => {
		options._catchError = originalCatchError;
	});

	it('sets current on object refs', () => {
		const ref = { current: null };
		const value = {};
		applyRef(ref, value, {});
		expect(ref.current).toBe(value);
	});

	it('resets current to null on object refs', () => {
		const ref = { current: {} };
		applyRef(ref, null, {});
		expect(ref.current).toBeNull();
	});

	it('calls function refs with the value', () => {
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

	it('calls function refs with null when no cleanup was stored', () => {
		const ref = vi.fn();
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(null);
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

	it('calls cleanup but not the ref when value is null and cleanup exists', () => {
		const cleanup = vi.fn();
		const ref = vi.fn();
		ref._unmount = cleanup;

		applyRef(ref, null, {});

		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
		expect(ref._unmount).toBe(cleanup);
	});

	it('calls cleanup but not the ref when value is undefined and cleanup exists', () => {
		const cleanup = vi.fn();
		const ref = vi.fn();
		ref._unmount = cleanup;

		applyRef(ref, undefined, {});

		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('stores undefined when the ref returns a non-function', () => {
		const ref = vi.fn(() => undefined);
		applyRef(ref, {}, {});
		expect(ref._unmount).toBeUndefined();
	});

	it('does not call options._catchError on success', () => {
		applyRef({ current: null }, {}, {});
		applyRef(vi.fn(), {}, {});
		expect(catchSpy).not.toHaveBeenCalled();
	});

	it('forwards errors thrown by a function ref to options._catchError', () => {
		const error = new Error('boom');
		const vnode = { type: 'div' };
		const ref = () => {
			throw error;
		};
		applyRef(ref, {}, vnode);
		expect(catchSpy).toHaveBeenCalledTimes(1);
		expect(catchSpy).toHaveBeenCalledWith(error, vnode);
	});

	it('forwards errors thrown by the cleanup function and skips the ref call', () => {
		const error = new Error('cleanup fail');
		const vnode = {};
		const ref = vi.fn();
		ref._unmount = () => {
			throw error;
		};
		applyRef(ref, {}, vnode);
		expect(ref).not.toHaveBeenCalled();
		expect(catchSpy).toHaveBeenCalledWith(error, vnode);
	});

	it('forwards errors for invalid object refs (null ref)', () => {
		const vnode = {};
		applyRef(null, {}, vnode);
		expect(catchSpy).toHaveBeenCalledTimes(1);
		expect(catchSpy.mock.calls[0][0]).toBeInstanceOf(TypeError);
		expect(catchSpy.mock.calls[0][1]).toBe(vnode);
	});

	it('does not throw when the ref throws', () => {
		const ref = () => {
			throw new Error('x');
		};
		expect(() => applyRef(ref, {}, {})).not.toThrow();
	});
});
