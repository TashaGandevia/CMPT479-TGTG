import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component', () => ({
	enqueueRender: vi.fn()
}));

import { createContext } from '../src/create-context.js';
import * as createContextModule from '../src/create-context.js';
import { enqueueRender } from '../src/component';
import { COMPONENT_FORCE } from '../src/constants';

describe('createContext', () => {
	beforeEach(() => {
		enqueueRender.mockClear();
	});

	it('returns a Context function with expected static properties', () => {
		const Context = createContext('default');
		expect(typeof Context).toBe('function');
		expect(Context._defaultValue).toBe('default');
		expect(typeof Context._id).toBe('string');
		expect(Context._id.startsWith('__cC')).toBe(true);
	});

	it('Provider, _contextRef and Consumer.contextType all reference Context', () => {
		const Context = createContext();
		expect(Context.Provider).toBe(Context);
		expect(Context._contextRef).toBe(Context);
		expect(Context.Consumer.contextType).toBe(Context);
	});

	it('generates unique ids for each context using the counter', () => {
		const before = createContextModule.i;
		const A = createContext(1);
		const B = createContext(2);
		expect(A._id).toBe('__cC' + before);
		expect(B._id).toBe('__cC' + (before + 1));
		expect(A._id).not.toBe(B._id);
		expect(createContextModule.i).toBe(before + 2);
	});

	it('stores undefined default value when none is given', () => {
		const Context = createContext();
		expect(Context._defaultValue).toBeUndefined();
	});

	it('Consumer calls children with the context value', () => {
		const Context = createContext();
		const children = vi.fn(() => 'rendered');
		const result = Context.Consumer({ children }, 'ctx-value');
		expect(children).toHaveBeenCalledWith('ctx-value');
		expect(result).toBe('rendered');
	});

	it('Provider returns props.children and sets up instance methods', () => {
		const Context = createContext();
		const inst = {};
		const children = ['a', 'b'];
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

	it('does not re-initialize on subsequent renders', () => {
		const Context = createContext();
		const inst = {};
		Context.call(inst, { children: 1 });
		const gcc = inst.getChildContext;
		const sub = inst.sub;
		const sCU = inst.shouldComponentUpdate;
		const result = Context.call(inst, { children: 2 });
		expect(result).toBe(2);
		expect(inst.getChildContext).toBe(gcc);
		expect(inst.sub).toBe(sub);
		expect(inst.shouldComponentUpdate).toBe(sCU);
	});

	it('enqueues a forced render of subscribers when value changes', () => {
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
		expect(c1._bits & COMPONENT_FORCE).toBeTruthy();
		expect(c2._bits & COMPONENT_FORCE).toBeTruthy();
	});

	it('does not enqueue renders when value is unchanged (loose equality)', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
		Context.call(inst, { children: null });
		const c = { _bits: 0 };
		inst.sub(c);

		inst.shouldComponentUpdate({ value: 1 });
		inst.shouldComponentUpdate({ value: '1' });

		expect(enqueueRender).not.toHaveBeenCalled();
		expect(c._bits).toBe(0);
	});

	it('preserves existing bits when marking subscribers forced', () => {
		const Context = createContext();
		const inst = { props: { value: 'a' } };
		Context.call(inst, { children: null });
		const c = { _bits: 0b1 };
		inst.sub(c);
		inst.shouldComponentUpdate({ value: 'b' });
		expect(c._bits & 0b1).toBe(1);
		expect(c._bits & COMPONENT_FORCE).toBeTruthy();
	});

	it('sub wraps componentWillUnmount, calling the original', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
		Context.call(inst, { children: null });
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);
		expect(c.componentWillUnmount).not.toBe(old);

		c.componentWillUnmount();
		expect(old).toHaveBeenCalledTimes(1);
		expect(old.mock.instances[0]).toBe(c);
	});

	it('sub works when subscriber has no componentWillUnmount', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
		Context.call(inst, { children: null });
		const c = { _bits: 0 };
		inst.sub(c);
		expect(() => c.componentWillUnmount()).not.toThrow();
	});

	it('unsubscribes a subscriber when it unmounts', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
		Context.call(inst, { children: null });
		const c1 = { _bits: 0 };
		const c2 = { _bits: 0 };
		inst.sub(c1);
		inst.sub(c2);

		c1.componentWillUnmount();
		inst.shouldComponentUpdate({ value: 2 });

		expect(enqueueRender).toHaveBeenCalledTimes(1);
		expect(enqueueRender).toHaveBeenCalledWith(c2);
	});

	it('subscribing the same component twice only enqueues it once', () => {
		const Context = createContext();
		const inst = { props: { value: 1 } };
		Context.call(inst, { children: null });
		const c = { _bits: 0 };
		inst.sub(c);
		inst.sub(c);
		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).toHaveBeenCalledTimes(1);
	});

	it('provider unmount clears subscribers so later subscriber unmount does not throw', () => {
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

	it('separate provider instances keep independent subscriber sets', () => {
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
