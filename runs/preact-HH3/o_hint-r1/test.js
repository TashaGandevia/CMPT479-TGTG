import { describe, it, expect, vi } from 'vitest';
import { options } from 'preact';
import { useState, useReducer } from '../hooks/src/index.js';

// Minimal harness that drives hooks against a fake component, so that the
// shouldComponentUpdate installed by the hooks (updateHookState) can be
// invoked directly.
function createComponent(props = {}) {
	return {
		props,
		state: {},
		context: {},
		setState: vi.fn()
	};
}

function renderHooks(comp, fn) {
	const vnode = { _component: comp };
	if (options._render) options._render(vnode);
	let result;
	try {
		result = fn();
	} finally {
		if (options.diffed) options.diffed(vnode);
	}
	return result;
}

describe('updateHookState (via useState / useReducer)', () => {
	it('is installed as shouldComponentUpdate by hooks', () => {
		const comp = createComponent();
		renderHooks(comp, () => useState(0));
		expect(typeof comp.shouldComponentUpdate).toBe('function');
	});

	it('returns true when no hook has a pending next value', () => {
		const comp = createComponent();
		renderHooks(comp, () => useState(0));
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
	});

	it('returns true when a pending value differs from the current one', () => {
		const comp = createComponent();
		const [, setState] = renderHooks(comp, () => useState(0));
		setState(1);
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
	});

	it('returns false when pending value is Object.is-equal and props are the same', () => {
		const comp = createComponent();
		const [, setState] = renderHooks(comp, () => useState(NaN));
		// NaN !== NaN, so a next value is queued, but Object.is(NaN, NaN) is true
		setState(NaN);
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
	});

	it('returns true when props differ even if pending values are equal', () => {
		const comp = createComponent({ a: 1 });
		const [, setState] = renderHooks(comp, () => useState(NaN));
		setState(NaN);
		expect(comp.shouldComponentUpdate({ a: 1 }, {}, {})).toBe(true);
	});

	it('returns true if any one of several hooks changed', () => {
		const comp = createComponent();
		const [setA, setB] = renderHooks(comp, () => {
			const [, a] = useState(NaN);
			const [, b] = useState(1);
			return [a, b];
		});
		setA(NaN); // equal under Object.is
		setB(2); // changed
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
	});

	it('returns false if several hooks have pending but equal values', () => {
		const comp = createComponent();
		const [setA, setB] = renderHooks(comp, () => {
			const [, a] = useState(NaN);
			const [, b] = useState(NaN);
			return [a, b];
		});
		setA(NaN);
		setB(NaN);
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
	});

	it('commits the pending value and clears it, so a second call returns true', () => {
		const comp = createComponent();
		const [, setState] = renderHooks(comp, () => useState(0));
		setState(5);
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		// nothing pending anymore -> every(!_nextValue) is true
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		const [value] = renderHooks(comp, () => useState(0));
		expect(value).toBe(5);
	});

	it('works with useReducer and updates state from the reducer', () => {
		const comp = createComponent();
		const reducer = (s, a) => (a === 'inc' ? s + 1 : s);
		const [, dispatch] = renderHooks(comp, () => useReducer(reducer, 0));
		dispatch('inc');
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		const [value] = renderHooks(comp, () => useReducer(reducer, 0));
		expect(value).toBe(1);
	});

	it('does not queue anything when the reducer returns the same value', () => {
		const comp = createComponent();
		const reducer = s => s;
		const [, dispatch] = renderHooks(comp, () => useReducer(reducer, 3));
		dispatch('noop');
		expect(comp.setState).not.toHaveBeenCalled();
		// no pending values -> true
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
	});

	describe('with a previous shouldComponentUpdate', () => {
		it('calls the previous sCU with the given arguments and this', () => {
			const comp = createComponent();
			const prev = vi.fn(function () {
				return false;
			});
			comp.shouldComponentUpdate = prev;
			renderHooks(comp, () => useState(0));

			const nextProps = { x: 1 };
			const nextState = { y: 2 };
			const nextCtx = { z: 3 };
			comp.shouldComponentUpdate(nextProps, nextState, nextCtx);

			expect(prev).toHaveBeenCalledTimes(1);
			expect(prev).toHaveBeenCalledWith(nextProps, nextState, nextCtx);
			expect(prev.mock.contexts[0]).toBe(comp);
		});

		it('returns true when previous sCU says false but hook state changed', () => {
			const comp = createComponent();
			comp.shouldComponentUpdate = vi.fn(() => false);
			const [, setState] = renderHooks(comp, () => useState(0));
			setState(1);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		});

		it('returns false when previous sCU says false and nothing changed', () => {
			const comp = createComponent();
			comp.shouldComponentUpdate = vi.fn(() => false);
			const [, setState] = renderHooks(comp, () => useState(NaN));
			setState(NaN);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
		});

		it('returns true when previous sCU says true even if hook values are equal', () => {
			const comp = createComponent();
			comp.shouldComponentUpdate = vi.fn(() => true);
			const [, setState] = renderHooks(comp, () => useState(NaN));
			setState(NaN);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		});

		it('returns true when props differ regardless of previous sCU', () => {
			const comp = createComponent({ a: 1 });
			comp.shouldComponentUpdate = vi.fn(() => false);
			const [, setState] = renderHooks(comp, () => useState(NaN));
			setState(NaN);
			expect(comp.shouldComponentUpdate({ a: 2 }, {}, {})).toBe(true);
		});
	});
});
