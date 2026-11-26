import { describe, it, expect, vi } from 'vitest';
import { render, createElement } from '../src/index.js';
import { useState, useReducer } from '../hooks/src/index.js';

const flush = () => new Promise(r => setTimeout(r, 30));

function setup() {
	const scratch = document.createElement('div');
	document.body.appendChild(scratch);
	return scratch;
}

describe('invokeOrReturn (via useState / useReducer)', () => {
	it('returns a non-function initial state as-is', () => {
		const scratch = setup();
		let state;
		function App() {
			[state] = useState(5);
			return createElement('div', null, String(state));
		}
		render(createElement(App), scratch);
		expect(state).toBe(5);
		expect(scratch.textContent).toBe('5');
	});

	it('returns object initial state by identity', () => {
		const scratch = setup();
		const obj = { a: 1 };
		let state;
		function App() {
			[state] = useState(obj);
			return null;
		}
		render(createElement(App), scratch);
		expect(state).toBe(obj);
	});

	it('returns undefined/null/falsy values as-is', () => {
		const scratch = setup();
		const seen = [];
		function App() {
			const [a] = useState(undefined);
			const [b] = useState(null);
			const [c] = useState(0);
			const [d] = useState('');
			const [e] = useState(false);
			seen.push(a, b, c, d, e);
			return null;
		}
		render(createElement(App), scratch);
		expect(seen).toEqual([undefined, null, 0, '', false]);
	});

	it('invokes a function initial state and uses its return value', () => {
		const scratch = setup();
		const init = vi.fn(() => 42);
		let state;
		function App() {
			[state] = useState(init);
			return null;
		}
		render(createElement(App), scratch);
		expect(state).toBe(42);
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('calls function initial state with undefined as the argument', () => {
		const scratch = setup();
		const init = vi.fn(() => 'x');
		function App() {
			useState(init);
			return null;
		}
		render(createElement(App), scratch);
		expect(init).toHaveBeenCalledWith(undefined);
	});

	it('only calls the initial state function once across re-renders', async () => {
		const scratch = setup();
		const init = vi.fn(() => 1);
		let set;
		function App() {
			const [s, setS] = useState(init);
			set = setS;
			return createElement('div', null, String(s));
		}
		render(createElement(App), scratch);
		set(2);
		await flush();
		expect(scratch.textContent).toBe('2');
		expect(init).toHaveBeenCalledTimes(1);
	});

	it('setState with a non-function value replaces the state', async () => {
		const scratch = setup();
		let set;
		function App() {
			const [s, setS] = useState(0);
			set = setS;
			return createElement('div', null, String(s));
		}
		render(createElement(App), scratch);
		set(10);
		await flush();
		expect(scratch.textContent).toBe('10');
	});

	it('setState with a function calls it with the current state', async () => {
		const scratch = setup();
		let set;
		const updater = vi.fn(prev => prev + 1);
		function App() {
			const [s, setS] = useState(5);
			set = setS;
			return createElement('div', null, String(s));
		}
		render(createElement(App), scratch);
		set(updater);
		await flush();
		expect(updater).toHaveBeenCalledWith(5);
		expect(scratch.textContent).toBe('6');
	});

	it('setState function updaters chain on the latest state', async () => {
		const scratch = setup();
		let set;
		function App() {
			const [s, setS] = useState(0);
			set = setS;
			return createElement('div', null, String(s));
		}
		render(createElement(App), scratch);
		set(p => p + 1);
		set(p => p + 1);
		set(p => p + 1);
		await flush();
		expect(scratch.textContent).toBe('3');
	});

	it('setState with undefined / falsy non-function values stores them', async () => {
		const scratch = setup();
		let set;
		let state;
		function App() {
			[state, set] = useState(1);
			return null;
		}
		render(createElement(App), scratch);
		set(0);
		await flush();
		expect(state).toBe(0);
		set(null);
		await flush();
		expect(state).toBe(null);
		set(undefined);
		await flush();
		expect(state).toBe(undefined);
	});

	it('setState with an object value stores it by identity', async () => {
		const scratch = setup();
		let set;
		let state;
		const next = { b: 2 };
		function App() {
			[state, set] = useState({ a: 1 });
			return null;
		}
		render(createElement(App), scratch);
		set(next);
		await flush();
		expect(state).toBe(next);
	});

	it('function updater may return a function value (not re-invoked)', async () => {
		const scratch = setup();
		let set;
		let state;
		const inner = () => 'inner';
		function App() {
			[state, set] = useState(0);
			return null;
		}
		render(createElement(App), scratch);
		set(() => inner);
		await flush();
		expect(state).toBe(inner);
	});

	it('useReducer with an init function does not use invokeOrReturn for initial state', () => {
		const scratch = setup();
		const fn = () => 'should-not-be-called';
		let state;
		function App() {
			[state] = useReducer((s, a) => s, fn, f => f);
			return null;
		}
		render(createElement(App), scratch);
		// init(f) returns f itself
		expect(state).toBe(fn);
	});
});
