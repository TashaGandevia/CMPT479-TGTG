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

	it('returns a function with default value and unique incrementing ids', () => {
		const a = createContext('a');
		const b = createContext('b');
		expect(typeof a).toBe('function');
		expect(a._defaultValue).toBe('a');
		expect(b._defaultValue).toBe('b');
		expect(a._id).toMatch(/^__cC\d+$/);
		expect(b._id).toMatch(/^__cC\d+$/);
		expect(a._id).not.toBe(b._id);
		const na = Number(a._id.slice(4));
		const nb = Number(b._id.slice(4));
		expect(nb).toBe(na + 1);
	});

	it('links Provider, _contextRef and Consumer.contextType to Context', () => {
		const Ctx = createContext(1);
		expect(Ctx.Provider).toBe(Ctx);
		expect(Ctx._contextRef).toBe(Ctx);
		expect(Ctx.Consumer.contextType).toBe(Ctx);
	});

	it('Consumer calls children with the context value', () => {
		const Ctx = createContext(1);
		const children = vi.fn(v => 'rendered:' + v);
		const result = Ctx.Consumer({ children }, 42);
		expect(children).toHaveBeenCalledWith(42);
		expect(result).toBe('rendered:42');
	});

	it('Context returns props.children and sets up instance methods once', () => {
		const Ctx = createContext(1);
		const inst = {};
		const child = { type: 'div' };
		expect(Ctx.call(inst, { children: child })).toBe(child);
		expect(typeof inst.getChildContext).toBe('function');
		expect(typeof inst.componentWillUnmount).toBe('function');
		expect(typeof inst.shouldComponentUpdate).toBe('function');
		expect(typeof inst.sub).toBe('function');

		const ctxObj = inst.getChildContext();
		expect(ctxObj[Ctx._id]).toBe(inst);

		const gcc = inst.getChildContext;
		const sub = inst.sub;
		expect(Ctx.call(inst, { children: 'again' })).toBe('again');
		expect(inst.getChildContext).toBe(gcc);
		expect(inst.sub).toBe(sub);
		expect(inst.getChildContext()).toBe(ctxObj);
	});

	it('shouldComponentUpdate re-renders subscribers when value changes', () => {
		const Ctx = createContext(0);
		const inst = {};
		Ctx.call(inst, { children: null });
		inst.props = { value: 1 };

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

	it('shouldComponentUpdate does nothing when value is unchanged', () => {
		const Ctx = createContext(0);
		const inst = {};
		Ctx.call(inst, { children: null });
		inst.props = { value: 1 };
		const c = { _bits: 0 };
		inst.sub(c);

		inst.shouldComponentUpdate({ value: 1 });
		expect(enqueueRender).not.toHaveBeenCalled();
		expect(c._bits).toBe(0);
	});

	it('sub does not add the same component twice', () => {
		const Ctx = createContext(0);
		const inst = {};
		Ctx.call(inst, { children: null });
		inst.props = { value: 1 };
		const c = { _bits: 0 };
		inst.sub(c);
		inst.sub(c);
		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).toHaveBeenCalledTimes(1);
	});

	it('sub wraps componentWillUnmount, removes subscriber and calls the original', () => {
		const Ctx = createContext(0);
		const inst = {};
		Ctx.call(inst, { children: null });
		inst.props = { value: 1 };

		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);
		expect(c.componentWillUnmount).not.toBe(old);

		c.componentWillUnmount();
		expect(old).toHaveBeenCalledTimes(1);
		expect(old.mock.contexts ? old.mock.contexts[0] : c).toBe(c);

		inst.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('sub works when component has no original componentWillUnmount', () => {
		const Ctx = createContext(0);
		const inst = {};
		Ctx.call(inst, { children: null });
		const c = { _bits: 0 };
		inst.sub(c);
		expect(() => c.componentWillUnmount()).not.toThrow();
	});

	it('after provider unmounts, subscriber unmount does not throw and still calls original', () => {
		const Ctx = createContext(0);
		const inst = {};
		Ctx.call(inst, { children: null });
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		inst.sub(c);

		inst.componentWillUnmount();
		expect(() => c.componentWillUnmount()).not.toThrow();
		expect(old).toHaveBeenCalledTimes(1);
	});

	it('separate provider instances keep separate subscriber sets', () => {
		const Ctx = createContext(0);
		const p1 = {};
		const p2 = {};
		Ctx.call(p1, { children: null });
		Ctx.call(p2, { children: null });
		p1.props = { value: 1 };
		p2.props = { value: 1 };
		const c1 = { _bits: 0 };
		const c2 = { _bits: 0 };
		p1.sub(c1);
		p2.sub(c2);

		p1.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).toHaveBeenCalledTimes(1);
		expect(enqueueRender).toHaveBeenCalledWith(c1);
	});
});
