import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component', () => ({
	enqueueRender: vi.fn()
}));

import { createContext, i as counter } from '../src/create-context.js';
import * as ctxModule from '../src/create-context.js';
import { enqueueRender } from '../src/component';
import { COMPONENT_FORCE } from '../src/constants';

describe('createContext', () => {
	beforeEach(() => {
		enqueueRender.mockClear();
	});

	it('stores the default value and returns a function', () => {
		const defaultValue = { a: 1 };
		const Context = createContext(defaultValue);
		expect(typeof Context).toBe('function');
		expect(Context._defaultValue).toBe(defaultValue);
	});

	it('generates unique, incrementing ids', () => {
		const A = createContext(1);
		const B = createContext(2);
		expect(A._id).toMatch(/^__cC\d+$/);
		expect(B._id).toMatch(/^__cC\d+$/);
		expect(A._id).not.toBe(B._id);
		const na = Number(A._id.slice(4));
		const nb = Number(B._id.slice(4));
		expect(nb).toBe(na + 1);
		expect(ctxModule.i).toBe(nb + 1);
		expect(typeof counter).toBe('number');
	});

	it('wires Provider, _contextRef and Consumer.contextType to Context', () => {
		const Context = createContext(0);
		expect(Context.Provider).toBe(Context);
		expect(Context._contextRef).toBe(Context);
		expect(Context.Consumer.contextType).toBe(Context);
	});

	it('Consumer calls children with the context value', () => {
		const Context = createContext(0);
		const children = vi.fn(v => 'rendered ' + v);
		const result = Context.Consumer({ children }, 42);
		expect(children).toHaveBeenCalledWith(42);
		expect(result).toBe('rendered 42');
	});

	it('Provider returns props.children and sets up instance methods once', () => {
		const Context = createContext(0);
		const inst = {};
		const children = ['child'];
		const result = Context.call(inst, { children });
		expect(result).toBe(children);
		expect(typeof inst.getChildContext).toBe('function');
		expect(typeof inst.componentWillUnmount).toBe('function');
		expect(typeof inst.shouldComponentUpdate).toBe('function');
		expect(typeof inst.sub).toBe('function');

		const gcc = inst.getChildContext;
		Context.call(inst, { children });
		expect(inst.getChildContext).toBe(gcc);
	});

	it('getChildContext maps the context id to the provider instance', () => {
		const Context = createContext(0);
		const inst = {};
		Context.call(inst, { children: null });
		const ctx = inst.getChildContext();
		expect(ctx[Context._id]).toBe(inst);
		expect(inst.getChildContext()).toBe(ctx);
	});

	it('shouldComponentUpdate force-enqueues subscribers when value changes', () => {
		const Context = createContext(0);
		const inst = { props: { value: 1 } };
		Context.call(inst, { value: 1 });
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

	it('shouldComponentUpdate does nothing when value is unchanged', () => {
		const Context = createContext(0);
		const inst = { props: { value: 1 } };
		Context.call(inst, { value: 1 });
		const c = { _bits: 0 };
		inst.sub(c);

		inst.shouldComponentUpdate({ value: 1 });

		expect(enqueueRender).not.toHaveBeenCalled();
		expect(c._bits).toBe(0);
	});

	it('sub does not enqueue the same subscriber twice', () => {
		const Context = createContext(0);
		const inst = { props: { value: 1 } };
		Context.call(inst, { value: 1 });
		const c = { _bits: 0 };
		inst.sub(c);
		inst.sub(c);
		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).toHaveBeenCalledTimes(1);
	});

	it('sub wraps componentWillUnmount, unsubscribes and calls the old one', () => {
		const Context = createContext(0);
		const inst = { props: { value: 1 } };
		Context.call(inst, { value: 1 });
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);
		expect(c.componentWillUnmount).not.toBe(old);

		c.componentWillUnmount();
		expect(old).toHaveBeenCalledTimes(1);

		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('sub works when subscriber has no componentWillUnmount', () => {
		const Context = createContext(0);
		const inst = { props: { value: 1 } };
		Context.call(inst, { value: 1 });
		const c = { _bits: 0 };
		inst.sub(c);
		expect(() => c.componentWillUnmount()).not.toThrow();
	});

	it('subscriber unmount after provider unmount does not throw and still calls old', () => {
		const Context = createContext(0);
		const inst = { props: { value: 1 } };
		Context.call(inst, { value: 1 });
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);

		inst.componentWillUnmount();
		expect(() => c.componentWillUnmount()).not.toThrow();
		expect(old).toHaveBeenCalledTimes(1);
	});

	it('separate provider instances have independent subscriber sets', () => {
		const Context = createContext(0);
		const p1 = { props: { value: 1 } };
		const p2 = { props: { value: 1 } };
		Context.call(p1, { value: 1 });
		Context.call(p2, { value: 1 });
		const c1 = { _bits: 0 };
		const c2 = { _bits: 0 };
		p1.sub(c1);
		p2.sub(c2);

		p1.shouldComponentUpdate({ value: 5 });
		expect(enqueueRender).toHaveBeenCalledTimes(1);
		expect(enqueueRender).toHaveBeenCalledWith(c1);
	});
});
