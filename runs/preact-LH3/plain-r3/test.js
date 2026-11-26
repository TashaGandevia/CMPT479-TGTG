import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component', () => ({
	enqueueRender: vi.fn()
}));

import { createContext, i as counter } from '../src/create-context.js';
import { enqueueRender } from '../src/component';
import { COMPONENT_FORCE } from '../src/constants';

describe('createContext', () => {
	beforeEach(() => {
		enqueueRender.mockClear();
	});

	it('returns a function with a unique _id based on a counter', () => {
		const a = createContext(1);
		const b = createContext(2);
		expect(typeof a).toBe('function');
		expect(a._id).toMatch(/^__cC\d+$/);
		expect(b._id).toMatch(/^__cC\d+$/);
		expect(a._id).not.toBe(b._id);
		const na = Number(a._id.slice(4));
		const nb = Number(b._id.slice(4));
		expect(nb).toBe(na + 1);
	});

	it('increments the exported counter', () => {
		const before = counter;
		createContext();
		expect(counter).toBe(before + 1);
	});

	it('stores the default value', () => {
		const obj = { a: 1 };
		expect(createContext(obj)._defaultValue).toBe(obj);
		expect(createContext()._defaultValue).toBeUndefined();
	});

	it('wires Provider, Consumer and _contextRef correctly', () => {
		const Ctx = createContext(0);
		expect(Ctx.Provider).toBe(Ctx);
		expect(Ctx._contextRef).toBe(Ctx);
		expect(typeof Ctx.Consumer).toBe('function');
		expect(Ctx.Consumer.contextType).toBe(Ctx);
	});

	it('Consumer calls children with the context value', () => {
		const Ctx = createContext(0);
		const children = vi.fn(v => 'rendered ' + v);
		const result = Ctx.Consumer({ children }, 42);
		expect(children).toHaveBeenCalledWith(42);
		expect(result).toBe('rendered 42');
	});

	it('Context returns props.children and sets up instance methods', () => {
		const Ctx = createContext(0);
		const inst = { props: { value: 1 } };
		const children = ['child'];
		const result = Ctx.call(inst, { children });
		expect(result).toBe(children);
		expect(typeof inst.getChildContext).toBe('function');
		expect(typeof inst.componentWillUnmount).toBe('function');
		expect(typeof inst.shouldComponentUpdate).toBe('function');
		expect(typeof inst.sub).toBe('function');
	});

	it('getChildContext maps the context id to the provider instance', () => {
		const Ctx = createContext(0);
		const inst = { props: {} };
		Ctx.call(inst, { children: null });
		const ctx = inst.getChildContext();
		expect(ctx[Ctx._id]).toBe(inst);
		expect(inst.getChildContext()).toBe(ctx);
	});

	it('does not re-initialize on subsequent calls', () => {
		const Ctx = createContext(0);
		const inst = { props: {} };
		Ctx.call(inst, { children: 1 });
		const gcc = inst.getChildContext;
		const sub = inst.sub;
		const result = Ctx.call(inst, { children: 2 });
		expect(result).toBe(2);
		expect(inst.getChildContext).toBe(gcc);
		expect(inst.sub).toBe(sub);
	});

	it('shouldComponentUpdate forces and enqueues subscribers when value changes', () => {
		const Ctx = createContext(0);
		const inst = { props: { value: 1 } };
		Ctx.call(inst, { children: null });
		const c1 = { _bits: 0 };
		const c2 = { _bits: 0 };
		inst.sub(c1);
		inst.sub(c2);

		inst.shouldComponentUpdate({ value: 2 });

		expect(c1._bits & COMPONENT_FORCE).toBeTruthy();
		expect(c2._bits & COMPONENT_FORCE).toBeTruthy();
		expect(enqueueRender).toHaveBeenCalledTimes(2);
		expect(enqueueRender).toHaveBeenCalledWith(c1);
		expect(enqueueRender).toHaveBeenCalledWith(c2);
	});

	it('shouldComponentUpdate does nothing when value is unchanged', () => {
		const Ctx = createContext(0);
		const inst = { props: { value: 1 } };
		Ctx.call(inst, { children: null });
		const c = { _bits: 0 };
		inst.sub(c);

		inst.shouldComponentUpdate({ value: 1 });

		expect(c._bits).toBe(0);
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('sub wraps componentWillUnmount, calls the original and unsubscribes', () => {
		const Ctx = createContext(0);
		const inst = { props: { value: 1 } };
		Ctx.call(inst, { children: null });
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);
		expect(c.componentWillUnmount).not.toBe(old);

		c.componentWillUnmount();
		expect(old).toHaveBeenCalledTimes(1);
		expect(old.mock.contexts[0]).toBe(c);

		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('sub works when the consumer has no componentWillUnmount', () => {
		const Ctx = createContext(0);
		const inst = { props: { value: 1 } };
		Ctx.call(inst, { children: null });
		const c = { _bits: 0 };
		inst.sub(c);
		expect(() => c.componentWillUnmount()).not.toThrow();
	});

	it('consumer unmount after provider unmount does not throw', () => {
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

	it('adding the same subscriber twice only enqueues it once', () => {
		const Ctx = createContext(0);
		const inst = { props: { value: 1 } };
		Ctx.call(inst, { children: null });
		const c = { _bits: 0 };
		inst.sub(c);
		inst.sub(c);
		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).toHaveBeenCalledTimes(1);
	});
});
