import { describe, it, expect, beforeAll, afterEach } from 'vitest';

// Make sure a DOM is available (try jsdom if the environment is plain node).
if (typeof globalThis.document === 'undefined') {
	try {
		const { JSDOM } = await import('jsdom');
		const dom = new JSDOM('<!doctype html><html><body></body></html>');
		globalThis.window = dom.window;
		globalThis.document = dom.window.document;
		globalThis.Node = dom.window.Node;
		globalThis.Element = dom.window.Element;
		globalThis.HTMLElement = dom.window.HTMLElement;
		globalThis.SVGElement = dom.window.SVGElement;
		globalThis.Event = dom.window.Event;
		globalThis.MutationObserver = dom.window.MutationObserver;
	} catch (e) {
		// fall through; tests will fail if no DOM is available
	}
}

const { h, render } = await import('preact');
const { useState, useReducer } = await import('../hooks/src/index.js');

const tick = () => new Promise(resolve => setTimeout(resolve, 30));

describe('updateHookState (via shouldComponentUpdate installed by hooks)', () => {
	let container;

	beforeAll(() => {
		// no-op, container created per test
	});

	const setup = () => {
		container = document.createElement('div');
		document.body.appendChild(container);
		return container;
	};

	afterEach(() => {
		if (container) {
			render(null, container);
			container.remove();
			container = null;
		}
	});

	it('re-renders with the new value when a hook state changes', async () => {
		setup();
		let set;
		let renders = 0;
		function App() {
			const [v, setV] = useState(0);
			set = setV;
			renders++;
			return h('p', null, String(v));
		}
		render(h(App), container);
		expect(container.textContent).toBe('0');
		expect(renders).toBe(1);

		set(5);
		await tick();
		expect(container.textContent).toBe('5');
		expect(renders).toBe(2);
	});

	it('does not re-render when pending state ends up equal to the current value', async () => {
		setup();
		let set;
		let renders = 0;
		function App() {
			const [v, setV] = useState(0);
			set = setV;
			renders++;
			return h('p', null, String(v));
		}
		render(h(App), container);
		expect(renders).toBe(1);

		// Batched: 0 -> 1 -> 0, so the final value equals the current value
		set(c => c + 1);
		set(c => c - 1);
		await tick();
		expect(renders).toBe(1);
		expect(container.textContent).toBe('0');
	});

	it('does not re-render with useReducer when pending value equals current one', async () => {
		setup();
		let dispatch;
		let renders = 0;
		const reducer = (s, a) => (a === 'inc' ? s + 1 : s - 1);
		function App() {
			const [v, d] = useReducer(reducer, 10);
			dispatch = d;
			renders++;
			return h('p', null, String(v));
		}
		render(h(App), container);
		dispatch('inc');
		dispatch('dec');
		await tick();
		expect(renders).toBe(1);
		expect(container.textContent).toBe('10');
	});

	it('re-renders with useReducer when value differs', async () => {
		setup();
		let dispatch;
		let renders = 0;
		const reducer = (s, a) => (a === 'inc' ? s + 1 : s - 1);
		function App() {
			const [v, d] = useReducer(reducer, 10);
			dispatch = d;
			renders++;
			return h('p', null, String(v));
		}
		render(h(App), container);
		dispatch('inc');
		dispatch('inc');
		await tick();
		expect(renders).toBe(2);
		expect(container.textContent).toBe('12');
	});

	it('re-renders when props changed even if pending state equals current state', async () => {
		setup();
		let set;
		let renders = 0;
		function App(props) {
			const [v, setV] = useState(0);
			set = setV;
			renders++;
			return h('p', null, props.label + ':' + v);
		}
		render(h(App, { label: 'a' }), container);
		expect(renders).toBe(1);

		set(c => c + 1);
		set(c => c - 1);
		render(h(App, { label: 'b' }), container);
		await tick();
		expect(container.textContent).toBe('b:0');
		expect(renders).toBe(2);
	});

	it('re-renders when one hook changed even if another reverted to its original value', async () => {
		setup();
		let setA, setB;
		let renders = 0;
		function App() {
			const [a, sa] = useState(0);
			const [b, sb] = useState(0);
			setA = sa;
			setB = sb;
			renders++;
			return h('p', null, a + ',' + b);
		}
		render(h(App), container);
		expect(renders).toBe(1);

		setA(1);
		setB(c => c + 1);
		setB(c => c - 1);
		await tick();
		expect(container.textContent).toBe('1,0');
		expect(renders).toBe(2);
	});

	it('consumes the pending value so later updates work normally', async () => {
		setup();
		let set;
		let renders = 0;
		function App() {
			const [v, setV] = useState(0);
			set = setV;
			renders++;
			return h('p', null, String(v));
		}
		render(h(App), container);

		set(1);
		await tick();
		expect(container.textContent).toBe('1');
		expect(renders).toBe(2);

		// reverting batch after an update: 1 -> 2 -> 1 => no render
		set(c => c + 1);
		set(c => c - 1);
		await tick();
		expect(renders).toBe(2);
		expect(container.textContent).toBe('1');

		set(7);
		await tick();
		expect(container.textContent).toBe('7');
		expect(renders).toBe(3);
	});

	it('re-renders when parent re-renders with new props and no pending hook state', async () => {
		setup();
		let renders = 0;
		function App(props) {
			useState(0);
			renders++;
			return h('p', null, props.n);
		}
		render(h(App, { n: 1 }), container);
		render(h(App, { n: 2 }), container);
		expect(container.textContent).toBe('2');
		expect(renders).toBe(2);
	});
});
