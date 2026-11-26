import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createContext, i as counter } from '../src/create-context.js';
import { enqueueRender } from '../src/component';
import { COMPONENT_FORCE } from '../src/constants';

vi.mock('../src/component', () => ({
	enqueueRender: vi.fn()
}));

describe('createContext', () => {
	beforeEach(() => {
		enqueueRender.mockClear();
	});

	it('returns a function with _id and _defaultValue set', () => {
		const Ctx = createContext('def');
		expect(typeof Ctx).toBe('function');
		expect(Ctx._id).toMatch(/^__cC\d+$/);
		expect(Ctx._defaultValue).toBe('def');
	});

	it('generates unique, incrementing ids', () => {
		const a = createContext(1);
		const b = createContext(2);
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

	it('Provider, _contextRef and Consumer.contextType all reference the context itself', () => {
		const Ctx = createContext();
		expect(Ctx.Provider).toBe(Ctx);
		expect(Ctx._contextRef).toBe(Ctx);
		expect(Ctx.Consumer.contextType).toBe(Ctx);
	});

	it('Consumer calls children with the context value', () => {
		const Ctx = createContext();
		const children = vi.fn(v => 'rendered:' + v);
		const result = Ctx.Consumer({ children }, 42);
		expect(children).toHaveBeenCalledWith(42);
		expect(result).toBe('rendered:42');
	});

	it('supports undefined default value', () => {
		const Ctx = createContext();
		expect(Ctx._defaultValue).toBeUndefined();
	});

	describe('Provider behaviour', () => {
		it('returns props.children and sets up instance methods on first call', () => {
			const Ctx = createContext();
			const inst = {};
			const children = ['child'];
			const out = Ctx.call(inst, { children });
			expect(out).toBe(children);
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

		it('does not re-initialize on subsequent calls', () => {
			const Ctx = createContext();
			const inst = {};
			Ctx.call(inst, { children: 'a' });
			const gcc = inst.getChildContext;
			const sub = inst.sub;
			const out = Ctx.call(inst, { children: 'b' });
			expect(out).toBe('b');
			expect(inst.getChildContext).toBe(gcc);
			expect(inst.sub).toBe(sub);
		});

		it('re-renders subscribed consumers when value changes', () => {
			const Ctx = createContext();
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
			expect(c1._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
			expect(c2._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
		});

		it('preserves existing bits when flagging force', () => {
			const Ctx = createContext();
			const inst = {};
			Ctx.call(inst, { children: null });
			inst.props = { value: 1 };
			const c = { _bits: 0 };
			c._bits = 1 << 10;
			inst.sub(c);
			inst.shouldComponentUpdate({ value: 2 });
			expect(c._bits & (1 << 10)).toBe(1 << 10);
			expect(c._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
		});

		it('does not re-render consumers when value is unchanged', () => {
			const Ctx = createContext();
			const inst = {};
			Ctx.call(inst, { children: null });
			inst.props = { value: 1 };
			const c = { _bits: 0 };
			inst.sub(c);
			inst.shouldComponentUpdate({ value: 1 });
			expect(enqueueRender).not.toHaveBeenCalled();
			expect(c._bits).toBe(0);
		});

		it('uses loose inequality for value comparison', () => {
			const Ctx = createContext();
			const inst = {};
			Ctx.call(inst, { children: null });
			inst.props = { value: null };
			inst.sub({ _bits: 0 });
			inst.shouldComponentUpdate({ value: undefined });
			expect(enqueueRender).not.toHaveBeenCalled();
		});

		it('sub wraps componentWillUnmount, calls the original and unsubscribes', () => {
			const Ctx = createContext();
			const inst = {};
			Ctx.call(inst, { children: null });
			inst.props = { value: 1 };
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

		it('sub works when the consumer has no componentWillUnmount', () => {
			const Ctx = createContext();
			const inst = {};
			Ctx.call(inst, { children: null });
			const c = { _bits: 0 };
			inst.sub(c);
			expect(typeof c.componentWillUnmount).toBe('function');
			expect(() => c.componentWillUnmount()).not.toThrow();
		});

		it('adding the same consumer twice enqueues it only once', () => {
			const Ctx = createContext();
			const inst = {};
			Ctx.call(inst, { children: null });
			inst.props = { value: 1 };
			const c = { _bits: 0 };
			inst.sub(c);
			inst.sub(c);
			inst.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).toHaveBeenCalledTimes(1);
		});

		it('consumer unmount after provider unmount does not throw', () => {
			const Ctx = createContext();
			const inst = {};
			Ctx.call(inst, { children: null });
			const old = vi.fn();
			const c = { _bits: 0, componentWillUnmount: old };
			inst.sub(c);
			inst.componentWillUnmount();
			expect(() => c.componentWillUnmount()).not.toThrow();
			expect(old).toHaveBeenCalledTimes(1);
		});

		it('separate provider instances keep independent subscriptions', () => {
			const Ctx = createContext();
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
});
