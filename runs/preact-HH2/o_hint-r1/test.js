import { describe, it, expect, vi } from 'vitest';
import { render, createElement } from 'preact';
import { useState, useReducer } from '../hooks/src/index.js';

const tick = () => new Promise(r => setTimeout(r, 0));

function setup(initial) {
	const parent = {};
	const api = { renders: 0 };
	function Comp() {
		const [value, setValue] = useState(initial);
		api.value = value;
		api.set = setValue;
		api.renders++;
		return null;
	}
	render(createElement(Comp, null), parent);
	return api;
}

describe('invokeOrReturn (via useState/useReducer)', () => {
	it('returns a non-function initial state as-is', () => {
		expect(setup(5).value).toBe(5);
		expect(setup('abc').value).toBe('abc');
		expect(setup(null).value).toBe(null);
		expect(setup(undefined).value).toBe(undefined);
		expect(setup(0).value).toBe(0);
		expect(setup(false).value).toBe(false);
		const obj = {};
		expect(setup(obj).value).toBe(obj);
	});

	it('invokes a function initial state with undefined and uses its result', () => {
		const init = vi.fn(() => 42);
		const api = setup(init);
		expect(api.value).toBe(42);
		expect(init).toHaveBeenCalledTimes(1);
		expect(init).toHaveBeenCalledWith(undefined);
	});

	it('does not call the initial state function again on re-render', async () => {
		const init = vi.fn(() => 1);
		const api = setup(init);
		api.set(2);
		await tick();
		expect(api.value).toBe(2);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('sets a non-function value passed to the setter', async () => {
		const api = setup(1);
		api.set(10);
		await tick();
		expect(api.value).toBe(10);
	});

	it('sets falsy non-function values passed to the setter', async () => {
		const api = setup(1);
		api.set(0);
		await tick();
		expect(api.value).toBe(0);
		api.set(null);
		await tick();
		expect(api.value).toBe(null);
		api.set(undefined);
		await tick();
		expect(api.value).toBe(undefined);
	});

	it('calls a function passed to the setter with the current state', async () => {
		const api = setup(1);
		const updater = vi.fn(prev => prev + 5);
		api.set(updater);
		await tick();
		expect(updater).toHaveBeenCalledTimes(1);
		expect(updater).toHaveBeenCalledWith(1);
		expect(api.value).toBe(6);
	});

	it('chains multiple functional updates using the latest state', async () => {
		const api = setup(1);
		api.set(p => p + 1);
		api.set(p => p * 10);
		await tick();
		expect(api.value).toBe(20);
	});

	it('works as the reducer for useState with objects', async () => {
		const api = setup({ a: 1 });
		api.set(prev => ({ ...prev, b: 2 }));
		await tick();
		expect(api.value).toEqual({ a: 1, b: 2 });
	});

	it('useReducer with a custom reducer does not use invokeOrReturn semantics for actions', async () => {
		const parent = {};
		const seen = {};
		const reducer = (state, action) => {
			return typeof action === 'function' ? state + 100 : state + action;
		};
		function Comp() {
			const [s, dispatch] = useReducer(reducer, 0);
			seen.s = s;
			seen.dispatch = dispatch;
			return null;
		}
		render(createElement(Comp, null), parent);
		expect(seen.s).toBe(0);
		seen.dispatch(3);
		await tick();
		expect(seen.s).toBe(3);
		seen.dispatch(() => {});
		await tick();
		expect(seen.s).toBe(103);
	});

	it('useReducer with a function initialState and no init treats it via invokeOrReturn', () => {
		const parent = {};
		const seen = {};
		const initFn = vi.fn(() => 'lazy');
		function Comp() {
			const [s] = useReducer((s, a) => a, initFn);
			seen.s = s;
			return null;
		}
		render(createElement(Comp, null), parent);
		expect(seen.s).toBe('lazy');
		expect(initFn).toHaveBeenCalledWith(undefined);
	});
});
