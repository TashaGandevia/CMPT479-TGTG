import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component', () => ({
	enqueueRender: vi.fn()
}));

import { createContext, i as idCounter } from '../src/create-context.js';
import { enqueueRender } from '../src/component';
import { COMPONENT_FORCE } from '../src/constants';

describe('createContext', () => {
	beforeEach(() => {
		enqueueRender.mockClear();
	});

	it('returns a function with a unique _id prefixed with __cC', () => {
		const a = createContext(1);
		const b = createContext(2);
		expect(typeof a).toBe('function');
		expect(a._id).toMatch(/^__cC\d+$/);
		expect(b._id).toMatch(/^__cC\d+$/);
		expect(a._id).not.toBe(b._id);
	});

	it('increments the exported counter on each call', () => {
		const before = idCounter;
		const ctx = createContext();
		expect(ctx._id).toBe('__cC' + before);
		expect(idCounter).toBe(before + 1);
	});

	it('stores the default value', () => {
		const obj = { a: 1 };
		expect(createContext(obj)._defaultValue).toBe(obj);
		expect(createContext()._defaultValue).toBeUndefined();
	});

	it('wires Provider, _contextRef and Consumer.contextType to the context', () => {
		const ctx = createContext(0);
		expect(ctx.Provider).toBe(ctx);
		expect(ctx._contextRef).toBe(ctx);
		expect(ctx.Consumer.contextType).toBe(ctx);
		expect(typeof ctx.Consumer).toBe('function');
	});

	it('Consumer calls children with the context value', () => {
		const ctx = createContext(0);
		const children = vi.fn(v => 'rendered-' + v);
		const result = ctx.Consumer({ children }, 42);
		expect(children).toHaveBeenCalledWith(42);
		expect(result).toBe('rendered-42');
	});

	it('Provider returns props.children and sets up instance methods', () => {
		const ctx = createContext(0);
		const instance = {};
		const children = ['child'];
		const result = ctx.call(instance, { children });
		expect(result).toBe(children);
		expect(typeof instance.getChildContext).toBe('function');
		expect(typeof instance.componentWillUnmount).toBe('function');
		expect(typeof instance.shouldComponentUpdate).toBe('function');
		expect(typeof instance.sub).toBe('function');
	});

	it('getChildContext maps the context id to the provider instance', () => {
		const ctx = createContext(0);
		const instance = {};
		ctx.call(instance, { children: null });
		const childCtx = instance.getChildContext();
		expect(childCtx[ctx._id]).toBe(instance);
		expect(instance.getChildContext()).toBe(childCtx);
	});

	it('does not re-initialize when called again on the same instance', () => {
		const ctx = createContext(0);
		const instance = {};
		ctx.call(instance, { children: 1 });
		const gcc = instance.getChildContext;
		const sub = instance.sub;
		const result = ctx.call(instance, { children: 2 });
		expect(result).toBe(2);
		expect(instance.getChildContext).toBe(gcc);
		expect(instance.sub).toBe(sub);
	});

	it('enqueues a forced render for subscribers when value changes', () => {
		const ctx = createContext(0);
		const instance = { props: { value: 1 } };
		ctx.call(instance, { children: null });
		const c1 = { _bits: 0 };
		const c2 = { _bits: 0 };
		instance.sub(c1);
		instance.sub(c2);

		instance.shouldComponentUpdate({ value: 2 });

		expect(enqueueRender).toHaveBeenCalledTimes(2);
		expect(enqueueRender).toHaveBeenCalledWith(c1);
		expect(enqueueRender).toHaveBeenCalledWith(c2);
		expect(c1._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
		expect(c2._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
	});

	it('does not enqueue renders when value is unchanged', () => {
		const ctx = createContext(0);
		const instance = { props: { value: 1 } };
		ctx.call(instance, { children: null });
		const c1 = { _bits: 0 };
		instance.sub(c1);

		instance.shouldComponentUpdate({ value: 1 });

		expect(enqueueRender).not.toHaveBeenCalled();
		expect(c1._bits).toBe(0);
	});

	it('sub wraps componentWillUnmount, unsubscribes and calls the original', () => {
		const ctx = createContext(0);
		const instance = { props: { value: 1 } };
		ctx.call(instance, { children: null });
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		instance.sub(c);
		expect(c.componentWillUnmount).not.toBe(old);

		c.componentWillUnmount();
		expect(old).toHaveBeenCalledTimes(1);

		instance.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('sub works when the subscriber has no componentWillUnmount', () => {
		const ctx = createContext(0);
		const instance = { props: { value: 1 } };
		ctx.call(instance, { children: null });
		const c = { _bits: 0 };
		instance.sub(c);
		expect(() => c.componentWillUnmount()).not.toThrow();
	});

	it('subscriber unmount after provider unmount does not throw', () => {
		const ctx = createContext(0);
		const instance = { props: { value: 1 } };
		ctx.call(instance, { children: null });
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		instance.sub(c);

		instance.componentWillUnmount();
		expect(() => c.componentWillUnmount()).not.toThrow();
		expect(old).toHaveBeenCalledTimes(1);
	});
});
