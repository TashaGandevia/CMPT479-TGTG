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

	it('sets .current on object refs', () => {
		const ref = { current: null };
		const value = {};
		applyRef(ref, value, {});
		expect(ref.current).toBe(value);
		expect(catchSpy).not.toHaveBeenCalled();
	});

	it('sets .current to null on object refs when value is null', () => {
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

	it('stores the return value of a function ref as _unmount', () => {
		const cleanup = vi.fn();
		const ref = vi.fn(() => cleanup);
		applyRef(ref, {}, {});
		expect(ref._unmount).toBe(cleanup);
		expect(cleanup).not.toHaveBeenCalled();
	});

	it('stores undefined in _unmount if function ref returns nothing', () => {
		const ref = vi.fn();
		applyRef(ref, {}, {});
		expect(ref._unmount).toBeUndefined();
	});

	it('calls previous cleanup before calling the ref again with a new value', () => {
		const order = [];
		const newCleanup = vi.fn();
		const ref = vi.fn(() => {
			order.push('ref');
			return newCleanup;
		});
		const oldCleanup = vi.fn(() => order.push('cleanup'));
		ref._unmount = oldCleanup;

		const value = {};
		applyRef(ref, value, {});

		expect(order).toEqual(['cleanup', 'ref']);
		expect(oldCleanup).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(value);
		expect(ref._unmount).toBe(newCleanup);
	});

	it('calls cleanup but not the ref when value is null and a cleanup exists', () => {
		const ref = vi.fn();
		const cleanup = vi.fn();
		ref._unmount = cleanup;

		applyRef(ref, null, {});

		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('treats undefined like null when a cleanup exists', () => {
		const ref = vi.fn();
		const cleanup = vi.fn();
		ref._unmount = cleanup;

		applyRef(ref, undefined, {});

		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('calls the ref with null when there is no cleanup function', () => {
		const ref = vi.fn(() => 'result');
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(null);
		expect(ref._unmount).toBe('result');
	});

	it('ignores a non-function _unmount and calls the ref', () => {
		const ref = vi.fn();
		ref._unmount = 'not a function';
		applyRef(ref, {}, {});
		expect(ref).toHaveBeenCalledTimes(1);
	});

	it('reports errors thrown by a function ref via options._catchError', () => {
		const err = new Error('boom');
		const ref = vi.fn(() => {
			throw err;
		});
		const vnode = { type: 'div' };

		expect(() => applyRef(ref, {}, vnode)).not.toThrow();
		expect(catchSpy).toHaveBeenCalledTimes(1);
		expect(catchSpy).toHaveBeenCalledWith(err, vnode);
	});

	it('reports errors thrown by the cleanup function and does not call the ref', () => {
		const err = new Error('cleanup failed');
		const ref = vi.fn();
		ref._unmount = () => {
			throw err;
		};
		const vnode = {};

		applyRef(ref, {}, vnode);

		expect(ref).not.toHaveBeenCalled();
		expect(catchSpy).toHaveBeenCalledWith(err, vnode);
	});

	it('reports errors when the ref is an invalid object (null)', () => {
		const vnode = {};
		expect(() => applyRef(null, {}, vnode)).not.toThrow();
		expect(catchSpy).toHaveBeenCalledTimes(1);
		expect(catchSpy.mock.calls[0][0]).toBeInstanceOf(TypeError);
		expect(catchSpy.mock.calls[0][1]).toBe(vnode);
	});

	it('does not call options._catchError on success', () => {
		applyRef(vi.fn(), {}, {});
		applyRef({ current: null }, {}, {});
		expect(catchSpy).not.toHaveBeenCalled();
	});
});
