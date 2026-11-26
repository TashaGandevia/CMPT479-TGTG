import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';

let h, render, act, useReducer, useState;

beforeAll(async () => {
	if (typeof document === 'undefined') {
		const { JSDOM } = await import('jsdom');
		const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
		const g = globalThis;
		g.window = dom.window;
		g.document = dom.window.document;
		g.Node = dom.window.Node;
		g.Element = dom.window.Element;
		g.HTMLElement = dom.window.HTMLElement;
		g.SVGElement = dom.window.SVGElement;
		g.Event = dom.window.Event;
	}
	const preact = await import('preact');
	const utils = await import('preact/test-utils');
	const hooks = await import('../hooks/src/index.js');
	h = preact.h;
	render = preact.render;
	act = utils.act;
	useReducer = hooks.useReducer;
	useState = hooks.useState;
});

describe('updateHookState (via useReducer / useState)', () => {
	let container;

	beforeEach(() => {
		container = document.createElement('div');
		document.body.appendChild(container);
	});

	afterEach(() => {
		render(null, container);
		container.remove();
	});

	function makeCounter() {
		const ctx = { renders: 0, dispatch: null };
		function Counter() {
			const [n, dispatch] = useReducer((s, a) => s + a, 0);
			ctx.renders++;
			ctx.dispatch = dispatch;
			return h('div', null, String(n));
		}
		ctx.Counter = Counter;
		return ctx;
	}

	it('re-renders when a dispatched value differs from the current one', () => {
		const ctx = makeCounter();
		render(h(ctx.Counter, null), container);
		expect(ctx.renders).toBe(1);

		act(() => {
			ctx.dispatch(1);
		});

		expect(ctx.renders).toBe(2);
		expect(container.textContent).toBe('1');
	});

	it('does not re-render when pending state returns to its original value', () => {
		const ctx = makeCounter();
		render(h(ctx.Counter, null), container);

		act(() => {
			ctx.dispatch(1);
			ctx.dispatch(-1);
		});

		expect(ctx.renders).toBe(1);
		expect(container.textContent).toBe('0');
	});

	it('clears the pending value so later dispatches still work', () => {
		const ctx = makeCounter();
		render(h(ctx.Counter, null), container);

		act(() => {
			ctx.dispatch(1);
			ctx.dispatch(-1);
		});
		expect(ctx.renders).toBe(1);

		act(() => {
			ctx.dispatch(5);
		});
		expect(ctx.renders).toBe(2);
		expect(container.textContent).toBe('5');
	});

	it('does not re-render when the reducer returns the same state', () => {
		const ctx = makeCounter();
		render(h(ctx.Counter, null), container);

		act(() => {
			ctx.dispatch(0);
		});

		expect(ctx.renders).toBe(1);
		expect(container.textContent).toBe('0');
	});

	it('re-renders when parent passes new props object', () => {
		const ctx = makeCounter();
		render(h(ctx.Counter, null), container);
		expect(ctx.renders).toBe(1);

		render(h(ctx.Counter, null), container);
		expect(ctx.renders).toBe(2);
	});

	it('re-renders on new props even if pending state is net-zero', () => {
		const ctx = makeCounter();
		render(h(ctx.Counter, null), container);

		act(() => {
			ctx.dispatch(2);
			ctx.dispatch(-2);
		});
		expect(ctx.renders).toBe(1);

		render(h(ctx.Counter, { foo: 1 }), container);
		expect(ctx.renders).toBe(2);
	});

	it('updates if any one of several hooks changed', () => {
		let renders = 0;
		let dispatchA, dispatchB;
		function Multi() {
			const [a, dA] = useReducer((s, x) => s + x, 0);
			const [b, dB] = useReducer((s, x) => s + x, 0);
			dispatchA = dA;
			dispatchB = dB;
			renders++;
			return h('div', null, a + ':' + b);
		}
		render(h(Multi, null), container);
		expect(container.textContent).toBe('0:0');

		act(() => {
			dispatchA(1);
			dispatchB(1);
			dispatchB(-1);
		});

		expect(renders).toBe(2);
		expect(container.textContent).toBe('1:0');
	});

	it('does not re-render when all hooks have net-zero changes', () => {
		let renders = 0;
		let dispatchA, dispatchB;
		function Multi() {
			const [a, dA] = useReducer((s, x) => s + x, 0);
			const [b, dB] = useReducer((s, x) => s + x, 0);
			dispatchA = dA;
			dispatchB = dB;
			renders++;
			return h('div', null, a + ':' + b);
		}
		render(h(Multi, null), container);

		act(() => {
			dispatchA(1);
			dispatchA(-1);
			dispatchB(3);
			dispatchB(-3);
		});

		expect(renders).toBe(1);
		expect(container.textContent).toBe('0:0');
	});

	it('works the same through useState', () => {
		let renders = 0;
		let setValue;
		function Comp() {
			const [v, set] = useState(0);
			setValue = set;
			renders++;
			return h('div', null, String(v));
		}
		render(h(Comp, null), container);

		act(() => {
			setValue(1);
			setValue(0);
		});
		expect(renders).toBe(1);
		expect(container.textContent).toBe('0');

		act(() => {
			setValue(7);
		});
		expect(renders).toBe(2);
		expect(container.textContent).toBe('7');
	});
});
