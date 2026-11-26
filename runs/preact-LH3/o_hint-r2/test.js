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

	it('returns a function with _id, _defaultValue, Provider, Consumer and _contextRef', () => {
		const Context = createContext('default');
		expect(typeof Context).toBe('function');
		expect(Context._id.startsWith('__cC')).toBe(true);
		expect(Context._defaultValue).toBe('default');
		expect(Context.Provider).toBe(Context);
		expect(Context._contextRef).toBe(Context);
		expect(Context.Consumer.contextType).toBe(Context);
		expect(typeof Context.Consumer).toBe('function');
	});

	it('generates unique incrementing ids', () => {
		const a = createContext();
		const b = createContext();
		expect(a._id).not.toBe(b._id);
		expect(parseInt(b._id.slice(4), 10)).toBe(parseInt(a._id.slice(4), 10) + 1);
	});

	it('increments the exported counter', () => {
		const before = idCounter;
		createContext();
		expect(idCounter).toBe(before + 1);
	});

	it('stores undefined default value when none supplied', () => {
		const Context = createContext();
		expect(Context._defaultValue).toBeUndefined();
	});

	it('Consumer calls children with the context value', () => {
		const Context = createContext();
		const children = vi.fn(v => 'rendered:' + v);
		const result = Context.Consumer({ children }, 42);
		expect(children).toHaveBeenCalledWith(42);
		expect(result).toBe('rendered:42');
	});

	it('Provider returns props.children and sets up instance methods', () => {
		const Context = createContext();
		const inst = {};
		const children = ['child'];
		const result = Context.call(inst, { children });
		expect(result).toBe(children);
		expect(typeof inst.getChildContext).toBe('function');
		expect(typeof inst.componentWillUnmount).toBe('function');
		expect(typeof inst.shouldComponentUpdate).toBe('function');
		expect(typeof inst.sub).toBe('function');
	});

	it('getChildContext maps the context id to the provider instance', () => {
		const Context = createContext();
		const inst = {};
		Context.call(inst, { children: null });
		const ctx = inst.getChildContext();
		expect(ctx[Context._id]).toBe(inst);
	});

	it('does not re-initialize on subsequent calls', () => {
		const Context = createContext();
		const inst = {};
		Context.call(inst, { children: 1 });
		const gcc = inst.getChildContext;
		const sub = inst.sub;
		const result = Context.call(inst, { children: 2 });
		expect(result).toBe(2);
		expect(inst.getChildContext).toBe(gcc);
		expect(inst.sub).toBe(sub);
	});

	it('enqueues subscribed components with force flag when value changes', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
		Context.call(inst, { children: null });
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

	it('does not enqueue subscribers when value is unchanged', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
		Context.call(inst, { children: null });
		const c = { _bits: 0 };
		inst.sub(c);

		inst.shouldComponentUpdate({ value: 1 });

		expect(enqueueRender).not.toHaveBeenCalled();
		expect(c._bits).toBe(0);
	});

	it('uses loose inequality when comparing values', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
		Context.call(inst, { children: null });
		const c = { _bits: 0 };
		inst.sub(c);

		inst.shouldComponentUpdate({ value: '1' });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('does not enqueue the same subscriber twice', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
		Context.call(inst, { children: null });
		const c = { _bits: 0 };
		inst.sub(c);
		inst.sub(c);

		inst.shouldComponentUpdate({ value: 2 });
		// second sub wraps componentWillUnmount but the Set still has one entry
		expect(enqueueRender).toHaveBeenCalledTimes(1);
	});

	it('sub wraps componentWillUnmount, removes subscriber and calls the original', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
		Context.call(inst, { children: null });
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);
		expect(c.componentWillUnmount).not.toBe(old);

		c.componentWillUnmount();
		expect(old).toHaveBeenCalledTimes(1);
		expect(old.mock.instances.length).toBe(1);

		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('sub works when the subscriber has no componentWillUnmount', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
		Context.call(inst, { children: null });
		const c = { _bits: 0 };
		inst.sub(c);
		expect(() => c.componentWillUnmount()).not.toThrow();
		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('calls the original componentWillUnmount with the subscriber as this', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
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

	it('subscriber unmounting after provider unmount does not throw', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
		Context.call(inst, { children: null });
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);

		inst.componentWillUnmount();
		expect(() => c.componentWillUnmount()).not.toThrow();
		expect(old).toHaveBeenCalledTimes(1);
	});

	it('separate provider instances keep separate subscriber sets', () => {
		const Context = createContext();
		const p1 = { props: { value: 1 } };
		const p2 = { props: { value: 1 } };
		Context.call(p1, { children: null });
		Context.call(p2, { children: null });
		const c1 = { _bits: 0 };
		const c2 = { _bits: 0 };
		p1.sub(c1);
		p2.sub(c2);

		p1.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).toHaveBeenCalledTimes(1);
		expect(enqueueRender).toHaveBeenCalledWith(c1);
	});
});
