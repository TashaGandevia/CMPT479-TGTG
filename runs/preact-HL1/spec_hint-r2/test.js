import { describe, it, expect, vi, afterEach } from 'vitest';
import { applyRef } from '../src/diff/index.js';
import options from '../src/options';

describe('applyRef', () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('sets current on an object ref', () => {
		const ref = { current: null };
		const value = { id: 1 };
		applyRef(ref, value, {});
		expect(ref.current).toBe(value);
	});

	it('sets current to null on an object ref when value is null', () => {
		const ref = { current: { a: 1 } };
		applyRef(ref, null, {});
		expect(ref.current).toBeNull();
	});

	it('calls a function ref with the value', () => {
		const ref = vi.fn();
		const value = { id: 2 };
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

	it('stores undefined in _unmount when function ref returns nothing', () => {
		const ref = vi.fn();
		applyRef(ref, {}, {});
		expect(ref._unmount).toBeUndefined();
	});

	it('calls a function ref with null when there is no previous cleanup', () => {
		const ref = vi.fn();
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(null);
	});

	it('calls a function ref with undefined when there is no previous cleanup', () => {
		const ref = vi.fn();
		applyRef(ref, undefined, {});
		expect(ref).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledWith(undefined);
	});

	it('calls previous cleanup before invoking ref again with a new value', () => {
		const calls = [];
		const cleanup1 = vi.fn(() => calls.push('cleanup1'));
		const cleanup2 = vi.fn();
		const ref = vi.fn(v => {
			calls.push('ref:' + v);
			return cleanup2;
		});
		ref._unmount = cleanup1;

		applyRef(ref, 'x', {});

		expect(calls).toEqual(['cleanup1', 'ref:x']);
		expect(ref._unmount).toBe(cleanup2);
	});

	it('calls cleanup but does not call ref when value is null and a cleanup exists', () => {
		const cleanup = vi.fn();
		const ref = vi.fn();
		ref._unmount = cleanup;

		applyRef(ref, null, {});

		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('calls cleanup but does not call ref when value is undefined and a cleanup exists', () => {
		const cleanup = vi.fn();
		const ref = vi.fn();
		ref._unmount = cleanup;

		applyRef(ref, undefined, {});

		expect(cleanup).toHaveBeenCalledTimes(1);
		expect(ref).not.toHaveBeenCalled();
	});

	it('works through a mount / update / unmount cycle', () => {
		const cleanupA = vi.fn();
		const cleanupB = vi.fn();
		const ref = vi
			.fn()
			.mockImplementationOnce(() => cleanupA)
			.mockImplementationOnce(() => cleanupB);

		applyRef(ref, 'a', {});
		expect(ref._unmount).toBe(cleanupA);

		applyRef(ref, 'b', {});
		expect(cleanupA).toHaveBeenCalledTimes(1);
		expect(ref._unmount).toBe(cleanupB);

		applyRef(ref, null, {});
		expect(cleanupB).toHaveBeenCalledTimes(1);
		expect(ref).toHaveBeenCalledTimes(2);
	});

	it('ignores a non-function _unmount property and still calls the ref', () => {
		const ref = vi.fn(() => 'not-a-function-result');
		ref._unmount = 'junk';
		applyRef(ref, null, {});
		expect(ref).toHaveBeenCalledWith(null);
		expect(ref._unmount).toBe('not-a-function-result');
	});

	it('does not add _unmount to object refs', () => {
		const ref = { current: null };
		applyRef(ref, 1, {});
		expect(ref._unmount).toBeUndefined();
	});

	it('reports errors thrown by a function ref via options._catchError', () => {
		const spy = vi.spyOn(options, '_catchError').mockImplementation(() => {});
		const error = new Error('boom');
		const vnode = { type: 'div' };
		const ref = () => {
			throw error;
		};

		expect(() => applyRef(ref, {}, vnode)).not.toThrow();
		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy).toHaveBeenCalledWith(error, vnode);
	});

	it('reports errors thrown by a previous cleanup via options._catchError', () => {
		const spy = vi.spyOn(options, '_catchError').mockImplementation(() => {});
		const error = new Error('cleanup failed');
		const vnode = {};
		const ref = vi.fn();
		ref._unmount = () => {
			throw error;
		};

		applyRef(ref, 'v', vnode);

		expect(spy).toHaveBeenCalledWith(error, vnode);
		expect(ref).not.toHaveBeenCalled();
	});

	it('reports errors when assigning current throws (frozen ref)', () => {
		const spy = vi.spyOn(options, '_catchError').mockImplementation(() => {});
		const ref = Object.freeze({ current: null });
		const vnode = {};

		// Assigning to a frozen object throws in strict mode (ES modules)
		applyRef(ref, 'x', vnode);

		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy.mock.calls[0][0]).toBeInstanceOf(TypeError);
		expect(spy.mock.calls[0][1]).toBe(vnode);
	});

	it('reports an error when ref is null', () => {
		const spy = vi.spyOn(options, '_catchError').mockImplementation(() => {});
		const vnode = {};
		applyRef(null, 'x', vnode);
		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy.mock.calls[0][0]).toBeInstanceOf(TypeError);
		expect(spy.mock.calls[0][1]).toBe(vnode);
	});

	it('does not call options._catchError on success', () => {
		const spy = vi.spyOn(options, '_catchError').mockImplementation(() => {});
		applyRef({ current: null }, 1, {});
		applyRef(() => {}, 1, {});
		expect(spy).not.toHaveBeenCalled();
	});
});
