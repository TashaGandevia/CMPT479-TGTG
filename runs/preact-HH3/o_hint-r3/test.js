import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('preact', () => ({ options: {} }));

import { options } from 'preact';
import { useReducer, useState } from '../hooks/src/index.js';

function createComponent(extra) {
	return {
		props: {},
		state: {},
		_bits: 0,
		setState: vi.fn(),
		...extra
	};
}

// Simulates a render pass of `component`, running `fn` as the render function
function renderWith(component, fn) {
	const vnode = { _component: component, props: component.props };
	options._render(vnode);
	return fn();
}

const reducer = (state, action) => action;

describe('updateHookState (via useReducer / useState)', () => {
	let component;
	let dispatch;

	beforeEach(() => {
		component = createComponent();
		dispatch = undefined;
	});

	function mountReducer(initial = 0, comp = component) {
		return renderWith(comp, () => {
			const [value, d] = useReducer(reducer, initial);
			dispatch = d;
			return value;
		});
	}

	it('installs itself as shouldComponentUpdate on the component', () => {
		mountReducer();
		expect(typeof component.shouldComponentUpdate).toBe('function');
	});

	it('returns true when no hook has a pending next value', () => {
		mountReducer(0);
		expect(component.shouldComponentUpdate(component.props, {}, {})).toBe(true);
	});

	it('returns true when the component has no hooks list', () => {
		mountReducer(0);
		delete component.__hooks;
		expect(component.shouldComponentUpdate(component.props, {}, {})).toBe(true);
	});

	it('returns true when a dispatched value differs from the current value', () => {
		mountReducer(0);
		dispatch(1);
		expect(component.setState).toHaveBeenCalledTimes(1);
		expect(component.shouldComponentUpdate(component.props, {}, {})).toBe(true);
	});

	it('commits the pending value so the next render sees it', () => {
		mountReducer(0);
		dispatch(5);
		component.shouldComponentUpdate(component.props, {}, {});
		const value = renderWith(component, () => useReducer(reducer, 0)[0]);
		expect(value).toBe(5);
	});

	it('clears the pending value after it is processed', () => {
		mountReducer(0);
		dispatch(5);
		component.shouldComponentUpdate(component.props, {}, {});
		expect(component.__hooks._list[0]._nextValue).toBeUndefined();
		expect(component.__hooks._list[0]._value[0]).toBe(5);
		// second call: nothing pending => true
		expect(component.shouldComponentUpdate(component.props, {}, {})).toBe(true);
	});

	it('returns false when the pending value equals the current value (same props)', () => {
		mountReducer(0);
		dispatch(1);
		dispatch(0); // back to the original value before the update is processed
		expect(component.shouldComponentUpdate(component.props, {}, {})).toBe(false);
	});

	it('returns true when props differ even if the values are equal', () => {
		mountReducer(0);
		dispatch(1);
		dispatch(0);
		expect(component.shouldComponentUpdate({ other: true }, {}, {})).toBe(true);
	});

	it('treats NaN as equal to NaN (Object.is semantics)', () => {
		mountReducer(NaN);
		dispatch(1);
		dispatch(NaN);
		expect(component.shouldComponentUpdate(component.props, {}, {})).toBe(false);
	});

	it('returns true if any of several hooks changed', () => {
		let d1, d2;
		renderWith(component, () => {
			d1 = useReducer(reducer, 'a')[1];
			d2 = useReducer(reducer, 'b')[1];
		});
		d1('a2');
		d1('a'); // unchanged
		d2('b2'); // changed
		expect(component.shouldComponentUpdate(component.props, {}, {})).toBe(true);
	});

	it('returns false if all hooks with pending values are unchanged', () => {
		let d1, d2;
		renderWith(component, () => {
			d1 = useReducer(reducer, 'a')[1];
			d2 = useReducer(reducer, 'b')[1];
		});
		d1('x');
		d1('a');
		d2('y');
		d2('b');
		expect(component.shouldComponentUpdate(component.props, {}, {})).toBe(false);
	});

	it('processes all pending hooks, not just the first changed one', () => {
		let d1, d2;
		renderWith(component, () => {
			d1 = useReducer(reducer, 'a')[1];
			d2 = useReducer(reducer, 'b')[1];
		});
		d1('a2');
		d2('b2');
		component.shouldComponentUpdate(component.props, {}, {});
		const list = component.__hooks._list;
		expect(list[0]._nextValue).toBeUndefined();
		expect(list[1]._nextValue).toBeUndefined();
		expect(list[0]._value[0]).toBe('a2');
		expect(list[1]._value[0]).toBe('b2');
	});

	it('works with useState too', () => {
		let setter;
		renderWith(component, () => {
			setter = useState(0)[1];
		});
		setter(10);
		expect(component.setState).toHaveBeenCalled();
		expect(component.shouldComponentUpdate(component.props, {}, {})).toBe(true);
		const value = renderWith(component, () => useState(0)[0]);
		expect(value).toBe(10);
	});

	it('useState: returns false when set back to the original value', () => {
		let setter;
		renderWith(component, () => {
			setter = useState(0)[1];
		});
		setter(3);
		setter(0);
		expect(component.shouldComponentUpdate(component.props, {}, {})).toBe(false);
	});

	describe('with a previous shouldComponentUpdate', () => {
		it('calls the previous sCU with the same arguments and `this`', () => {
			const prev = vi.fn(function () {
				return true;
			});
			const comp = createComponent({ shouldComponentUpdate: prev });
			mountReducer(0, comp);
			const p = comp.props;
			const s = { s: 1 };
			const c = { c: 1 };
			comp.shouldComponentUpdate(p, s, c);
			expect(prev).toHaveBeenCalledTimes(1);
			expect(prev).toHaveBeenCalledWith(p, s, c);
			expect(prev.mock.contexts[0]).toBe(comp);
		});

		it('returns true when previous sCU returns false but hook state changed', () => {
			const prev = vi.fn(() => false);
			const comp = createComponent({ shouldComponentUpdate: prev });
			mountReducer(0, comp);
			dispatch(1);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		});

		it('returns false when previous sCU returns false and hook state is unchanged', () => {
			const prev = vi.fn(() => false);
			const comp = createComponent({ shouldComponentUpdate: prev });
			mountReducer(0, comp);
			dispatch(1);
			dispatch(0);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(false);
			expect(prev).toHaveBeenCalled();
		});

		it('returns true when previous sCU returns true and hook state is unchanged', () => {
			const prev = vi.fn(() => true);
			const comp = createComponent({ shouldComponentUpdate: prev });
			mountReducer(0, comp);
			dispatch(1);
			dispatch(0);
			expect(comp.shouldComponentUpdate(comp.props, {}, {})).toBe(true);
		});

		it('still commits pending values when previous sCU is present', () => {
			const prev = vi.fn(() => false);
			const comp = createComponent({ shouldComponentUpdate: prev });
			mountReducer(0, comp);
			dispatch(7);
			comp.shouldComponentUpdate(comp.props, {}, {});
			expect(comp.__hooks._list[0]._value[0]).toBe(7);
			expect(comp.__hooks._list[0]._nextValue).toBeUndefined();
		});
	});
});
