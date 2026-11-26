import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component', () => ({
	enqueueRender: vi.fn()
}));

import { createContext, i as counter } from '../src/create-context.js';
import { enqueueRender } from '../src/component';
import { COMPONENT_FORCE } from '../src/constants';

function makeProvider(Context, value) {
	const inst = { props: { value } };
	Context.call(inst, { children: 'child', value });
	return inst;
}

describe('createContext', () => {
	beforeEach(() => {
		enqueueRender.mockClear();
	});

	it('returns a function with _id and _defaultValue', () => {
		const Context = createContext('def');
		expect(typeof Context).toBe('function');
		expect(Context._id).toMatch(/^__cC\d+$/);
		expect(Context._defaultValue).toBe('def');
	});

	it('generates unique incrementing ids', () => {
		const before = counter;
		const A = createContext(1);
		const B = createContext(2);
		expect(A._id).toBe('__cC' + before);
		expect(B._id).toBe('__cC' + (before + 1));
		expect(A._id).not.toBe(B._id);
	});

	it('Provider, _contextRef and Consumer.contextType all reference Context', () => {
		const Context = createContext();
		expect(Context.Provider).toBe(Context);
		expect(Context._contextRef).toBe(Context);
		expect(Context.Consumer.contextType).toBe(Context);
	});

	it('Consumer calls children with the context value', () => {
		const Context = createContext();
		const children = vi.fn(v => 'rendered ' + v);
		const result = Context.Consumer({ children }, 42);
		expect(children).toHaveBeenCalledWith(42);
		expect(result).toBe('rendered 42');
	});

	it('Provider returns props.children and sets up instance methods', () => {
		const Context = createContext();
		const inst = {};
		const result = Context.call(inst, { children: 'kids' });
		expect(result).toBe('kids');
		expect(typeof inst.getChildContext).toBe('function');
		expect(typeof inst.componentWillUnmount).toBe('function');
		expect(typeof inst.shouldComponentUpdate).toBe('function');
		expect(typeof inst.sub).toBe('function');
	});

	it('getChildContext maps the context id to the provider instance', () => {
		const Context = createContext();
		const inst = makeProvider(Context, 1);
		const ctx = inst.getChildContext();
		expect(ctx[Context._id]).toBe(inst);
	});

	it('does not re-initialize on subsequent renders', () => {
		const Context = createContext();
		const inst = makeProvider(Context, 1);
		const gcc = inst.getChildContext;
		const sub = inst.sub;
		const result = Context.call(inst, { children: 'again' });
		expect(result).toBe('again');
		expect(inst.getChildContext).toBe(gcc);
		expect(inst.sub).toBe(sub);
	});

	it('re-renders subscribed components when value changes', () => {
		const Context = createContext();
		const inst = makeProvider(Context, 1);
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

	it('does not re-render subscribers when value is unchanged (loose equality)', () => {
		const Context = createContext();
		const inst = makeProvider(Context, 1);
		const c = { _bits: 0 };
		inst.sub(c);

		inst.shouldComponentUpdate({ value: 1 });
		inst.shouldComponentUpdate({ value: '1' });

		expect(enqueueRender).not.toHaveBeenCalled();
		expect(c._bits).toBe(0);
	});

	it('unsubscribed components are no longer re-rendered', () => {
		const Context = createContext();
		const inst = makeProvider(Context, 1);
		const c = { _bits: 0 };
		inst.sub(c);
		c.componentWillUnmount();

		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('sub wraps and calls the original componentWillUnmount', () => {
		const Context = createContext();
		const inst = makeProvider(Context, 1);
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);

		expect(c.componentWillUnmount).not.toBe(old);
		c.componentWillUnmount();
		expect(old).toHaveBeenCalledTimes(1);
		expect(old.mock.contexts ? old.mock.contexts[0] : c).toBe(c);
	});

	it('sub works when component has no componentWillUnmount', () => {
		const Context = createContext();
		const inst = makeProvider(Context, 1);
		const c = { _bits: 0 };
		inst.sub(c);
		expect(() => c.componentWillUnmount()).not.toThrow();
	});

	it('unmounting a subscriber after the provider unmounted does not throw', () => {
		const Context = createContext();
		const inst = makeProvider(Context, 1);
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);

		inst.componentWillUnmount();
		expect(() => c.componentWillUnmount()).not.toThrow();
		expect(old).toHaveBeenCalledTimes(1);
	});

	it('separate providers keep separate subscriber sets', () => {
		const Context = createContext();
		const p1 = makeProvider(Context, 1);
		const p2 = makeProvider(Context, 1);
		const c = { _bits: 0 };
		p1.sub(c);

		p2.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();

		p1.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).toHaveBeenCalledWith(c);
	});
});
