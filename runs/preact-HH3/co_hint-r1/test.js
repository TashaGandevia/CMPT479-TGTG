import { describe, it, expect, vi, beforeEach } from 'vitest';
import { options } from 'preact';
import { useState, useReducer } from '../hooks/src/index.js';

function createComponent(props = {}) {
	return {
		props,
		state: {},
		context: {},
		_renderCallbacks: [],
		setState: vi.fn()
	};
}

// Simulates a render pass of a component through the preact options hooks
// that hooks/src/index.js installs.
function renderWith(comp, fn) {
	const vnode = { _component: comp, _original: vnode };
	if (options._diff) options._diff(vnode);
	if (options._render) options._render(vnode);
	let result;
	try {
		result = fn();
	} finally {
		if (options.diffed) options.diffed(vnode);
	}
	return result;
}

const reducer = (state, action) => action;

describe('updateHookState (via useReducer / useState)', () => {
	let comp;

	beforeEach(() => {
		comp = createComponent();
	});

	it('installs updateHookState as shouldComponentUpdate', () => {
		renderWith(comp, () => useReducer(reducer, 0));
		expect(typeof comp.shouldComponentUpdate).toBe('function');
	});

	it('returns true when the component has no hooks list', () => {
		renderWith(comp, () => useReducer(reducer, 0));
		delete comp.__hooks;
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
	});

	it('returns true when there are no pending next values', () => {
		renderWith(comp, () => useReducer(reducer, 0));
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
	});

	it('returns true when props differ, even if the state change round-trips to the same value', () => {
		const [, dispatch] = renderWith(comp, () => useReducer(reducer, 0));
		dispatch(1);
		dispatch(0);
		expect(comp.shouldComponentUpdate({ other: true }, {}, {})).toBe(true);
	});

	it('returns true when a pending value differs from the current one', () => {
		const [, dispatch] = renderWith(comp, () => useReducer(reducer, 0));
		dispatch(1);
		expect(comp.setState).toHaveBeenCalledTimes(1);
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
	});

	it('commits the pending value and clears _nextValue', () => {
		const [, dispatch] = renderWith(comp, () => useReducer(reducer, 0));
		dispatch(5);
		const item = comp.__hooks._list[0];
		expect(item._nextValue).toBeDefined();
		comp.shouldComponentUpdate(comp.props, {}, {});
		expect(item._nextValue).toBeUndefined();
		expect(item._value[0]).toBe(5);

		const [value] = renderWith(comp, () => useReducer(reducer, 0));
		expect(value).toBe(5);
	});

	it('returns false when the pending value equals the current value and props are unchanged', () => {
		const [, dispatch] = renderWith(comp, () => useReducer(reducer, 0));
		dispatch(1);
		dispatch(0);
		expect(comp.setState).toHaveBeenCalledTimes(2);
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
		expect(comp.__hooks._list[0]._nextValue).toBeUndefined();
	});

	it('works with useState as well', () => {
		const [, setState] = renderWith(comp, () => useState(0));
		setState(3);
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		const [value] = renderWith(comp, () => useState(0));
		expect(value).toBe(3);
	});

	it('returns true if any one of multiple hooks changed', () => {
		const [[, dispatchA], [, dispatchB]] = renderWith(comp, () => [
			useReducer(reducer, 0),
			useReducer(reducer, 'a')
		]);
		dispatchA(1);
		dispatchA(0); // round trip: unchanged
		dispatchB('b'); // changed
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		expect(comp.__hooks._list[0]._nextValue).toBeUndefined();
		expect(comp.__hooks._list[1]._nextValue).toBeUndefined();
		expect(comp.__hooks._list[1]._value[0]).toBe('b');
	});

	it('returns false if all hooks round-trip to their current values', () => {
		const [[, dispatchA], [, dispatchB]] = renderWith(comp, () => [
			useReducer(reducer, 0),
			useReducer(reducer, 'a')
		]);
		dispatchA(1);
		dispatchA(0);
		dispatchB('b');
		dispatchB('a');
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
	});

	it('processes all hooks with pending values, not just the first changed one', () => {
		const [[, dispatchA], [, dispatchB]] = renderWith(comp, () => [
			useReducer(reducer, 0),
			useReducer(reducer, 'a')
		]);
		dispatchA(1);
		dispatchB('b');
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		expect(comp.__hooks._list[0]._value[0]).toBe(1);
		expect(comp.__hooks._list[1]._value[0]).toBe('b');
		expect(comp.__hooks._list[0]._nextValue).toBeUndefined();
		expect(comp.__hooks._list[1]._nextValue).toBeUndefined();
	});

	describe('with a previously defined shouldComponentUpdate', () => {
		it('calls the previous sCU with the same arguments and this', () => {
			const prev = vi.fn(() => false);
			comp.shouldComponentUpdate = prev;
			const [, dispatch] = renderWith(comp, () => useReducer(reducer, 0));
			dispatch(1);
			dispatch(0);
			const p = comp.props;
			const s = { s: 1 };
			const c = { c: 1 };
			comp.shouldComponentUpdate(p, s, c);
			expect(prev).toHaveBeenCalledTimes(1);
			expect(prev).toHaveBeenCalledWith(p, s, c);
			expect(prev.mock.contexts[0]).toBe(comp);
		});

		it('returns false when both previous sCU and hooks say no update', () => {
			comp.shouldComponentUpdate = vi.fn(() => false);
			const [, dispatch] = renderWith(comp, () => useReducer(reducer, 0));
			dispatch(1);
			dispatch(0);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
		});

		it('returns true when previous sCU says false but the hook state changed', () => {
			comp.shouldComponentUpdate = vi.fn(() => false);
			const [, dispatch] = renderWith(comp, () => useReducer(reducer, 0));
			dispatch(1);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		});

		it('returns true when previous sCU says true even if hook state is unchanged', () => {
			comp.shouldComponentUpdate = vi.fn(() => true);
			const [, dispatch] = renderWith(comp, () => useReducer(reducer, 0));
			dispatch(1);
			dispatch(0);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		});

		it('does not call the previous sCU when there are no hooks', () => {
			const prev = vi.fn(() => false);
			comp.shouldComponentUpdate = prev;
			renderWith(comp, () => useReducer(reducer, 0));
			delete comp.__hooks;
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
			expect(prev).not.toHaveBeenCalled();
		});
	});
});
