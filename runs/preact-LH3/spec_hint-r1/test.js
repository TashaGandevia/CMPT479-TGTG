import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component', () => ({
	enqueueRender: vi.fn()
}));

import { createContext } from '../src/create-context.js';
import { enqueueRender } from '../src/component';
import { COMPONENT_FORCE } from '../src/constants';

function mountProvider(Context, props) {
	const inst = { props };
	const result = Context.call(inst, props);
	return { inst, result };
}

describe('createContext', () => {
	beforeEach(() => {
		enqueueRender.mockClear();
	});

	it('returns a function with the default value stored', () => {
		const def = { a: 1 };
		const Ctx = createContext(def);
		expect(typeof Ctx).toBe('function');
		expect(Ctx._defaultValue).toBe(def);
	});

	it('stores undefined default value when none is given', () => {
		const Ctx = createContext();
		expect(Ctx._defaultValue).toBeUndefined();
	});

	it('generates unique, incrementing ids', () => {
		const a = createContext(1);
		const b = createContext(2);
		expect(a._id).toMatch(/^__cC\d+$/);
		expect(b._id).toMatch(/^__cC\d+$/);
		expect(a._id).not.toBe(b._id);
		const na = Number(a._id.slice(4));
		const nb = Number(b._id.slice(4));
		expect(nb).toBe(na + 1);
	});

	it('wires Provider, _contextRef and Consumer.contextType to the context itself', () => {
		const Ctx = createContext(0);
		expect(Ctx.Provider).toBe(Ctx);
		expect(Ctx._contextRef).toBe(Ctx);
		expect(Ctx.Consumer.contextType).toBe(Ctx);
		expect(typeof Ctx.Consumer).toBe('function');
	});

	it('Consumer calls children with the context value', () => {
		const Ctx = createContext(0);
		const children = vi.fn(() => 'rendered');
		const out = Ctx.Consumer({ children }, 'val');
		expect(children).toHaveBeenCalledWith('val');
		expect(out).toBe('rendered');
	});

	it('Provider returns props.children and sets up instance methods', () => {
		const Ctx = createContext(0);
		const children = ['x'];
		const { inst, result } = mountProvider(Ctx, { value: 1, children });
		expect(result).toBe(children);
		expect(typeof inst.getChildContext).toBe('function');
		expect(typeof inst.componentWillUnmount).toBe('function');
		expect(typeof inst.shouldComponentUpdate).toBe('function');
		expect(typeof inst.sub).toBe('function');
	});

	it('getChildContext maps the context id to the provider instance', () => {
		const Ctx = createContext(0);
		const { inst } = mountProvider(Ctx, { value: 1 });
		const ctx = inst.getChildContext();
		expect(ctx[Ctx._id]).toBe(inst);
		expect(inst.getChildContext()).toBe(ctx);
	});

	it('does not re-initialise when called again on the same instance', () => {
		const Ctx = createContext(0);
		const { inst } = mountProvider(Ctx, { value: 1 });
		const gcc = inst.getChildContext;
		const sub = inst.sub;
		const result = Ctx.call(inst, { value: 2, children: 'c' });
		expect(result).toBe('c');
		expect(inst.getChildContext).toBe(gcc);
		expect(inst.sub).toBe(sub);
	});

	it('enqueues a forced render for subscribers when value changes', () => {
		const Ctx = createContext(0);
		const { inst } = mountProvider(Ctx, { value: 1 });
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

	it('does not enqueue renders when value is unchanged', () => {
		const Ctx = createContext(0);
		const { inst } = mountProvider(Ctx, { value: 1 });
		const c = { _bits: 0 };
		inst.sub(c);
		inst.shouldComponentUpdate({ value: 1 });
		expect(enqueueRender).not.toHaveBeenCalled();
		expect(c._bits).toBe(0);
	});

	it('shouldComponentUpdate returns undefined (does not block updates)', () => {
		const Ctx = createContext(0);
		const { inst } = mountProvider(Ctx, { value: 1 });
		expect(inst.shouldComponentUpdate({ value: 2 })).toBeUndefined();
	});

	it('a subscribed component is removed from subs on its unmount and old handler is called', () => {
		const Ctx = createContext(0);
		const { inst } = mountProvider(Ctx, { value: 1 });
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);
		expect(c.componentWillUnmount).not.toBe(old);
		c.componentWillUnmount();
		expect(old).toHaveBeenCalledTimes(1);
		expect(old.mock.instances[0]).toBe(c);
		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('sub works when the component has no componentWillUnmount', () => {
		const Ctx = createContext(0);
		const { inst } = mountProvider(Ctx, { value: 1 });
		const c = { _bits: 0 };
		inst.sub(c);
		expect(() => c.componentWillUnmount()).not.toThrow();
	});

	it('subscribing the same component twice only enqueues it once', () => {
		const Ctx = createContext(0);
		const { inst } = mountProvider(Ctx, { value: 1 });
		const c = { _bits: 0 };
		inst.sub(c);
		inst.sub(c);
		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).toHaveBeenCalledTimes(1);
	});

	it('after provider unmount, subscriber unmount does not throw but still calls old handler', () => {
		const Ctx = createContext(0);
		const { inst } = mountProvider(Ctx, { value: 1 });
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);
		inst.componentWillUnmount();
		expect(() => c.componentWillUnmount()).not.toThrow();
		expect(old).toHaveBeenCalledTimes(1);
	});

	it('separate providers of the same context have independent subscribers', () => {
		const Ctx = createContext(0);
		const p1 = mountProvider(Ctx, { value: 1 }).inst;
		const p2 = mountProvider(Ctx, { value: 1 }).inst;
		const c = { _bits: 0 };
		p1.sub(c);
		p2.shouldComponentUpdate({ value: 5 });
		expect(enqueueRender).not.toHaveBeenCalled();
		p1.shouldComponentUpdate({ value: 5 });
		expect(enqueueRender).toHaveBeenCalledWith(c);
	});
});
