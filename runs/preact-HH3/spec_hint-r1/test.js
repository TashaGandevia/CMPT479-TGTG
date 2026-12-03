// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('preact', async () => {
	return await import('../src/index.js');
});

import { render, h, options, Component } from '../src/index.js';
import { useState, useReducer } from '../hooks/src/index.js';

describe('updateHookState (via useReducer / useState shouldComponentUpdate)', () => {
	let root;
	let queue;
	let prevDebounce;

	function flush() {
		while (queue.length) {
			const q = queue;
			queue = [];
			q.forEach(fn => fn());
		}
	}

	beforeEach(() => {
		root = document.createElement('div');
		document.body.appendChild(root);
		queue = [];
		prevDebounce = options.debounceRendering;
		options.debounceRendering = cb => queue.push(cb);
	});

	afterEach(() => {
		render(null, root);
		options.debounceRendering = prevDebounce;
		root.remove();
	});

	it('re-renders when a dispatched value differs from the current value', () => {
		let renders = 0;
		let dispatch;
		function App() {
			const [v, d] = useReducer((s, a) => a, 0);
			dispatch = d;
			renders++;
			return h('span', null, String(v));
		}
		render(h(App), root);
		expect(renders).toBe(1);
		expect(root.textContent).toBe('0');

		dispatch(5);
		flush();
		expect(renders).toBe(2);
		expect(root.textContent).toBe('5');
	});

	it('does not re-render when the reducer returns the same state', () => {
		let renders = 0;
		let dispatch;
		function App() {
			const [v, d] = useReducer((s, a) => a, 1);
			dispatch = d;
			renders++;
			return h('span', null, String(v));
		}
		render(h(App), root);
		dispatch(1);
		flush();
		expect(renders).toBe(1);
		expect(root.textContent).toBe('1');
	});

	it('does not re-render when state changes and then reverts within one batch', () => {
		let renders = 0;
		let dispatch;
		function App() {
			const [v, d] = useReducer((s, a) => a, 0);
			dispatch = d;
			renders++;
			return h('span', null, String(v));
		}
		render(h(App), root);
		expect(renders).toBe(1);

		dispatch(1);
		dispatch(0);
		flush();
		expect(renders).toBe(1);
		expect(root.textContent).toBe('0');

		// A later real change should still work
		dispatch(3);
		flush();
		expect(renders).toBe(2);
		expect(root.textContent).toBe('3');
	});

	it('uses ObjectIs semantics (NaN equals NaN) so no re-render occurs', () => {
		let renders = 0;
		let dispatch;
		function App() {
			const [v, d] = useReducer((s, a) => a, NaN);
			dispatch = d;
			renders++;
			return h('span', null, String(v));
		}
		render(h(App), root);
		dispatch(NaN);
		flush();
		expect(renders).toBe(1);
	});

	it('re-renders when parent re-renders with new props even without state change', () => {
		let childRenders = 0;
		let bump;
		function Child() {
			const [v] = useState(0);
			childRenders++;
			return h('i', null, String(v));
		}
		function Parent() {
			const [n, setN] = useState(0);
			bump = () => setN(n + 1);
			return h('div', null, h(Child, null), String(n));
		}
		render(h(Parent), root);
		expect(childRenders).toBe(1);
		bump();
		flush();
		expect(childRenders).toBe(2);
	});

	it('re-renders when at least one of several hooks has a changed value', () => {
		let renders = 0;
		let setA, setB;
		function App() {
			const [a, sa] = useState(0);
			const [b, sb] = useState(0);
			setA = sa;
			setB = sb;
			renders++;
			return h('span', null, a + ':' + b);
		}
		render(h(App), root);
		expect(renders).toBe(1);

		// a changes and reverts, b changes
		setA(1);
		setA(0);
		setB(2);
		flush();
		expect(renders).toBe(2);
		expect(root.textContent).toBe('0:2');
	});

	it('does not re-render when all hooks revert to their current values', () => {
		let renders = 0;
		let setA, setB;
		function App() {
			const [a, sa] = useState(0);
			const [b, sb] = useState(0);
			setA = sa;
			setB = sb;
			renders++;
			return h('span', null, a + ':' + b);
		}
		render(h(App), root);
		setA(1);
		setA(0);
		setB(2);
		setB(0);
		flush();
		expect(renders).toBe(1);
		expect(root.textContent).toBe('0:0');
	});

	it('calls a previous shouldComponentUpdate and ORs its result with its own', () => {
		const original = Component.prototype.shouldComponentUpdate;
		const scu = vi.fn(() => false);
		Component.prototype.shouldComponentUpdate = scu;
		try {
			let renders = 0;
			let dispatch;
			function App() {
				const [v, d] = useReducer((s, a) => a, 0);
				dispatch = d;
				renders++;
				return h('span', null, String(v));
			}
			render(h(App), root);
			expect(renders).toBe(1);

			// value changed => shouldUpdate true, so true even if prev scu returns false
			dispatch(4);
			flush();
			expect(scu).toHaveBeenCalled();
			expect(renders).toBe(2);
			expect(root.textContent).toBe('4');

			// value reverted in same batch => own result false, prev scu false => no render
			scu.mockClear();
			dispatch(9);
			dispatch(4);
			flush();
			expect(scu).toHaveBeenCalled();
			expect(renders).toBe(2);

			// prev scu returns true => re-render even though own result is false
			scu.mockImplementation(() => true);
			dispatch(9);
			dispatch(4);
			flush();
			expect(renders).toBe(3);
		} finally {
			if (original === undefined) {
				delete Component.prototype.shouldComponentUpdate;
			} else {
				Component.prototype.shouldComponentUpdate = original;
			}
		}
	});
});
