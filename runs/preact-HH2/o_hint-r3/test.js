import { describe, it, expect, vi } from 'vitest';
import { options } from 'preact';
import { useState } from '../hooks/src/index.js';

// Drives hooks without a DOM by simulating the render lifecycle manually.
function createHarness(hookFn) {
	const component = { setState: vi.fn(), props: {}, context: {} };
	const vnode = { _component: component, __c: component, type: () => null };
	const beforeRender = options._render || options.__r;
	let result;
	return {
		component,
		render() {
			beforeRender(vnode);
			result = hookFn();
			return result;
		},
		get result() {
			return result;
		}
	};
}

describe('invokeOrReturn (via useState)', () => {
	it('returns a non-function initial state as-is', () => {
		const h = createHarness(() => useState(5));
		const [value] = h.render();
		expect(value).toBe(5);
	});

	it('returns an object initial state by identity', () => {
		const obj = { a: 1 };
		const h = createHarness(() => useState(obj));
		const [value] = h.render();
		expect(value).toBe(obj);
	});

	it('returns falsy non-function values unchanged', () => {
		for (const v of [0, '', null, undefined, false, NaN]) {
			const h = createHarness(() => useState(v));
			const [value] = h.render();
			expect(value).toBe(v);
		}
	});

	it('invokes a function initial state and returns its result', () => {
		const init = vi.fn(() => 42);
		const h = createHarness(() => useState(init));
		const [value] = h.render();
		expect(value).toBe(42);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('invokes the initial state function with undefined as argument', () => {
		const init = vi.fn(() => 'x');
		const h = createHarness(() => useState(init));
		h.render();
		expect(init.mock.calls[0][0]).toBeUndefined();
	});

	it('does not call the initial state function again on re-render', () => {
		const init = vi.fn(() => 1);
		const h = createHarness(() => useState(init));
		h.render();
		h.render();
		h.render();
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('setter with a plain value replaces state', () => {
		const h = createHarness(() => useState(1));
		const [, setState] = h.render();
		setState(2);
		expect(h.component.setState).toHaveBeenCalledTimes(1);
		const [value] = h.render();
		expect(value).toBe(2);
	});

	it('setter with a function calls it with the current state', () => {
		const h = createHarness(() => useState(10));
		const [, setState] = h.render();
		const updater = vi.fn(prev => prev + 5);
		setState(updater);
		expect(updater).toHaveBeenCalledTimes(1);
		expect(updater.mock.calls[0][0]).toBe(10);
		const [value] = h.render();
		expect(value).toBe(15);
	});

	it('chains multiple functional updates using the latest pending value', () => {
		const h = createHarness(() => useState(0));
		const [, setState] = h.render();
		setState(c => c + 1);
		setState(c => c + 1);
		setState(c => c + 1);
		const [value] = h.render();
		expect(value).toBe(3);
	});

	it('mixes plain values and functional updates', () => {
		const h = createHarness(() => useState(0));
		const [, setState] = h.render();
		setState(100);
		setState(c => c * 2);
		const [value] = h.render();
		expect(value).toBe(200);
	});

	it('can store a function as state by returning it from an updater', () => {
		const stored = () => 'stored';
		const h = createHarness(() => useState(0));
		const [, setState] = h.render();
		setState(() => stored);
		const [value] = h.render();
		expect(value).toBe(stored);
	});

	it('does not re-render when updater returns the same value', () => {
		const h = createHarness(() => useState(7));
		const [, setState] = h.render();
		setState(prev => prev);
		expect(h.component.setState).not.toHaveBeenCalled();
		setState(7);
		expect(h.component.setState).not.toHaveBeenCalled();
	});

	it('setting undefined via plain value is returned as undefined', () => {
		const h = createHarness(() => useState(3));
		const [, setState] = h.render();
		setState(undefined);
		const [value] = h.render();
		expect(value).toBeUndefined();
	});

	it('updater result of a function initializer can itself be a function-less object', () => {
		const h = createHarness(() => useState(() => ({ n: 1 })));
		const [value, setState] = h.render();
		expect(value).toEqual({ n: 1 });
		setState(prev => ({ n: prev.n + 1 }));
		const [next] = h.render();
		expect(next).toEqual({ n: 2 });
	});
});
