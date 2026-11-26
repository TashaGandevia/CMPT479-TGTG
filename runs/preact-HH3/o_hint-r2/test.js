import { describe, it, expect, vi } from 'vitest';
import { options } from 'preact';
import { useReducer, useState } from '../hooks/src/index.js';

// Drive hooks without a DOM: invoke the hooks' render option manually.
function beginRender(comp) {
	const vnode = { _component: comp, __c: comp };
	const fn = options._render || options.__r;
	fn(vnode);
}

function makeComponent(extra) {
	return Object.assign({ props: { a: 1 }, state: {}, setState: vi.fn() }, extra);
}

const reducer = (s, a) => a;

describe('updateHookState (via useReducer / useState)', () => {
	it('returns true when the component has no hooks list', () => {
		const comp = makeComponent();
		beginRender(comp);
		useReducer(reducer, 0);
		delete comp.__hooks;
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
	});

	it('returns true when there are no pending values and props are the same', () => {
		const comp = makeComponent();
		beginRender(comp);
		useReducer(reducer, 0);
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
	});

	it('returns true and commits the value when a pending value differs', () => {
		const comp = makeComponent();
		beginRender(comp);
		const [, dispatch] = useReducer(reducer, 0);
		dispatch(5);
		expect(comp.setState).toHaveBeenCalled();
		const list = comp.__hooks._list;
		expect(list[0]._nextValue).toEqual([5, expect.any(Function)]);

		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		expect(list[0]._nextValue).toBeUndefined();
		expect(list[0]._value[0]).toBe(5);
	});

	it('returns false when the pending value equals the current value and props are the same', () => {
		const comp = makeComponent();
		beginRender(comp);
		const [, dispatch] = useReducer(reducer, 0);
		dispatch(1);
		dispatch(0); // back to the committed value
		const list = comp.__hooks._list;
		expect(list[0]._nextValue).toBeTruthy();

		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
		// pending value is still consumed
		expect(list[0]._nextValue).toBeUndefined();
		expect(list[0]._value[0]).toBe(0);
	});

	it('returns true when props changed even if the pending value is unchanged', () => {
		const comp = makeComponent();
		beginRender(comp);
		const [, dispatch] = useReducer(reducer, 0);
		dispatch(1);
		dispatch(0);
		const newProps = { a: 2 };
		expect(comp.shouldComponentUpdate(newProps, {}, {})).toBe(true);
		expect(comp.__hooks._list[0]._nextValue).toBeUndefined();
	});

	it('processes all hooks and returns true if any one changed', () => {
		const comp = makeComponent();
		beginRender(comp);
		const [, d1] = useReducer(reducer, 0);
		const [, d2] = useReducer(reducer, 'x');
		d1(1);
		d1(0); // unchanged
		d2('y'); // changed
		const list = comp.__hooks._list;

		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		expect(list[0]._nextValue).toBeUndefined();
		expect(list[1]._nextValue).toBeUndefined();
		expect(list[0]._value[0]).toBe(0);
		expect(list[1]._value[0]).toBe('y');
	});

	it('returns false when several hooks have pending values that are all unchanged', () => {
		const comp = makeComponent();
		beginRender(comp);
		const [, d1] = useReducer(reducer, 0);
		const [, d2] = useReducer(reducer, 'x');
		d1(1);
		d1(0);
		d2('y');
		d2('x');
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
	});

	it('works through useState', () => {
		const comp = makeComponent();
		beginRender(comp);
		const [, setState] = useState(10);
		setState(11);
		const list = comp.__hooks._list;
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		expect(list[0]._value[0]).toBe(11);
		expect(list[0]._nextValue).toBeUndefined();
	});

	it('works with functional updates through useState', () => {
		const comp = makeComponent();
		beginRender(comp);
		const [, setState] = useState(1);
		setState(s => s + 1);
		setState(s => s + 1);
		expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		expect(comp.__hooks._list[0]._value[0]).toBe(3);
	});

	describe('with a previous shouldComponentUpdate', () => {
		it('delegates to it with the same arguments and context', () => {
			const prev = vi.fn(() => true);
			const comp = makeComponent({ shouldComponentUpdate: prev });
			beginRender(comp);
			useReducer(reducer, 0);

			const p = comp.props;
			const s = { s: 1 };
			const c = { c: 1 };
			comp.shouldComponentUpdate(p, s, c);
			expect(prev).toHaveBeenCalledTimes(1);
			expect(prev).toHaveBeenCalledWith(p, s, c);
			expect(prev.mock.contexts[0]).toBe(comp);
		});

		it('returns true if previous returns false but hook state requires update', () => {
			const prev = vi.fn(() => false);
			const comp = makeComponent({ shouldComponentUpdate: prev });
			beginRender(comp);
			const [, dispatch] = useReducer(reducer, 0);
			dispatch(9);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
			expect(prev).toHaveBeenCalled();
		});

		it('returns true if previous returns true even when hook state does not require update', () => {
			const prev = vi.fn(() => true);
			const comp = makeComponent({ shouldComponentUpdate: prev });
			beginRender(comp);
			const [, dispatch] = useReducer(reducer, 0);
			dispatch(1);
			dispatch(0);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		});

		it('returns false if both previous and hook state say no update', () => {
			const prev = vi.fn(() => false);
			const comp = makeComponent({ shouldComponentUpdate: prev });
			beginRender(comp);
			const [, dispatch] = useReducer(reducer, 0);
			dispatch(1);
			dispatch(0);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
			expect(prev).toHaveBeenCalledTimes(1);
		});

		it('does not call previous when component has no hooks list', () => {
			const prev = vi.fn(() => false);
			const comp = makeComponent({ shouldComponentUpdate: prev });
			beginRender(comp);
			useReducer(reducer, 0);
			delete comp.__hooks;
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
			expect(prev).not.toHaveBeenCalled();
		});
	});
});
