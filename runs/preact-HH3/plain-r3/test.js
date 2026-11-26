// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createElement, render } from 'preact';
import { act } from 'preact/test-utils';
import { useState, useReducer } from '../hooks/src/index.js';

describe('updateHookState (via shouldComponentUpdate installed by hooks)', () => {
	let scratch;

	beforeEach(() => {
		scratch = document.createElement('div');
		document.body.appendChild(scratch);
	});

	afterEach(() => {
		render(null, scratch);
		scratch.remove();
	});

	it('re-renders and shows the new value when a state value changes', () => {
		let renders = 0;
		let setter;
		function App() {
			renders++;
			const [n, setN] = useState(0);
			setter = setN;
			return createElement('p', null, `n:${n}`);
		}

		act(() => {
			render(createElement(App), scratch);
		});
		expect(scratch.textContent).toBe('n:0');
		expect(renders).toBe(1);

		act(() => {
			setter(5);
		});
		expect(scratch.textContent).toBe('n:5');
		expect(renders).toBe(2);
	});

	it('does not re-render when state is set to the same value', () => {
		let renders = 0;
		let setter;
		function App() {
			renders++;
			const [n, setN] = useState(1);
			setter = setN;
			return createElement('p', null, `n:${n}`);
		}

		act(() => {
			render(createElement(App), scratch);
		});
		expect(renders).toBe(1);

		act(() => {
			setter(1);
		});
		expect(renders).toBe(1);
		expect(scratch.textContent).toBe('n:1');
	});

	it('skips re-render when state is changed and then reverted in the same batch', () => {
		let renders = 0;
		let setter;
		function App() {
			renders++;
			const [n, setN] = useState(0);
			setter = setN;
			return createElement('p', null, `n:${n}`);
		}

		act(() => {
			render(createElement(App), scratch);
		});
		expect(renders).toBe(1);

		act(() => {
			setter(1);
			setter(0);
		});
		expect(renders).toBe(1);
		expect(scratch.textContent).toBe('n:0');
	});

	it('re-renders when props change even without a state change', () => {
		let renders = 0;
		function Child({ label }) {
			renders++;
			useState(0);
			return createElement('p', null, label);
		}

		act(() => {
			render(createElement(Child, { label: 'a' }), scratch);
		});
		expect(renders).toBe(1);

		act(() => {
			render(createElement(Child, { label: 'b' }), scratch);
		});
		expect(renders).toBe(2);
		expect(scratch.textContent).toBe('b');
	});

	it('works with useReducer and applies the pending value', () => {
		let renders = 0;
		let dispatch;
		function App() {
			renders++;
			const [n, d] = useReducer((s, a) => s + a, 0);
			dispatch = d;
			return createElement('p', null, `n:${n}`);
		}

		act(() => {
			render(createElement(App), scratch);
		});
		expect(scratch.textContent).toBe('n:0');

		act(() => {
			dispatch(2);
		});
		expect(scratch.textContent).toBe('n:2');
		expect(renders).toBe(2);

		act(() => {
			dispatch(3);
		});
		expect(scratch.textContent).toBe('n:5');
		expect(renders).toBe(3);
	});

	it('does not re-render when the reducer returns the identical state', () => {
		let renders = 0;
		let dispatch;
		function App() {
			renders++;
			const [n, d] = useReducer(s => s, 7);
			dispatch = d;
			return createElement('p', null, `n:${n}`);
		}

		act(() => {
			render(createElement(App), scratch);
		});
		act(() => {
			dispatch({ type: 'noop' });
		});
		expect(renders).toBe(1);
		expect(scratch.textContent).toBe('n:7');
	});

	it('re-renders if any one of several hooks changed', () => {
		let renders = 0;
		let setA, setB;
		function App() {
			renders++;
			const [a, sa] = useState('x');
			const [b, sb] = useState(0);
			setA = sa;
			setB = sb;
			return createElement('p', null, `${a}${b}`);
		}

		act(() => {
			render(createElement(App), scratch);
		});
		expect(scratch.textContent).toBe('x0');

		act(() => {
			setA('x'); // no change
			setB(4); // change
		});
		expect(renders).toBe(2);
		expect(scratch.textContent).toBe('x4');
	});

	it('clears pending values so that later renders use the committed state', () => {
		let renders = 0;
		let setter;
		function App() {
			renders++;
			const [n, setN] = useState(0);
			setter = setN;
			return createElement('p', null, `n:${n}`);
		}

		act(() => {
			render(createElement(App), scratch);
		});
		act(() => {
			setter(1);
		});
		expect(scratch.textContent).toBe('n:1');

		// Setting the committed value again must not re-render
		act(() => {
			setter(1);
		});
		expect(renders).toBe(2);

		act(() => {
			setter(2);
		});
		expect(renders).toBe(3);
		expect(scratch.textContent).toBe('n:2');
	});
});
