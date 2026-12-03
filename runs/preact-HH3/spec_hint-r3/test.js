import { describe, it, expect, vi } from 'vitest';
import { h, render, options } from 'preact';
import { useReducer, useState } from '../hooks/src/index.js';

function createParent() {
	return {
		nodeType: 1,
		nodeName: 'DIV',
		firstChild: null,
		childNodes: [],
		ownerDocument: {}
	};
}

const flush = () => new Promise(resolve => setTimeout(resolve, 20));

const counterReducer = (state, action) => {
	if (action === 'inc') return state + 1;
	if (action === 'dec') return state - 1;
	return state;
};

describe('updateHookState (via useReducer / useState)', () => {
	it('re-renders when a dispatched value differs from the current value', async () => {
		let dispatch;
		let latest;
		const renderSpy = vi.fn();

		function App() {
			const [state, d] = useReducer(counterReducer, 0);
			dispatch = d;
			latest = state;
			renderSpy();
			return null;
		}

		render(h(App, null), createParent());
		expect(renderSpy).toHaveBeenCalledTimes(1);
		expect(latest).toBe(0);

		dispatch('inc');
		await flush();

		expect(renderSpy).toHaveBeenCalledTimes(2);
		expect(latest).toBe(1);
	});

	it('does not re-render when the reducer returns an identical state', async () => {
		let dispatch;
		const renderSpy = vi.fn();

		function App() {
			const [, d] = useReducer(counterReducer, 5);
			dispatch = d;
			renderSpy();
			return null;
		}

		render(h(App, null), createParent());
		dispatch('noop');
		await flush();

		expect(renderSpy).toHaveBeenCalledTimes(1);
	});

	it('skips the re-render when queued updates end up with the original value', async () => {
		let dispatch;
		let latest;
		const renderSpy = vi.fn();

		function App() {
			const [state, d] = useReducer(counterReducer, 0);
			dispatch = d;
			latest = state;
			renderSpy();
			return null;
		}

		render(h(App, null), createParent());

		dispatch('inc');
		dispatch('dec');
		await flush();

		expect(renderSpy).toHaveBeenCalledTimes(1);
		expect(latest).toBe(0);
	});

	it('still commits the pending value when the render is skipped, so later updates start from it', async () => {
		let dispatch;
		let latest;
		const renderSpy = vi.fn();

		function App() {
			const [state, d] = useReducer(counterReducer, 0);
			dispatch = d;
			latest = state;
			renderSpy();
			return null;
		}

		render(h(App, null), createParent());

		dispatch('inc');
		dispatch('dec');
		await flush();
		expect(renderSpy).toHaveBeenCalledTimes(1);

		dispatch('inc');
		await flush();
		expect(renderSpy).toHaveBeenCalledTimes(2);
		expect(latest).toBe(1);
	});

	it('re-renders when at least one of several hooks has a changed value', async () => {
		let dispatchA;
		let dispatchB;
		let a;
		let b;
		const renderSpy = vi.fn();

		function App() {
			const [sa, da] = useReducer(counterReducer, 0);
			const [sb, db] = useReducer(counterReducer, 0);
			dispatchA = da;
			dispatchB = db;
			a = sa;
			b = sb;
			renderSpy();
			return null;
		}

		render(h(App, null), createParent());

		dispatchA('inc');
		dispatchA('dec'); // net no change for A
		dispatchB('inc'); // real change for B
		await flush();

		expect(renderSpy).toHaveBeenCalledTimes(2);
		expect(a).toBe(0);
		expect(b).toBe(1);
	});

	it('works through useState: different value re-renders, same value does not', async () => {
		let setValue;
		let latest;
		const renderSpy = vi.fn();

		function App() {
			const [v, set] = useState('a');
			setValue = set;
			latest = v;
			renderSpy();
			return null;
		}

		render(h(App, null), createParent());

		setValue('a');
		await flush();
		expect(renderSpy).toHaveBeenCalledTimes(1);

		setValue('b');
		await flush();
		expect(renderSpy).toHaveBeenCalledTimes(2);
		expect(latest).toBe('b');
	});

	it('re-renders when the parent passes new props (props identity differs)', async () => {
		const renderSpy = vi.fn();
		let dispatch;

		function Child(props) {
			const [, d] = useReducer(counterReducer, 0);
			dispatch = d;
			renderSpy(props.x);
			return null;
		}

		const parent = createParent();
		render(h(Child, { x: 1 }), parent);
		expect(renderSpy).toHaveBeenCalledTimes(1);

		// Make a pending value that equals the current one, so only props identity can force an update
		dispatch('inc');
		dispatch('dec');

		render(h(Child, { x: 2 }), parent);
		await flush();

		expect(renderSpy).toHaveBeenCalledTimes(2);
		expect(renderSpy).toHaveBeenLastCalledWith(2);
	});

	it('treats NaN states as equal (Object.is semantics) when queued updates round-trip', async () => {
		let dispatch;
		const renderSpy = vi.fn();

		const reducer = (state, action) => (action === 'nan' ? NaN : action);

		function App() {
			const [, d] = useReducer(reducer, NaN);
			dispatch = d;
			renderSpy();
			return null;
		}

		render(h(App, null), createParent());

		dispatch(1); // NaN -> 1 (queued)
		dispatch('nan'); // 1 -> NaN (queued)
		await flush();

		expect(renderSpy).toHaveBeenCalledTimes(1);
	});

	it('leaves options untouched as an object (sanity check for the test environment)', () => {
		expect(typeof options).toBe('object');
	});
});
