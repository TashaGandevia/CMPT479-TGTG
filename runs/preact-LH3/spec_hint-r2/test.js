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

	it('returns a function with the expected static properties', () => {
		const Ctx = createContext('def');
		expect(typeof Ctx).toBe('function');
		expect(Ctx._defaultValue).toBe('def');
		expect(typeof Ctx._id).toBe('string');
		expect(Ctx._id.startsWith('__cC')).toBe(true);
		expect(Ctx.Provider).toBe(Ctx);
		expect(Ctx._contextRef).toBe(Ctx);
		expect(Ctx.Consumer.contextType).toBe(Ctx);
	});

	it('generates unique, incrementing ids', () => {
		const a = createContext();
		const b = createContext();
		expect(a._id).not.toBe(b._id);
		const na = Number(a._id.slice(4));
		const nb = Number(b._id.slice(4));
		expect(nb).toBe(na + 1);
	});

	it('stores undefined default value when none is given', () => {
		const Ctx = createContext();
		expect(Ctx._defaultValue).toBeUndefined();
	});

	it('Consumer calls children with the context value', () => {
		const Ctx = createContext();
		const children = vi.fn(v => 'rendered ' + v);
		const result = Ctx.Consumer({ children }, 42);
		expect(children).toHaveBeenCalledWith(42);
		expect(result).toBe('rendered 42');
	});

	it('Provider returns props.children and sets up instance methods', () => {
		const Ctx = createContext();
		const inst = {};
		const child = { type: 'div' };
		const result = Ctx.call(inst, { children: child });
		expect(result).toBe(child);
		expect(typeof inst.getChildContext).toBe('function');
		expect(typeof inst.componentWillUnmount).toBe('function');
		expect(typeof inst.shouldComponentUpdate).toBe('function');
		expect(typeof inst.sub).toBe('function');
	});

	it('getChildContext maps the context id to the provider instance', () => {
		const Ctx = createContext();
		const inst = {};
		Ctx.call(inst, { children: null });
		const ctx = inst.getChildContext();
		expect(ctx[Ctx._id]).toBe(inst);
		expect(inst.getChildContext()).toBe(ctx);
	});

	it('does not re-initialize when called again on the same instance', () => {
		const Ctx = createContext();
		const inst = {};
		Ctx.call(inst, { children: null });
		const gcc = inst.getChildContext;
		const sub = inst.sub;
		Ctx.call(inst, { children: 'x' });
		expect(inst.getChildContext).toBe(gcc);
		expect(inst.sub).toBe(sub);
	});

	it('enqueues subscribed components when value changes', () => {
		const Ctx = createContext();
		const inst = { props: { value: 1 } };
		Ctx.call(inst, inst.props);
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

	it('does not enqueue subscribers when value is unchanged', () => {
		const Ctx = createContext();
		const inst = { props: { value: 1 } };
		Ctx.call(inst, inst.props);
		const c = { _bits: 0 };
		inst.sub(c);

		inst.shouldComponentUpdate({ value: 1 });

		expect(enqueueRender).not.toHaveBeenCalled();
		expect(c._bits).toBe(0);
	});

	it('sub wraps componentWillUnmount, removes subscriber and calls the original', () => {
		const Ctx = createContext();
		const inst = { props: { value: 1 } };
		Ctx.call(inst, inst.props);
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);
		expect(c.componentWillUnmount).not.toBe(old);

		c.componentWillUnmount();
		expect(old).toHaveBeenCalledTimes(1);

		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('sub works when the component has no componentWillUnmount', () => {
		const Ctx = createContext();
		const inst = { props: { value: 1 } };
		Ctx.call(inst, inst.props);
		const c = { _bits: 0 };
		inst.sub(c);
		expect(() => c.componentWillUnmount()).not.toThrow();
		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('subscribers unmounting after provider unmount do not throw and still call original', () => {
		const Ctx = createContext();
		const inst = { props: { value: 1 } };
		Ctx.call(inst, inst.props);
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);

		inst.componentWillUnmount();
		expect(() => c.componentWillUnmount()).not.toThrow();
		expect(old).toHaveBeenCalledTimes(1);
	});

	it('separate provider instances keep separate subscriber sets', () => {
		const Ctx = createContext();
		const p1 = { props: { value: 1 } };
		const p2 = { props: { value: 1 } };
		Ctx.call(p1, p1.props);
		Ctx.call(p2, p2.props);
		const c1 = { _bits: 0 };
		const c2 = { _bits: 0 };
		p1.sub(c1);
		p2.sub(c2);

		p1.shouldComponentUpdate({ value: 5 });

		expect(enqueueRender).toHaveBeenCalledTimes(1);
		expect(enqueueRender).toHaveBeenCalledWith(c1);
	});
});
