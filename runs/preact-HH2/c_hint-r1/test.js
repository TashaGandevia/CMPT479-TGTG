import { describe, it, expect, vi } from 'vitest';
import { h, render } from 'preact';
import { useState, useReducer } from '../hooks/src/index.js';

function tick() {
	return new Promise(resolve => setTimeout(resolve, 20));
}

function setup(useHookValue) {
	const container = document.createElement('div');
	const api = { renders: 0, state: undefined, set: undefined };
	function Comp() {
		api.renders++;
		const [state, set] = useHookValue();
		api.state = state;
		api.set = set;
		return h('div', null, String(state));
	}
	render(h(Comp, null), container);
	return { api, container };
}

describe('invokeOrReturn (via useState / useReducer)', () => {
	it('returns a non-function initial state as-is', () => {
		const { api } = setup(() => useState(5));
		expect(api.state).toBe(5);
	});

	it('returns an object initial state by reference', () => {
		const obj = { a: 1 };
		const { api } = setup(() => useState(obj));
		expect(api.state).toBe(obj);
	});

	it('returns falsy non-function initial values unchanged', () => {
		expect(setup(() => useState(0)).api.state).toBe(0);
		expect(setup(() => useState(null)).api.state).toBe(null);
		expect(setup(() => useState(undefined)).api.state).toBe(undefined);
		expect(setup(() => useState('')).api.state).toBe('');
		expect(setup(() => useState(false)).api.state).toBe(false);
	});

	it('invokes a function initial state and uses its return value', () => {
		const init = vi.fn(() => 42);
		const { api } = setup(() => useState(init));
		expect(init).toHaveBeenCalledTimes(1);
		expect(api.state).toBe(42);
	});

	it('invokes a function initial state with undefined as argument', () => {
		const init = vi.fn(() => 'x');
		setup(() => useState(init));
		expect(init.mock.calls[0][0]).toBeUndefined();
	});

	it('does not invoke the initial function again on re-render', async () => {
		const init = vi.fn(() => 1);
		const { api } = setup(() => useState(init));
		api.set(2);
		await tick();
		expect(api.state).toBe(2);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('uses a non-function value passed to the setter as new state', async () => {
		const { api, container } = setup(() => useState(1));
		api.set(10);
		await tick();
		expect(api.state).toBe(10);
		expect(container.textContent).toBe('10');
	});

	it('calls a function passed to the setter with the current state', async () => {
		const { api } = setup(() => useState(1));
		const updater = vi.fn(prev => prev + 5);
		api.set(updater);
		await tick();
		expect(updater).toHaveBeenCalledWith(1);
		expect(api.state).toBe(6);
	});

	it('chains functional updates using the previous result', async () => {
		const { api } = setup(() => useState(0));
		api.set(n => n + 1);
		api.set(n => n + 1);
		api.set(n => n + 1);
		await tick();
		expect(api.state).toBe(3);
	});

	it('does not call a function result of the functional updater again', async () => {
		const { api } = setup(() => useState(0));
		const inner = vi.fn();
		api.set(() => inner);
		await tick();
		expect(api.state).toBe(inner);
		expect(inner).not.toHaveBeenCalled();
	});

	it('can set falsy values through the setter', async () => {
		const { api } = setup(() => useState(7));
		api.set(0);
		await tick();
		expect(api.state).toBe(0);
		api.set(null);
		await tick();
		expect(api.state).toBe(null);
		api.set(undefined);
		await tick();
		expect(api.state).toBe(undefined);
	});

	it('works as reducer for useState: useReducer with custom reducer does not use it', async () => {
		const reducer = vi.fn((s, a) => s + a);
		const { api } = setup(() => useReducer(reducer, 1));
		api.set(2);
		await tick();
		expect(reducer).toHaveBeenCalledWith(1, 2);
		expect(api.state).toBe(3);
	});
});
