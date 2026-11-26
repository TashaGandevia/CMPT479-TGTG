import { describe, it, expect, vi } from 'vitest';
import { render, createElement } from 'preact';
import { act } from '../test-utils/src/index.js';
import { useState, useReducer } from '../hooks/src/index.js';

function setup(initial) {
	const container = document.createElement('div');
	let state;
	let setState;
	let renders = 0;
	function Comp() {
		renders++;
		const result = useState(initial);
		state = result[0];
		setState = result[1];
		return createElement('span', null, String(typeof state));
	}
	act(() => {
		render(createElement(Comp), container);
	});
	return {
		get state() {
			return state;
		},
		get setState() {
			return setState;
		},
		get renders() {
			return renders;
		}
	};
}

describe('invokeOrReturn (via useState)', () => {
	it('returns non-function initial values as-is', () => {
		expect(setup(5).state).toBe(5);
		expect(setup('abc').state).toBe('abc');
		expect(setup(0).state).toBe(0);
		expect(setup('').state).toBe('');
		expect(setup(null).state).toBe(null);
		expect(setup(undefined).state).toBe(undefined);
		expect(setup(false).state).toBe(false);
		const obj = { a: 1 };
		expect(setup(obj).state).toBe(obj);
	});

	it('invokes a function initial state and uses its return value', () => {
		const init = vi.fn(() => 42);
		const h = setup(init);
		expect(h.state).toBe(42);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('calls function initial state with undefined argument', () => {
		const init = vi.fn(() => 1);
		setup(init);
		expect(init).toHaveBeenCalledWith(undefined);
	});

	it('only invokes the lazy initializer once across rerenders', () => {
		const init = vi.fn(() => 1);
		const h = setup(init);
		act(() => {
			h.setState(2);
		});
		expect(h.state).toBe(2);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('setState with a plain value sets that value', () => {
		const h = setup(1);
		act(() => {
			h.setState(10);
		});
		expect(h.state).toBe(10);
	});

	it('setState with a function calls it with the previous state', () => {
		const h = setup(1);
		const updater = vi.fn(prev => prev + 5);
		act(() => {
			h.setState(updater);
		});
		expect(updater).toHaveBeenCalledWith(1);
		expect(h.state).toBe(6);
	});

	it('functional updates chain using the latest state', () => {
		const h = setup(0);
		act(() => {
			h.setState(p => p + 1);
			h.setState(p => p + 1);
		});
		expect(h.state).toBe(2);
	});

	it('can store a function as state by returning it from an updater', () => {
		const h = setup(0);
		const fn = () => 'x';
		act(() => {
			h.setState(() => fn);
		});
		expect(h.state).toBe(fn);
	});

	it('can store falsy values via setState', () => {
		const h = setup(1);
		act(() => {
			h.setState(0);
		});
		expect(h.state).toBe(0);
		act(() => {
			h.setState(null);
		});
		expect(h.state).toBe(null);
		act(() => {
			h.setState(undefined);
		});
		expect(h.state).toBe(undefined);
	});

	it('lazy initializer can return a function (stored as state)', () => {
		const inner = () => 'inner';
		const h = setup(() => inner);
		expect(h.state).toBe(inner);
	});
});

describe('useReducer does not use invokeOrReturn for custom reducers', () => {
	it('uses the provided reducer and initial value as-is', () => {
		const container = document.createElement('div');
		let state;
		let dispatch;
		const reducer = (s, a) => s + a;
		function Comp() {
			const r = useReducer(reducer, 3);
			state = r[0];
			dispatch = r[1];
			return createElement('span', null, state);
		}
		act(() => {
			render(createElement(Comp), container);
		});
		expect(state).toBe(3);
		act(() => {
			dispatch(4);
		});
		expect(state).toBe(7);
	});
});
