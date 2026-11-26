import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { h, render, options } from 'preact';
import { useReducer, useState } from '../hooks/src/index.js';

describe('updateHookState (via useReducer/useState)', () => {
	let scratch;
	let pending;
	let prevDebounce;

	const flush = () => {
		// Run queued rerenders until none remain
		let guard = 0;
		while (pending.length && guard++ < 20) {
			const q = pending;
			pending = [];
			q.forEach(cb => cb());
		}
	};

	beforeEach(() => {
		// Components below render `null`, so no real DOM is needed
		scratch = {};
		pending = [];
		prevDebounce = options.debounceRendering;
		options.debounceRendering = cb => {
			pending.push(cb);
		};
	});

	afterEach(() => {
		try {
			render(null, scratch);
			flush();
		} catch (e) {
			// ignore cleanup errors
		}
		options.debounceRendering = prevDebounce;
	});

	const reducer = (s, a) => (a === 'reset' ? 0 : s + a);

	it('rerenders when a reducer dispatch produces a different value', () => {
		let dispatch;
		let value;
		const renders = vi.fn();
		function App() {
			const [v, d] = useReducer(reducer, 0);
			dispatch = d;
			value = v;
			renders();
			return null;
		}

		render(h(App, null), scratch);
		expect(renders).toHaveBeenCalledTimes(1);
		expect(value).toBe(0);

		dispatch(5);
		flush();

		expect(renders).toHaveBeenCalledTimes(2);
		expect(value).toBe(5);
	});

	it('does not rerender when state changes and then returns to the original value in the same batch', () => {
		let dispatch;
		let value;
		const renders = vi.fn();
		function App() {
			const [v, d] = useReducer(reducer, 0);
			dispatch = d;
			value = v;
			renders();
			return null;
		}

		render(h(App, null), scratch);
		expect(renders).toHaveBeenCalledTimes(1);

		dispatch(1);
		dispatch(-1);
		flush();

		expect(renders).toHaveBeenCalledTimes(1);
		expect(value).toBe(0);

		// Subsequent real changes still work
		dispatch(3);
		flush();
		expect(renders).toHaveBeenCalledTimes(2);
		expect(value).toBe(3);
	});

	it('rerenders when the component receives new props, even with unchanged state', () => {
		const renders = vi.fn();
		let seen;
		function App(props) {
			useReducer(reducer, 0);
			seen = props.a;
			renders();
			return null;
		}

		render(h(App, { a: 1 }), scratch);
		expect(renders).toHaveBeenCalledTimes(1);

		render(h(App, { a: 2 }), scratch);
		flush();

		expect(renders).toHaveBeenCalledTimes(2);
		expect(seen).toBe(2);
	});

	it('rerenders on a plain setState-style update without pending hook values', () => {
		let setCount;
		let count;
		const renders = vi.fn();
		function App() {
			const [c, s] = useState(0);
			setCount = s;
			count = c;
			renders();
			return null;
		}

		render(h(App, null), scratch);
		setCount(1);
		flush();
		expect(renders).toHaveBeenCalledTimes(2);
		expect(count).toBe(1);

		setCount(n => n + 1);
		flush();
		expect(renders).toHaveBeenCalledTimes(3);
		expect(count).toBe(2);
	});

	it('does not rerender when useState is set to the same value', () => {
		let setCount;
		const renders = vi.fn();
		function App() {
			const [, s] = useState(7);
			setCount = s;
			renders();
			return null;
		}

		render(h(App, null), scratch);
		setCount(7);
		flush();
		expect(renders).toHaveBeenCalledTimes(1);
	});

	it('rerenders if any one of multiple hooks changed value', () => {
		let dispatchA;
		let dispatchB;
		let a;
		let b;
		const renders = vi.fn();
		function App() {
			const [va, da] = useReducer(reducer, 0);
			const [vb, db] = useReducer(reducer, 10);
			dispatchA = da;
			dispatchB = db;
			a = va;
			b = vb;
			renders();
			return null;
		}

		render(h(App, null), scratch);
		expect(renders).toHaveBeenCalledTimes(1);

		// A returns to original, B really changes
		dispatchA(1);
		dispatchA(-1);
		dispatchB(2);
		flush();

		expect(renders).toHaveBeenCalledTimes(2);
		expect(a).toBe(0);
		expect(b).toBe(12);
	});

	it('does not rerender if all hooks with pending values end up unchanged', () => {
		let dispatchA;
		let dispatchB;
		const renders = vi.fn();
		function App() {
			const [, da] = useReducer(reducer, 0);
			const [, db] = useReducer(reducer, 10);
			dispatchA = da;
			dispatchB = db;
			renders();
			return null;
		}

		render(h(App, null), scratch);

		dispatchA(1);
		dispatchA(-1);
		dispatchB(4);
		dispatchB(-4);
		flush();

		expect(renders).toHaveBeenCalledTimes(1);
	});

	it('commits pending values so the next render sees the updated state', () => {
		let dispatch;
		const values = [];
		function App() {
			const [v, d] = useReducer(reducer, 0);
			dispatch = d;
			values.push(v);
			return null;
		}

		render(h(App, null), scratch);
		dispatch(2);
		flush();
		dispatch(3);
		flush();

		expect(values).toEqual([0, 2, 5]);
	});

	it('treats NaN -> NaN as unchanged (Object.is semantics) when toggling within a batch', () => {
		let dispatch;
		const renders = vi.fn();
		const nanReducer = (s, a) => (a === 'nan' ? NaN : a === 'one' ? 1 : s);
		function App() {
			const [, d] = useReducer(nanReducer, NaN);
			dispatch = d;
			renders();
			return null;
		}

		render(h(App, null), scratch);
		expect(renders).toHaveBeenCalledTimes(1);

		dispatch('one');
		dispatch('nan');
		flush();

		expect(renders).toHaveBeenCalledTimes(1);
	});
});
