import { describe, it, expect, beforeEach } from 'vitest';
import { h, render } from 'preact';
import { useState, useReducer } from '../hooks/src/index.js';

function createParent() {
	if (typeof document !== 'undefined') {
		return document.createElement('div');
	}
	// Components in these tests render `null`, so no real DOM is needed
	return { nodeType: 1, childNodes: [], firstChild: null };
}

const flush = () => new Promise(resolve => setTimeout(resolve, 10));

describe('updateHookState (shouldComponentUpdate installed by hooks)', () => {
	let parent;

	beforeEach(() => {
		parent = createParent();
	});

	it('re-renders when a state update produces a different value', async () => {
		let renders = 0;
		let setValue;
		let seen;

		function App() {
			const [v, set] = useState(0);
			setValue = set;
			seen = v;
			renders++;
			return null;
		}

		render(h(App, null), parent);
		expect(renders).toBe(1);

		setValue(1);
		await flush();

		expect(renders).toBe(2);
		expect(seen).toBe(1);
	});

	it('does not re-render when the pending value is ObjectIs-equal to the current one (NaN)', async () => {
		let renders = 0;
		let setValue;
		let seen;

		function App() {
			const [v, set] = useState(NaN);
			setValue = set;
			seen = v;
			renders++;
			return null;
		}

		render(h(App, null), parent);
		expect(renders).toBe(1);

		// NaN !== NaN so a state update is enqueued, but ObjectIs(NaN, NaN) is true
		setValue(NaN);
		await flush();

		expect(renders).toBe(1);
		expect(Number.isNaN(seen)).toBe(true);

		// A subsequent real change still re-renders
		setValue(5);
		await flush();
		expect(renders).toBe(2);
		expect(seen).toBe(5);
	});

	it('does not re-render when updates in the same tick end on the original value', async () => {
		let renders = 0;
		let setValue;

		function App() {
			const [, set] = useState(1);
			setValue = set;
			renders++;
			return null;
		}

		render(h(App, null), parent);
		expect(renders).toBe(1);

		setValue(2);
		setValue(1);
		await flush();

		expect(renders).toBe(1);
	});

	it('re-renders when at least one of several hooks changed value', async () => {
		let renders = 0;
		let setA;
		let setB;
		let seenA;
		let seenB;

		function App() {
			const [a, sa] = useState(NaN);
			const [b, sb] = useState(0);
			setA = sa;
			setB = sb;
			seenA = a;
			seenB = b;
			renders++;
			return null;
		}

		render(h(App, null), parent);
		expect(renders).toBe(1);

		setA(NaN); // equal by ObjectIs
		setB(1); // different
		await flush();

		expect(renders).toBe(2);
		expect(Number.isNaN(seenA)).toBe(true);
		expect(seenB).toBe(1);
	});

	it('does not re-render when all pending hook values are ObjectIs-equal', async () => {
		let renders = 0;
		let setA;
		let setB;

		function App() {
			const [, sa] = useState(NaN);
			const [, sb] = useState(NaN);
			setA = sa;
			setB = sb;
			renders++;
			return null;
		}

		render(h(App, null), parent);
		setA(NaN);
		setB(NaN);
		await flush();

		expect(renders).toBe(1);
	});

	it('re-renders when props change even if the pending state value is equal', async () => {
		let renders = 0;
		let setValue;

		function Child() {
			const [, set] = useState(NaN);
			setValue = set;
			renders++;
			return null;
		}

		render(h(Child, { a: 1 }), parent);
		expect(renders).toBe(1);

		// Parent re-render with new props object: no pending hook values
		render(h(Child, { a: 2 }), parent);
		expect(renders).toBe(2);

		// Pending equal value with unchanged props: skipped
		setValue(NaN);
		await flush();
		expect(renders).toBe(2);
	});

	it('re-renders on parent re-render when no hook has a pending value', () => {
		let renders = 0;

		function Child() {
			useState(0);
			renders++;
			return null;
		}

		render(h(Child, { x: 1 }), parent);
		render(h(Child, { x: 1 }), parent);

		expect(renders).toBe(2);
	});

	it('works with useReducer: reducer returning an ObjectIs-equal value does not re-render', async () => {
		let renders = 0;
		let dispatch;
		let seen;

		function App() {
			const [s, d] = useReducer((state, action) => action, NaN);
			dispatch = d;
			seen = s;
			renders++;
			return null;
		}

		render(h(App, null), parent);
		expect(renders).toBe(1);

		dispatch(NaN);
		await flush();
		expect(renders).toBe(1);

		dispatch(10);
		await flush();
		expect(renders).toBe(2);
		expect(seen).toBe(10);
	});

	it('works with useReducer: a changed value re-renders with the reduced state', async () => {
		let renders = 0;
		let dispatch;
		let seen;

		function App() {
			const [s, d] = useReducer((state, action) => state + action, 0);
			dispatch = d;
			seen = s;
			renders++;
			return null;
		}

		render(h(App, null), parent);
		dispatch(2);
		dispatch(3);
		await flush();

		expect(renders).toBe(2);
		expect(seen).toBe(5);
	});
});
