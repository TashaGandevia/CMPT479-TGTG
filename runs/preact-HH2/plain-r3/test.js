import { describe, it, expect, vi } from 'vitest';
import { render, createElement } from 'preact';
import { useState, useReducer } from '../hooks/src/index.js';

const tick = () => new Promise(resolve => setTimeout(resolve, 0));

// Minimal fake parent. The components render null, so no real DOM is needed.
function createParent() {
	return {};
}

function setup(useHookValue) {
	const ref = { value: undefined, set: undefined, renders: 0 };
	function Comp() {
		const [value, set] = useHookValue();
		ref.value = value;
		ref.set = set;
		ref.renders++;
		return null;
	}
	render(createElement(Comp), createParent());
	return ref;
}

describe('invokeOrReturn (via useState)', () => {
	it('returns a non-function initial state as-is', () => {
		const ref = setup(() => useState(42));
		expect(ref.value).toBe(42);
	});

	it('returns the same object reference for object initial state', () => {
		const obj = { a: 1 };
		const ref = setup(() => useState(obj));
		expect(ref.value).toBe(obj);
	});

	it('returns falsy initial values unchanged', () => {
		expect(setup(() => useState(0)).value).toBe(0);
		expect(setup(() => useState(null)).value).toBe(null);
		expect(setup(() => useState(undefined)).value).toBe(undefined);
		expect(setup(() => useState('')).value).toBe('');
		expect(setup(() => useState(false)).value).toBe(false);
	});

	it('invokes a function initial state and uses its return value', () => {
		const init = vi.fn(() => 'computed');
		const ref = setup(() => useState(init));
		expect(ref.value).toBe('computed');
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('calls function initial state with undefined argument', () => {
		const init = vi.fn(() => 1);
		setup(() => useState(init));
		expect(init).toHaveBeenCalledWith(undefined);
	});

	it('only invokes lazy initial state once across re-renders', async () => {
		const init = vi.fn(() => 1);
		const ref = setup(() => useState(init));
		ref.set(2);
		await tick();
		expect(ref.renders).toBe(2);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('sets a non-function value passed to the setter', async () => {
		const ref = setup(() => useState(1));
		ref.set(5);
		await tick();
		expect(ref.value).toBe(5);
	});

	it('sets falsy values passed to the setter', async () => {
		const ref = setup(() => useState(1));
		ref.set(0);
		await tick();
		expect(ref.value).toBe(0);
		ref.set(null);
		await tick();
		expect(ref.value).toBe(null);
		ref.set(undefined);
		await tick();
		expect(ref.value).toBe(undefined);
	});

	it('calls a function passed to the setter with the current state', async () => {
		const ref = setup(() => useState(10));
		const updater = vi.fn(prev => prev + 1);
		ref.set(updater);
		await tick();
		expect(updater).toHaveBeenCalledTimes(1);
		expect(updater).toHaveBeenCalledWith(10);
		expect(ref.value).toBe(11);
	});

	it('applies successive functional updates to the latest state', async () => {
		const ref = setup(() => useState(0));
		ref.set(prev => prev + 1);
		await tick();
		ref.set(prev => prev * 10);
		await tick();
		expect(ref.value).toBe(10);
	});

	it('stores a function as state when updater returns a function', async () => {
		const ref = setup(() => useState(0));
		const fn = () => 'inner';
		ref.set(() => fn);
		await tick();
		expect(ref.value).toBe(fn);
		expect(ref.value()).toBe('inner');
	});

	it('does not call non-function objects passed to the setter', async () => {
		const ref = setup(() => useState({ a: 1 }));
		const next = { b: 2 };
		ref.set(next);
		await tick();
		expect(ref.value).toBe(next);
	});
});

describe('invokeOrReturn (via useReducer)', () => {
	it('is used for the initial state when no init function is given', () => {
		const ref = setup(() => useReducer((s, a) => s + a, 3));
		expect(ref.value).toBe(3);
	});

	it('calls a function initial state when no init function is given', () => {
		const init = vi.fn(() => 'lazy');
		const ref = setup(() => useReducer((s, a) => s + a, init));
		expect(ref.value).toBe('lazy');
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('uses the init function instead when provided', () => {
		const init = vi.fn(x => x * 2);
		const ref = setup(() => useReducer((s, a) => s + a, 4, init));
		expect(ref.value).toBe(8);
		expect(init).toHaveBeenCalledWith(4);
	});

	it('uses the custom reducer rather than invokeOrReturn for actions', async () => {
		const ref = setup(() => useReducer((s, a) => s + a, 1));
		ref.set(5);
		await tick();
		expect(ref.value).toBe(6);
	});
});
