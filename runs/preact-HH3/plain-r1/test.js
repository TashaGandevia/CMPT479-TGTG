import { describe, it, expect, vi } from 'vitest';
import { options } from 'preact';
import { useReducer, useState } from '../hooks/src/index.js';

// Drives hooks without a DOM by invoking preact's render option directly.
function createComponent(props = {}) {
	return {
		props,
		state: {},
		setState: vi.fn()
	};
}

function renderWith(comp, fn) {
	options._render({ _component: comp });
	return fn();
}

const reducer = (s, a) => a;

describe('updateHookState (via useReducer shouldComponentUpdate)', () => {
	it('installs shouldComponentUpdate on the component', () => {
		const comp = createComponent();
		renderWith(comp, () => useReducer(reducer, 1));
		expect(typeof comp.shouldComponentUpdate).toBe('function');
	});

	it('returns true when no hook has a pending next value', () => {
		const comp = createComponent();
		renderWith(comp, () => useReducer(reducer, 1));
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
	});

	it('returns true when component __hooks is missing', () => {
		const comp = createComponent();
		renderWith(comp, () => useReducer(reducer, 1));
		delete comp.__hooks;
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
	});

	it('returns true and commits the value when a pending value differs', () => {
		const comp = createComponent();
		const [, dispatch] = renderWith(comp, () => useReducer(reducer, 1));
		dispatch(2);
		expect(comp.setState).toHaveBeenCalledTimes(1);

		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);

		const [value] = renderWith(comp, () => useReducer(reducer, 1));
		expect(value).toBe(2);
		// pending value is cleared
		expect(comp.__hooks._list[0]._nextValue).toBeUndefined();
		expect(comp.__hooks._list[0]._value[0]).toBe(2);
	});

	it('returns false when pending value equals the current value and props are unchanged', () => {
		const comp = createComponent();
		const [, dispatch] = renderWith(comp, () => useReducer(reducer, 1));
		dispatch(2);
		dispatch(1); // back to the original value

		expect(comp.__hooks._list[0]._nextValue).toBeDefined();
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);

		const [value] = renderWith(comp, () => useReducer(reducer, 1));
		expect(value).toBe(1);
		expect(comp.__hooks._list[0]._nextValue).toBeUndefined();
	});

	it('returns true when props changed even if values are equal', () => {
		const comp = createComponent({ a: 1 });
		const [, dispatch] = renderWith(comp, () => useReducer(reducer, 1));
		dispatch(2);
		dispatch(1);
		expect(comp.shouldComponentUpdate({ a: 2 }, {}, {})).toBe(true);
	});

	it('returns true if at least one of several hooks changed, and commits all', () => {
		const comp = createComponent();
		const [[, dispatchA], [, dispatchB]] = renderWith(comp, () => [
			useReducer(reducer, 'a'),
			useReducer(reducer, 'b')
		]);
		dispatchA('x');
		dispatchA('a'); // equal to original
		dispatchB('y'); // changed

		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);

		const [[a], [b]] = renderWith(comp, () => [
			useReducer(reducer, 'a'),
			useReducer(reducer, 'b')
		]);
		expect(a).toBe('a');
		expect(b).toBe('y');
		expect(comp.__hooks._list[0]._nextValue).toBeUndefined();
		expect(comp.__hooks._list[1]._nextValue).toBeUndefined();
	});

	it('returns false when all pending values equal their current values', () => {
		const comp = createComponent();
		const [[, dispatchA], [, dispatchB]] = renderWith(comp, () => [
			useReducer(reducer, 'a'),
			useReducer(reducer, 'b')
		]);
		dispatchA('x');
		dispatchA('a');
		dispatchB('y');
		dispatchB('b');
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
	});

	it('treats NaN as equal to NaN (Object.is semantics)', () => {
		const comp = createComponent();
		const [, dispatch] = renderWith(comp, () => useReducer(reducer, NaN));
		dispatch(1);
		dispatch(NaN);
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
	});

	it('works with useState setters', () => {
		const comp = createComponent();
		const [, setState] = renderWith(comp, () => useState(0));
		setState(5);
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		const [value] = renderWith(comp, () => useState(0));
		expect(value).toBe(5);

		setState(6);
		setState(5);
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
	});

	describe('with a previous shouldComponentUpdate', () => {
		it('calls the previous scu with this, args and ORs its result', () => {
			const comp = createComponent();
			const seen = [];
			comp.shouldComponentUpdate = function (p, s, c) {
				seen.push([this, p, s, c]);
				return false;
			};
			const [, dispatch] = renderWith(comp, () => useReducer(reducer, 1));
			dispatch(2);
			dispatch(1);

			const p = comp.props;
			const s = { s: 1 };
			const c = { c: 1 };
			// prev scu false, shouldUpdate false => false
			expect(comp.shouldComponentUpdate(p, s, c)).toBe(false);
			expect(seen.length).toBe(1);
			expect(seen[0][0]).toBe(comp);
			expect(seen[0][1]).toBe(p);
			expect(seen[0][2]).toBe(s);
			expect(seen[0][3]).toBe(c);
		});

		it('returns true if previous scu returns true even when hooks do not require update', () => {
			const comp = createComponent();
			comp.shouldComponentUpdate = vi.fn(() => true);
			const [, dispatch] = renderWith(comp, () => useReducer(reducer, 1));
			dispatch(2);
			dispatch(1);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		});

		it('returns true if hooks require update even when previous scu returns false', () => {
			const comp = createComponent();
			comp.shouldComponentUpdate = vi.fn(() => false);
			const [, dispatch] = renderWith(comp, () => useReducer(reducer, 1));
			dispatch(2);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		});
	});
});
