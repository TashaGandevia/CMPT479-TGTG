// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, createElement } from 'preact';
import { act } from 'preact/test-utils';
import { useState } from '../hooks/src/index.js';

function setup(initial) {
	const scratch = document.createElement('div');
	document.body.appendChild(scratch);
	let state;
	let setState;
	function Comp() {
		const [s, set] = useState(initial);
		state = s;
		setState = set;
		return createElement('div', null, String(s));
	}
	act(() => {
		render(createElement(Comp), scratch);
	});
	return {
		scratch,
		get state() {
			return state;
		},
		set: v => act(() => setState(v))
	};
}

describe('invokeOrReturn (via useState)', () => {
	it('returns non-function initial values unchanged', () => {
		expect(setup(5).state).toBe(5);
		expect(setup('abc').state).toBe('abc');
		expect(setup(null).state).toBe(null);
		expect(setup(undefined).state).toBe(undefined);
		expect(setup(false).state).toBe(false);
		const obj = { a: 1 };
		expect(setup(obj).state).toBe(obj);
	});

	it('invokes a function initial state and uses its return value', () => {
		const init = vi.fn(() => 42);
		const t = setup(init);
		expect(t.state).toBe(42);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('calls the lazy initializer with undefined as argument', () => {
		const init = vi.fn(() => 1);
		setup(init);
		expect(init).toHaveBeenCalledTimes(1);
		expect(init.mock.calls[0][0]).toBeUndefined();
	});

	it('only calls the lazy initializer once across rerenders', () => {
		const init = vi.fn(() => 1);
		const t = setup(init);
		t.set(2);
		t.set(3);
		expect(init).toHaveBeenCalledTimes(1);
		expect(t.state).toBe(3);
	});

	it('returns a plain value passed to the setter', () => {
		const t = setup(0);
		t.set(10);
		expect(t.state).toBe(10);
		expect(t.scratch.textContent).toBe('10');
	});

	it('invokes a function passed to the setter with the previous state', () => {
		const t = setup(1);
		const updater = vi.fn(prev => prev + 5);
		t.set(updater);
		expect(updater).toHaveBeenCalledTimes(1);
		expect(updater.mock.calls[0][0]).toBe(1);
		expect(t.state).toBe(6);
	});

	it('chains functional updates using the latest state', () => {
		const t = setup(1);
		t.set(p => p * 2);
		t.set(p => p * 3);
		expect(t.state).toBe(6);
	});

	it('uses undefined when the updater function returns undefined', () => {
		const t = setup(1);
		t.set(() => undefined);
		expect(t.state).toBeUndefined();
	});

	it('allows falsy plain values to be set', () => {
		const t = setup(1);
		t.set(0);
		expect(t.state).toBe(0);
		t.set(null);
		expect(t.state).toBe(null);
		t.set('');
		expect(t.state).toBe('');
	});

	it('can store a function in state by wrapping it in an updater', () => {
		const fn = () => 'hi';
		const t = setup(0);
		t.set(() => fn);
		expect(t.state).toBe(fn);
	});
});
