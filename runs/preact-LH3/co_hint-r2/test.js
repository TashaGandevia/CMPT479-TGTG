import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component', () => ({
	enqueueRender: vi.fn()
}));

import { createContext } from '../src/create-context.js';
import { enqueueRender } from '../src/component';
import { COMPONENT_FORCE } from '../src/constants';

function makeProvider(Context, value) {
	const inst = { props: { value } };
	const result = Context.call(inst, { value, children: 'kids' });
	return { inst, result };
}

describe('createContext', () => {
	beforeEach(() => {
		enqueueRender.mockClear();
	});

	it('returns a function with default value and id', () => {
		const Context = createContext('def');
		expect(typeof Context).toBe('function');
		expect(Context._defaultValue).toBe('def');
		expect(Context._id.startsWith('__cC')).toBe(true);
	});

	it('generates unique, incrementing ids', () => {
		const A = createContext(1);
		const B = createContext(2);
		expect(A._id).not.toBe(B._id);
		const na = parseInt(A._id.slice(4), 10);
		const nb = parseInt(B._id.slice(4), 10);
		expect(nb).toBe(na + 1);
	});

	it('wires Provider, _contextRef and Consumer.contextType to Context', () => {
		const Context = createContext();
		expect(Context.Provider).toBe(Context);
		expect(Context._contextRef).toBe(Context);
		expect(Context.Consumer.contextType).toBe(Context);
		expect(typeof Context.Consumer).toBe('function');
	});

	it('Consumer calls children with the context value', () => {
		const Context = createContext();
		const children = vi.fn(v => 'rendered ' + v);
		const out = Context.Consumer({ children }, 42);
		expect(children).toHaveBeenCalledWith(42);
		expect(out).toBe('rendered 42');
	});

	it('Provider returns props.children and sets up instance methods', () => {
		const Context = createContext();
		const { inst, result } = makeProvider(Context, 1);
		expect(result).toBe('kids');
		expect(typeof inst.getChildContext).toBe('function');
		expect(typeof inst.componentWillUnmount).toBe('function');
		expect(typeof inst.shouldComponentUpdate).toBe('function');
		expect(typeof inst.sub).toBe('function');
	});

	it('getChildContext maps the context id to the provider instance', () => {
		const Context = createContext();
		const { inst } = makeProvider(Context, 1);
		const ctx = inst.getChildContext();
		expect(ctx[Context._id]).toBe(inst);
		expect(inst.getChildContext()).toBe(ctx);
	});

	it('does not re-initialise an instance that already has getChildContext', () => {
		const Context = createContext();
		const { inst } = makeProvider(Context, 1);
		const gcc = inst.getChildContext;
		const sub = inst.sub;
		const result = Context.call(inst, { value: 2, children: 'again' });
		expect(result).toBe('again');
		expect(inst.getChildContext).toBe(gcc);
		expect(inst.sub).toBe(sub);
	});

	it('enqueues subscribed components with force flag when value changes', () => {
		const Context = createContext();
		const { inst } = makeProvider(Context, 1);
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

	it('does not enqueue when value is unchanged', () => {
		const Context = createContext();
		const { inst } = makeProvider(Context, 1);
		const c = { _bits: 0 };
		inst.sub(c);
		inst.shouldComponentUpdate({ value: 1 });
		expect(enqueueRender).not.toHaveBeenCalled();
		expect(c._bits).toBe(0);
	});

	it('uses loose inequality for value comparison', () => {
		const Context = createContext();
		const { inst } = makeProvider(Context, 1);
		inst.sub({ _bits: 0 });
		inst.shouldComponentUpdate({ value: '1' });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('preserves existing bits when forcing', () => {
		const Context = createContext();
		const { inst } = makeProvider(Context, 1);
		const c = { _bits: 1 << 20 };
		inst.sub(c);
		inst.shouldComponentUpdate({ value: 2 });
		expect(c._bits & (1 << 20)).toBeTruthy();
		expect(c._bits & COMPONENT_FORCE).toBeTruthy();
	});

	it('sub wraps componentWillUnmount, calls the old one, and unsubscribes', () => {
		const Context = createContext();
		const { inst } = makeProvider(Context, 1);
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);
		expect(c.componentWillUnmount).not.toBe(old);

		c.componentWillUnmount();
		expect(old).toHaveBeenCalledTimes(1);

		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('sub works when component has no componentWillUnmount', () => {
		const Context = createContext();
		const { inst } = makeProvider(Context, 1);
		const c = { _bits: 0 };
		inst.sub(c);
		expect(() => c.componentWillUnmount()).not.toThrow();
		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('subscribing the same component twice only enqueues it once', () => {
		const Context = createContext();
		const { inst } = makeProvider(Context, 1);
		const c = { _bits: 0 };
		inst.sub(c);
		inst.sub(c);
		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).toHaveBeenCalledTimes(1);
	});

	it('child unmount after provider unmount does not throw', () => {
		const Context = createContext();
		const { inst } = makeProvider(Context, 1);
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);
		inst.componentWillUnmount();
		expect(() => c.componentWillUnmount()).not.toThrow();
		expect(old).toHaveBeenCalledTimes(1);
	});

	it('separate provider instances keep separate subscriber sets', () => {
		const Context = createContext();
		const p1 = makeProvider(Context, 1).inst;
		const p2 = makeProvider(Context, 1).inst;
		const c1 = { _bits: 0 };
		const c2 = { _bits: 0 };
		p1.sub(c1);
		p2.sub(c2);
		p1.shouldComponentUpdate({ value: 5 });
		expect(enqueueRender).toHaveBeenCalledTimes(1);
		expect(enqueueRender).toHaveBeenCalledWith(c1);
	});
});
