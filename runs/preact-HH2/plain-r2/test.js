import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { h, render, options } from 'preact';
import { useState } from '../hooks/src/index.js';

describe('invokeOrReturn (via useState)', () => {
	let prevDebounce;
	let parent;

	beforeEach(() => {
		prevDebounce = options.debounceRendering;
		// Make re-renders synchronous
		options.debounceRendering = cb => cb();
		parent =
			typeof document !== 'undefined' ? document.createElement('div') : {};
	});

	afterEach(() => {
		options.debounceRendering = prevDebounce;
		try {
			render(null, parent);
		} catch (e) {
			// ignore cleanup errors
		}
	});

	function setup(initial) {
		const result = {};
		function Comp() {
			const [state, setState] = useState(initial);
			result.state = state;
			result.setState = setState;
			result.renders = (result.renders || 0) + 1;
			return null;
		}
		render(h(Comp, null), parent);
		return result;
	}

	it('returns a non-function initial state as-is', () => {
		expect(setup(5).state).toBe(5);
		expect(setup('abc').state).toBe('abc');
		expect(setup(0).state).toBe(0);
		expect(setup(null).state).toBe(null);
		expect(setup(undefined).state).toBe(undefined);
		expect(setup(false).state).toBe(false);
	});

	it('returns the same object reference for object initial state', () => {
		const obj = { a: 1 };
		expect(setup(obj).state).toBe(obj);
		const arr = [1, 2];
		expect(setup(arr).state).toBe(arr);
	});

	it('invokes a function initial state and uses its return value', () => {
		const init = vi.fn(() => 42);
		const r = setup(init);
		expect(r.state).toBe(42);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('calls the lazy initializer with undefined as argument', () => {
		const init = vi.fn(() => 'x');
		setup(init);
		expect(init).toHaveBeenCalledWith(undefined);
	});

	it('only calls the lazy initializer once across re-renders', () => {
		const init = vi.fn(() => 1);
		const r = setup(init);
		r.setState(2);
		r.setState(3);
		expect(init).toHaveBeenCalledTimes(1);
		expect(r.state).toBe(3);
	});

	it('returns a non-function action as the new state', () => {
		const r = setup(1);
		r.setState(10);
		expect(r.state).toBe(10);
		r.setState('hello');
		expect(r.state).toBe('hello');
		const obj = { z: 1 };
		r.setState(obj);
		expect(r.state).toBe(obj);
	});

	it('can set falsy values', () => {
		const r = setup(1);
		r.setState(0);
		expect(r.state).toBe(0);
		r.setState(null);
		expect(r.state).toBe(null);
		r.setState(undefined);
		expect(r.state).toBe(undefined);
		r.setState(false);
		expect(r.state).toBe(false);
	});

	it('invokes a function action with the current state and uses the result', () => {
		const r = setup(1);
		const updater = vi.fn(prev => prev + 1);
		r.setState(updater);
		expect(updater).toHaveBeenCalledWith(1);
		expect(r.state).toBe(2);
		r.setState(updater);
		expect(updater).toHaveBeenLastCalledWith(2);
		expect(r.state).toBe(3);
	});

	it('stores a function as state when wrapped in an updater', () => {
		const r = setup(0);
		const fn = () => 'inner';
		r.setState(() => fn);
		expect(r.state).toBe(fn);
	});

	it('passes the previous state to the updater when state is an object', () => {
		const initial = { count: 1 };
		const r = setup(initial);
		let received;
		r.setState(prev => {
			received = prev;
			return { count: prev.count + 1 };
		});
		expect(received).toBe(initial);
		expect(r.state).toEqual({ count: 2 });
	});
});
