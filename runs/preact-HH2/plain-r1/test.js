// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, createElement } from 'preact';
import { act } from 'preact/test-utils';
import { useState, useReducer } from '../hooks/src/index.js';

function setup(initial) {
	const scratch = document.createElement('div');
	document.body.appendChild(scratch);
	const api = {};
	function App() {
		const [value, set] = useState(initial);
		api.value = value;
		api.set = set;
		return createElement('div', null, String(typeof value));
	}
	act(() => {
		render(createElement(App), scratch);
	});
	return api;
}

describe('invokeOrReturn (via useState / useReducer)', () => {
	it('returns a non-function initial state as is', () => {
		const obj = { a: 1 };
		expect(setup(5).value).toBe(5);
		expect(setup('str').value).toBe('str');
		expect(setup(obj).value).toBe(obj);
		expect(setup(null).value).toBe(null);
		expect(setup(undefined).value).toBe(undefined);
		expect(setup(0).value).toBe(0);
	});

	it('invokes a function initial state with undefined and uses the result', () => {
		const init = vi.fn(() => 42);
		const api = setup(init);
		expect(api.value).toBe(42);
		expect(init).toHaveBeenCalledTimes(1);
		expect(init).toHaveBeenCalledWith(undefined);
	});

	it('returns a plain value passed to the setter', () => {
		const api = setup(1);
		act(() => api.set(10));
		expect(api.value).toBe(10);
		act(() => api.set(0));
		expect(api.value).toBe(0);
		act(() => api.set(null));
		expect(api.value).toBe(null);
		const obj = { x: 1 };
		act(() => api.set(obj));
		expect(api.value).toBe(obj);
	});

	it('invokes a function passed to the setter with the current state', () => {
		const api = setup(1);
		const updater = vi.fn(prev => prev + 5);
		act(() => api.set(updater));
		expect(updater).toHaveBeenCalledWith(1);
		expect(api.value).toBe(6);
	});

	it('passes the latest pending state to successive functional updates', () => {
		const api = setup(0);
		act(() => {
			api.set(c => c + 1);
			api.set(c => c + 1);
			api.set(c => c * 10);
		});
		expect(api.value).toBe(20);
	});

	it('can mix values and functions', () => {
		const api = setup(1);
		act(() => {
			api.set(5);
			api.set(c => c + 1);
		});
		expect(api.value).toBe(6);
	});

	it('allows storing a function by returning it from an updater', () => {
		const api = setup(0);
		const fn = () => 'hello';
		act(() => api.set(() => fn));
		expect(api.value).toBe(fn);
		expect(typeof api.value).toBe('function');
	});

	it('uses the function result even if it is undefined', () => {
		const api = setup(3);
		act(() => api.set(() => undefined));
		expect(api.value).toBe(undefined);
	});

	it('useReducer uses its own reducer, not invokeOrReturn', () => {
		const scratch = document.createElement('div');
		document.body.appendChild(scratch);
		let state, dispatch;
		const reducer = (s, a) => s + a;
		function App() {
			[state, dispatch] = useReducer(reducer, 1);
			return createElement('div', null, String(state));
		}
		act(() => {
			render(createElement(App), scratch);
		});
		expect(state).toBe(1);
		act(() => dispatch(4));
		expect(state).toBe(5);
	});

	it('useReducer with a function initialState and no init invokes it', () => {
		const scratch = document.createElement('div');
		document.body.appendChild(scratch);
		let state;
		const initial = vi.fn(() => 'lazy');
		function App() {
			[state] = useReducer((s) => s, initial);
			return createElement('div', null, String(state));
		}
		act(() => {
			render(createElement(App), scratch);
		});
		expect(state).toBe('lazy');
		expect(initial).toHaveBeenCalledWith(undefined);
	});
});
