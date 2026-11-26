import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component', () => ({
	enqueueRender: vi.fn()
}));

import { createContext } from '../src/create-context.js';
import { enqueueRender } from '../src/component';
import { COMPONENT_FORCE } from '../src/constants';

describe('createContext', () => {
	beforeEach(() => {
		enqueueRender.mockClear();
	});

	it('returns a function with an id prefixed by __cC', () => {
		const Context = createContext('default');
		expect(typeof Context).toBe('function');
		expect(Context._id).toMatch(/^__cC\d+$/);
	});

	it('generates unique, incrementing ids for each context', () => {
		const A = createContext(1);
		const B = createContext(2);
		expect(A._id).not.toBe(B._id);
		const numA = Number(A._id.slice(4));
		const numB = Number(B._id.slice(4));
		expect(numB).toBe(numA + 1);
	});

	it('stores the default value', () => {
		const obj = { a: 1 };
		expect(createContext(obj)._defaultValue).toBe(obj);
		expect(createContext(undefined)._defaultValue).toBeUndefined();
		expect(createContext(0)._defaultValue).toBe(0);
	});

	it('sets Provider, _contextRef and Consumer.contextType to the context itself', () => {
		const Context = createContext(null);
		expect(Context.Provider).toBe(Context);
		expect(Context._contextRef).toBe(Context);
		expect(Context.Consumer.contextType).toBe(Context);
	});

	it('Consumer calls children with the context value', () => {
		const Context = createContext('x');
		const children = vi.fn(v => 'rendered:' + v);
		const result = Context.Consumer({ children }, 'val');
		expect(children).toHaveBeenCalledWith('val');
		expect(result).toBe('rendered:val');
	});

	describe('Provider', () => {
		it('returns props.children', () => {
			const Context = createContext();
			const inst = {};
			const children = ['a', 'b'];
			expect(Context.call(inst, { children })).toBe(children);
		});

		it('sets up getChildContext mapping context id to the instance', () => {
			const Context = createContext();
			const inst = {};
			Context.call(inst, { children: null });
			expect(typeof inst.getChildContext).toBe('function');
			const ctx = inst.getChildContext();
			expect(ctx[Context._id]).toBe(inst);
			expect(inst.getChildContext()).toBe(ctx);
			expect(typeof inst.sub).toBe('function');
			expect(typeof inst.shouldComponentUpdate).toBe('function');
			expect(typeof inst.componentWillUnmount).toBe('function');
		});

		it('does not re-initialize if getChildContext already exists', () => {
			const Context = createContext();
			const inst = {};
			Context.call(inst, { children: 1 });
			const gcc = inst.getChildContext;
			const sub = inst.sub;
			Context.call(inst, { children: 2 });
			expect(inst.getChildContext).toBe(gcc);
			expect(inst.sub).toBe(sub);
		});

		it('re-renders subscribers with force flag when value changes', () => {
			const Context = createContext();
			const inst = {};
			Context.call(inst, { children: null });
			inst.props = { value: 1 };

			const c1 = { _bits: 0 };
			const c2 = { _bits: 0 };
			inst.sub(c1);
			inst.sub(c2);

			inst.shouldComponentUpdate({ value: 2 });

			expect(enqueueRender).toHaveBeenCalledTimes(2);
			expect(enqueueRender).toHaveBeenCalledWith(c1);
			expect(enqueueRender).toHaveBeenCalledWith(c2);
			expect(c1._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
			expect(c2._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
		});

		it('does not re-render subscribers when value is unchanged', () => {
			const Context = createContext();
			const inst = {};
			Context.call(inst, { children: null });
			inst.props = { value: 1 };
			const c = { _bits: 0 };
			inst.sub(c);

			inst.shouldComponentUpdate({ value: 1 });
			expect(enqueueRender).not.toHaveBeenCalled();
			expect(c._bits).toBe(0);
		});

		it('uses loose inequality when comparing values', () => {
			const Context = createContext();
			const inst = {};
			Context.call(inst, { children: null });
			inst.props = { value: 1 };
			inst.sub({ _bits: 0 });

			inst.shouldComponentUpdate({ value: '1' });
			expect(enqueueRender).not.toHaveBeenCalled();
		});

		it('preserves other bits on subscriber when forcing', () => {
			const Context = createContext();
			const inst = {};
			Context.call(inst, { children: null });
			inst.props = { value: 1 };
			const c = { _bits: 0 };
			c._bits = 1 << 10;
			inst.sub(c);
			inst.shouldComponentUpdate({ value: 2 });
			expect(c._bits & (1 << 10)).toBe(1 << 10);
			expect(c._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
		});

		it('sub adds a subscriber only once (set semantics)', () => {
			const Context = createContext();
			const inst = {};
			Context.call(inst, { children: null });
			inst.props = { value: 1 };
			const c = { _bits: 0 };
			inst.sub(c);
			inst.sub(c);
			inst.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).toHaveBeenCalledTimes(1);
		});

		it('unsubscribes a consumer when it unmounts and calls its original componentWillUnmount', () => {
			const Context = createContext();
			const inst = {};
			Context.call(inst, { children: null });
			inst.props = { value: 1 };

			const old = vi.fn();
			const c = { _bits: 0, componentWillUnmount: old };
			inst.sub(c);
			expect(c.componentWillUnmount).not.toBe(old);

			c.componentWillUnmount();
			expect(old).toHaveBeenCalledTimes(1);

			inst.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).not.toHaveBeenCalled();
		});

		it('works when the consumer has no original componentWillUnmount', () => {
			const Context = createContext();
			const inst = {};
			Context.call(inst, { children: null });
			inst.props = { value: 1 };
			const c = { _bits: 0 };
			inst.sub(c);
			expect(() => c.componentWillUnmount()).not.toThrow();
			inst.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).not.toHaveBeenCalled();
		});

		it('consumer unmount after provider unmount does not throw and still calls original', () => {
			const Context = createContext();
			const inst = {};
			Context.call(inst, { children: null });
			const old = vi.fn();
			const c = { _bits: 0, componentWillUnmount: old };
			inst.sub(c);

			inst.componentWillUnmount();
			expect(() => c.componentWillUnmount()).not.toThrow();
			expect(old).toHaveBeenCalledTimes(1);
		});

		it('calls original componentWillUnmount with the consumer as this', () => {
			const Context = createContext();
			const inst = {};
			Context.call(inst, { children: null });
			let thisArg;
			const c = {
				_bits: 0,
				componentWillUnmount() {
					thisArg = this;
				}
			};
			inst.sub(c);
			c.componentWillUnmount();
			expect(thisArg).toBe(c);
		});
	});
});
