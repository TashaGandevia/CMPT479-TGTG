import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component', () => ({
	enqueueRender: vi.fn()
}));

import { createContext, i as counterBinding } from '../src/create-context.js';
import { enqueueRender } from '../src/component';
import { COMPONENT_FORCE } from '../src/constants';

describe('createContext', () => {
	beforeEach(() => {
		enqueueRender.mockClear();
	});

	describe('shape of the returned context', () => {
		it('returns a function with _id, _defaultValue, Provider and Consumer', () => {
			const Ctx = createContext('def');
			expect(typeof Ctx).toBe('function');
			expect(typeof Ctx._id).toBe('string');
			expect(Ctx._id.indexOf('__cC')).toBe(0);
			expect(Ctx._defaultValue).toBe('def');
			expect(typeof Ctx.Consumer).toBe('function');
		});

		it('stores undefined default value when none provided', () => {
			const Ctx = createContext();
			expect(Ctx._defaultValue).toBeUndefined();
		});

		it('Provider, _contextRef and Consumer.contextType all reference the context', () => {
			const Ctx = createContext(1);
			expect(Ctx.Provider).toBe(Ctx);
			expect(Ctx._contextRef).toBe(Ctx);
			expect(Ctx.Consumer.contextType).toBe(Ctx);
		});

		it('generates unique ids for each context', () => {
			const a = createContext(1);
			const b = createContext(2);
			expect(a._id).not.toBe(b._id);
		});

		it('increments the exported counter on each call', () => {
			const before = counterBinding;
			const Ctx = createContext(1);
			expect(counterBinding).toBe(before + 1);
			expect(Ctx._id).toBe('__cC' + before);
		});
	});

	describe('Consumer', () => {
		it('calls children with the context value and returns the result', () => {
			const Ctx = createContext(0);
			const children = vi.fn(v => 'rendered:' + v);
			const result = Ctx.Consumer({ children }, 42);
			expect(children).toHaveBeenCalledTimes(1);
			expect(children).toHaveBeenCalledWith(42);
			expect(result).toBe('rendered:42');
		});
	});

	describe('Provider', () => {
		it('returns props.children', () => {
			const Ctx = createContext(0);
			const inst = {};
			const children = ['a', 'b'];
			expect(Ctx.call(inst, { children })).toBe(children);
		});

		it('sets up lifecycle helpers on first render', () => {
			const Ctx = createContext(0);
			const inst = {};
			Ctx.call(inst, { children: null });
			expect(typeof inst.getChildContext).toBe('function');
			expect(typeof inst.componentWillUnmount).toBe('function');
			expect(typeof inst.shouldComponentUpdate).toBe('function');
			expect(typeof inst.sub).toBe('function');
		});

		it('getChildContext maps the context id to the provider instance', () => {
			const Ctx = createContext(0);
			const inst = {};
			Ctx.call(inst, { children: null });
			const ctx = inst.getChildContext();
			expect(ctx[Ctx._id]).toBe(inst);
			expect(inst.getChildContext()).toBe(ctx);
		});

		it('does not re-initialize on subsequent renders', () => {
			const Ctx = createContext(0);
			const inst = {};
			Ctx.call(inst, { children: null });
			const { getChildContext, sub, shouldComponentUpdate } = inst;
			Ctx.call(inst, { children: 'x' });
			expect(inst.getChildContext).toBe(getChildContext);
			expect(inst.sub).toBe(sub);
			expect(inst.shouldComponentUpdate).toBe(shouldComponentUpdate);
		});

		it('keeps separate state per provider instance', () => {
			const Ctx = createContext(0);
			const a = {};
			const b = {};
			Ctx.call(a, { children: null });
			Ctx.call(b, { children: null });
			expect(a.getChildContext()[Ctx._id]).toBe(a);
			expect(b.getChildContext()[Ctx._id]).toBe(b);

			const consumer = { _bits: 0 };
			a.sub(consumer);
			a.props = { value: 1 };
			b.props = { value: 1 };
			b.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).not.toHaveBeenCalled();
			a.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).toHaveBeenCalledWith(consumer);
		});
	});

	describe('shouldComponentUpdate', () => {
		function setup(value) {
			const Ctx = createContext(0);
			const inst = { props: { value } };
			Ctx.call(inst, { children: null });
			return inst;
		}

		it('forces and enqueues all subscribers when value changes', () => {
			const inst = setup(1);
			const c1 = { _bits: 0 };
			const c2 = { _bits: 0 };
			inst.sub(c1);
			inst.sub(c2);

			inst.shouldComponentUpdate({ value: 2 });

			expect(c1._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
			expect(c2._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
			expect(enqueueRender).toHaveBeenCalledTimes(2);
			expect(enqueueRender).toHaveBeenCalledWith(c1);
			expect(enqueueRender).toHaveBeenCalledWith(c2);
		});

		it('preserves existing bits on subscribers', () => {
			const inst = setup(1);
			const c = { _bits: 1 << 10 };
			inst.sub(c);
			inst.shouldComponentUpdate({ value: 2 });
			expect(c._bits & (1 << 10)).toBe(1 << 10);
			expect(c._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
		});

		it('does nothing when the value is unchanged', () => {
			const inst = setup(1);
			const c = { _bits: 0 };
			inst.sub(c);
			inst.shouldComponentUpdate({ value: 1 });
			expect(c._bits).toBe(0);
			expect(enqueueRender).not.toHaveBeenCalled();
		});

		it('uses loose inequality (1 vs "1" is not a change)', () => {
			const inst = setup(1);
			const c = { _bits: 0 };
			inst.sub(c);
			inst.shouldComponentUpdate({ value: '1' });
			expect(enqueueRender).not.toHaveBeenCalled();
		});

		it('does not enqueue anything when there are no subscribers', () => {
			const inst = setup(1);
			inst.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).not.toHaveBeenCalled();
		});

		it('does not return false (allows provider to update)', () => {
			const inst = setup(1);
			expect(inst.shouldComponentUpdate({ value: 2 })).toBeUndefined();
		});

		it('subscribing the same component twice only enqueues it once per change', () => {
			const inst = setup(1);
			const c = { _bits: 0 };
			inst.sub(c);
			inst.sub(c);
			inst.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).toHaveBeenCalledTimes(1);
		});
	});

	describe('sub', () => {
		function setup() {
			const Ctx = createContext(0);
			const inst = { props: { value: 1 } };
			Ctx.call(inst, { children: null });
			return inst;
		}

		it('wraps the subscriber componentWillUnmount', () => {
			const inst = setup();
			const old = vi.fn();
			const c = { _bits: 0, componentWillUnmount: old };
			inst.sub(c);
			expect(c.componentWillUnmount).not.toBe(old);
			expect(typeof c.componentWillUnmount).toBe('function');
		});

		it('unsubscribes on unmount and calls the original handler with component as this', () => {
			const inst = setup();
			let thisArg;
			const old = vi.fn(function () {
				thisArg = this;
			});
			const c = { _bits: 0, componentWillUnmount: old };
			inst.sub(c);

			c.componentWillUnmount();
			expect(old).toHaveBeenCalledTimes(1);
			expect(thisArg).toBe(c);

			inst.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).not.toHaveBeenCalled();
		});

		it('works when the subscriber has no original componentWillUnmount', () => {
			const inst = setup();
			const c = { _bits: 0 };
			inst.sub(c);
			expect(() => c.componentWillUnmount()).not.toThrow();
			inst.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).not.toHaveBeenCalled();
		});

		it('only removes the unmounted subscriber', () => {
			const inst = setup();
			const c1 = { _bits: 0 };
			const c2 = { _bits: 0 };
			inst.sub(c1);
			inst.sub(c2);
			c1.componentWillUnmount();
			inst.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).toHaveBeenCalledTimes(1);
			expect(enqueueRender).toHaveBeenCalledWith(c2);
		});
	});

	describe('provider componentWillUnmount', () => {
		it('clears subscriptions so later subscriber unmounts do not throw and still call the original', () => {
			const Ctx = createContext(0);
			const inst = { props: { value: 1 } };
			Ctx.call(inst, { children: null });
			const old = vi.fn();
			const c = { _bits: 0, componentWillUnmount: old };
			inst.sub(c);

			inst.componentWillUnmount();

			expect(() => c.componentWillUnmount()).not.toThrow();
			expect(old).toHaveBeenCalledTimes(1);
		});
	});
});
