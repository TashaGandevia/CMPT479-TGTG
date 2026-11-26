// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { h, render } from 'preact';
import { useReducer, useState } from '../hooks/src/index.js';

const tick = () => new Promise(r => setTimeout(r, 20));

describe('updateHookState (via useReducer / useState)', () => {
	let root;

	beforeEach(() => {
		root = document.createElement('div');
		document.body.appendChild(root);
	});

	afterEach(() => {
		render(null, root);
		root.remove();
	});

	const reducer = (s, a) => (a === 'inc' ? s + 1 : a === 'dec' ? s - 1 : s);

	it('re-renders and commits the new value when a dispatched value differs', async () => {
		let renders = 0;
		let dispatch;
		function C() {
			renders++;
			const [s, d] = useReducer(reducer, 0);
			dispatch = d;
			return h('div', null, String(s));
		}
		render(h(C), root);
		expect(renders).toBe(1);
		expect(root.textContent).toBe('0');

		dispatch('inc');
		await tick();
		expect(renders).toBe(2);
		expect(root.textContent).toBe('1');

		dispatch('inc');
		await tick();
		expect(renders).toBe(3);
		expect(root.textContent).toBe('2');
	});

	it('does not re-render when dispatches within a batch return to the original value', async () => {
		let renders = 0;
		let dispatch;
		function C() {
			renders++;
			const [s, d] = useReducer(reducer, 0);
			dispatch = d;
			return h('div', null, String(s));
		}
		render(h(C), root);
		expect(renders).toBe(1);

		dispatch('inc');
		dispatch('dec');
		await tick();

		expect(renders).toBe(1);
		expect(root.textContent).toBe('0');

		// state is still consistent afterwards
		dispatch('inc');
		await tick();
		expect(renders).toBe(2);
		expect(root.textContent).toBe('1');
	});

	it('does not re-render when the reducer returns the same state', async () => {
		let renders = 0;
		let dispatch;
		function C() {
			renders++;
			const [s, d] = useReducer(reducer, 5);
			dispatch = d;
			return h('div', null, String(s));
		}
		render(h(C), root);
		dispatch('noop');
		await tick();
		expect(renders).toBe(1);
		expect(root.textContent).toBe('5');
	});

	it('re-renders when one hook reverted but another hook changed', async () => {
		let renders = 0;
		let dispatchA, dispatchB;
		function C() {
			renders++;
			const [a, dA] = useReducer(reducer, 0);
			const [b, dB] = useReducer(reducer, 10);
			dispatchA = dA;
			dispatchB = dB;
			return h('div', null, a + ':' + b);
		}
		render(h(C), root);
		expect(root.textContent).toBe('0:10');

		dispatchA('inc');
		dispatchA('dec');
		dispatchB('inc');
		await tick();

		expect(renders).toBe(2);
		expect(root.textContent).toBe('0:11');
	});

	it('re-renders when the props object changes even with no pending state change', () => {
		let renders = 0;
		function C() {
			renders++;
			useReducer(reducer, 0);
			return h('div', null, 'x');
		}
		render(h(C), root);
		expect(renders).toBe(1);
		render(h(C), root);
		expect(renders).toBe(2);
		render(h(C), root);
		expect(renders).toBe(3);
	});

	it('works with useState: same value is a bail-out, a different value renders', async () => {
		let renders = 0;
		let setState;
		function C() {
			renders++;
			const [s, set] = useState(1);
			setState = set;
			return h('div', null, String(s));
		}
		render(h(C), root);
		expect(renders).toBe(1);

		setState(1);
		await tick();
		expect(renders).toBe(1);

		setState(2);
		await tick();
		expect(renders).toBe(2);
		expect(root.textContent).toBe('2');
	});

	it('uses Object.is semantics for the equality check (NaN stays equal)', async () => {
		let renders = 0;
		let dispatch;
		const r = (s, a) => a;
		function C() {
			renders++;
			const [s, d] = useReducer(r, NaN);
			dispatch = d;
			return h('div', null, String(s));
		}
		render(h(C), root);
		expect(renders).toBe(1);

		// NaN !== NaN, so the dispatch records a pending value, but
		// updateHookState sees Object.is(NaN, NaN) and skips the update.
		dispatch(NaN);
		await tick();
		expect(renders).toBe(1);

		dispatch(3);
		await tick();
		expect(renders).toBe(2);
		expect(root.textContent).toBe('3');
	});
});
