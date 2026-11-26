import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { h, render, Component, options } from 'preact';
import { useState, useReducer } from '../hooks/src/index.js';

describe('updateHookState (via useState / useReducer)', () => {
	let queue;
	let parent;
	let prevDebounce;

	const flush = () => {
		while (queue.length) {
			queue.shift()();
		}
	};

	beforeEach(() => {
		queue = [];
		prevDebounce = options.debounceRendering;
		options.debounceRendering = cb => {
			queue.push(cb);
		};
		parent = {};
	});

	afterEach(() => {
		flush();
		try {
			render(null, parent);
		} catch (e) {
			// ignore cleanup errors
		}
		flush();
		options.debounceRendering = prevDebounce;
	});

	it('re-renders when a state update produces a different value', () => {
		let renders = 0;
		let setState;
		let value;

		function App() {
			renders++;
			const [v, set] = useState(0);
			setState = set;
			value = v;
			return null;
		}

		render(h(App), parent);
		expect(renders).toBe(1);
		expect(value).toBe(0);

		setState(1);
		flush();

		expect(renders).toBe(2);
		expect(value).toBe(1);
	});

	it('does not re-render when the new state equals the current one', () => {
		let renders = 0;
		let setState;

		function App() {
			renders++;
			const [, set] = useState(5);
			setState = set;
			return null;
		}

		render(h(App), parent);
		setState(5);
		flush();

		expect(renders).toBe(1);
	});

	it('skips the re-render when pending updates cancel each other out', () => {
		let renders = 0;
		let setState;
		let value;

		function App() {
			renders++;
			const [v, set] = useState(0);
			setState = set;
			value = v;
			return null;
		}

		render(h(App), parent);
		setState(1);
		setState(0);
		flush();

		expect(renders).toBe(1);
		expect(value).toBe(0);
	});

	it('commits the pending value so later updates compare against it', () => {
		let renders = 0;
		let setState;
		let value;

		function App() {
			renders++;
			const [v, set] = useState(0);
			setState = set;
			value = v;
			return null;
		}

		render(h(App), parent);
		setState(1);
		flush();
		expect(value).toBe(1);
		expect(renders).toBe(2);

		// same as committed value -> no re-render
		setState(1);
		flush();
		expect(renders).toBe(2);

		setState(2);
		flush();
		expect(renders).toBe(3);
		expect(value).toBe(2);
	});

	it('works with useReducer', () => {
		let renders = 0;
		let dispatch;
		let value;

		function reducer(state, action) {
			return action === 'inc' ? state + 1 : state;
		}

		function App() {
			renders++;
			const [v, d] = useReducer(reducer, 0);
			dispatch = d;
			value = v;
			return null;
		}

		render(h(App), parent);
		dispatch('noop');
		flush();
		expect(renders).toBe(1);

		dispatch('inc');
		flush();
		expect(renders).toBe(2);
		expect(value).toBe(1);
	});

	it('re-renders when one of several hooks changes', () => {
		let renders = 0;
		let setA;
		let setB;
		let a;
		let b;

		function App() {
			renders++;
			const [x, sa] = useState(0);
			const [y, sb] = useState(0);
			setA = sa;
			setB = sb;
			a = x;
			b = y;
			return null;
		}

		render(h(App), parent);
		setB(3);
		flush();

		expect(renders).toBe(2);
		expect(a).toBe(0);
		expect(b).toBe(3);

		setA(2);
		flush();
		expect(renders).toBe(3);
		expect(a).toBe(2);
	});

	it('re-renders when the props changed even without state changes', () => {
		let renders = 0;

		function Child() {
			renders++;
			useState(0);
			return null;
		}

		render(h(Child, { x: 1 }), parent);
		expect(renders).toBe(1);

		render(h(Child, { x: 2 }), parent);
		expect(renders).toBe(2);
	});

	it('combines a previous shouldComponentUpdate result with its own (true || false)', () => {
		let renders = 0;
		let setState;

		class C extends Component {
			shouldComponentUpdate() {
				return true;
			}
			render() {
				renders++;
				const [, set] = useState(0);
				setState = set;
				return null;
			}
		}

		render(h(C), parent);
		setState(1);
		setState(0);
		flush();

		// hook state says no update, but the previous scu says yes
		expect(renders).toBe(2);
	});

	it('forces an update on state change even if the previous shouldComponentUpdate returns false', () => {
		let renders = 0;
		let setState;
		let value;
		let scuCalls = 0;

		class C extends Component {
			shouldComponentUpdate() {
				scuCalls++;
				return false;
			}
			render() {
				renders++;
				const [v, set] = useState(0);
				setState = set;
				value = v;
				return null;
			}
		}

		render(h(C), parent);
		setState(1);
		flush();

		expect(scuCalls).toBeGreaterThan(0);
		expect(renders).toBe(2);
		expect(value).toBe(1);
	});
});
