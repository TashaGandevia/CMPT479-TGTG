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

	it('sets .current on an object ref', () => {
		const ref = { current: null };
		const value = { id: 1 };
		applyRef(ref, value, {});
		expect(ref.current).toBe(value);
		expect(options._catchError).not.toHaveBeenCalled();
	});

	it('sets .current to null on an object ref', () => {
		const ref = { current: { a: 1 } };
		applyRef(ref, null, {});
		expect(ref.current).toBeNull();
	});

	it('calls a function ref with the value', () => {
		const calls = [];
		const ref = function (v) {
			calls.push(v);
		};
		const value = {};
		applyRef(ref, value, {});
		expect(calls).toEqual([value]);
		expect(options._catchError).not.toHaveBeenCalled();
	});

	it('stores the cleanup function returned by a function ref on ref._unmount', () => {
		const cleanup = () => {};
		const ref = () => cleanup;
		applyRef(ref, {}, {});
		expect(ref._unmount).toBe(cleanup);
	});

	it('stores undefined in _unmount when function ref returns nothing', () => {
		const ref = () => {};
		applyRef(ref, {}, {});
		expect(ref._unmount).toBeUndefined();
	});

	it('calls previous cleanup before calling ref again with a new value', () => {
		const order = [];
		const cleanup = () => order.push('cleanup');
		const ref = function (v) {
			order.push('ref:' + v);
			return cleanup;
		};
		applyRef(ref, 'a', {});
		applyRef(ref, 'b', {});
		expect(order).toEqual(['ref:a', 'cleanup', 'ref:b']);
		expect(ref._unmount).toBe(cleanup);
	});

	it('calls cleanup but not the ref when value is null and cleanup exists', () => {
		const cleanup = vi.fn();
		const refCalls = [];
		const ref = function (v) {
			refCalls.push(v);
			return cleanup;
		};
		applyRef(ref, 'a', {});
		applyRef(ref, null, {});
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(refCalls).toEqual(['a']);
	});

	it('calls cleanup but not the ref when value is undefined and cleanup exists', () => {
		const cleanup = vi.fn();
		const refCalls = [];
		const ref = function (v) {
			refCalls.push(v);
			return cleanup;
		};
		applyRef(ref, 'a', {});
		applyRef(ref, undefined, {});
		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(refCalls).toEqual(['a']);
	});

	it('calls a function ref with null when it has no cleanup function', () => {
		const calls = [];
		const ref = function (v) {
			calls.push(v);
		};
		applyRef(ref, null, {});
		expect(calls).toEqual([null]);
	});

	it('calls a function ref without cleanup with null after a previous value', () => {
		const calls = [];
		const ref = function (v) {
			calls.push(v);
		};
		applyRef(ref, 'x', {});
		applyRef(ref, null, {});
		expect(calls).toEqual(['x', null]);
	});

	it('passes errors thrown by a function ref to options._catchError with the vnode', () => {
		const err = new Error('boom');
		const vnode = { type: 'div' };
		const ref = () => {
			throw err;
		};
		expect(() => applyRef(ref, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledTimes(1);
		expect(options._catchError).toHaveBeenCalledWith(err, vnode);
	});

	it('passes errors thrown by a cleanup function to options._catchError', () => {
		const err = new Error('cleanup fail');
		const vnode = {};
		const refCalls = [];
		const ref = function (v) {
			refCalls.push(v);
		};
		ref._unmount = () => {
			throw err;
		};
		applyRef(ref, 'v', vnode);
		expect(options._catchError).toHaveBeenCalledWith(err, vnode);
		// the ref itself is not called because cleanup threw first
		expect(refCalls).toEqual([]);
	});

	it('passes errors from an invalid (null) ref to options._catchError', () => {
		const vnode = {};
		expect(() => applyRef(null, {}, vnode)).not.toThrow();
		expect(options._catchError).toHaveBeenCalledTimes(1);
		const [error, passedVNode] = options._catchError.mock.calls[0];
		expect(error).toBeInstanceOf(TypeError);
		expect(passedVNode).toBe(vnode);
	});

	it('passes errors from setting .current on a frozen object ref', () => {
		const ref = Object.freeze({ current: null });
		const vnode = {};
		applyRef(ref, {}, vnode);
		expect(options._catchError).toHaveBeenCalledTimes(1);
		expect(options._catchError.mock.calls[0][1]).toBe(vnode);
	});
});
