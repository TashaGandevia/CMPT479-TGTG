import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createContext, i as contextCounter } from '../src/create-context.js';
import * as ctxModule from '../src/create-context.js';
import { COMPONENT_FORCE } from '../src/constants';
import { enqueueRender } from '../src/component';

vi.mock('../src/component', () => ({
	enqueueRender: vi.fn()
}));

describe('createContext', () => {
	beforeEach(() => {
		enqueueRender.mockClear();
	});

	it('returns a function with _id and _defaultValue', () => {
		const Ctx = createContext('def');
		expect(typeof Ctx).toBe('function');
		expect(Ctx._id.startsWith('__cC')).toBe(true);
		expect(Ctx._defaultValue).toBe('def');
	});

	it('generates unique, incrementing ids', () => {
		const before = ctxModule.i;
		const A = createContext(1);
		const B = createContext(2);
		expect(A._id).toBe('__cC' + before);
		expect(B._id).toBe('__cC' + (before + 1));
		expect(A._id).not.toBe(B._id);
		expect(ctxModule.i).toBe(before + 2);
		expect(typeof contextCounter).toBe('number');
	});

	it('supports undefined default value', () => {
		const Ctx = createContext();
		expect(Ctx._defaultValue).toBeUndefined();
	});

	it('Provider, _contextRef and Consumer.contextType all point at Context', () => {
		const Ctx = createContext(0);
		expect(Ctx.Provider).toBe(Ctx);
		expect(Ctx._contextRef).toBe(Ctx);
		expect(Ctx.Consumer.contextType).toBe(Ctx);
	});

	it('Consumer calls children with the context value', () => {
		const Ctx = createContext(0);
		const children = vi.fn(v => 'rendered:' + v);
		const result = Ctx.Consumer({ children }, 42);
		expect(children).toHaveBeenCalledWith(42);
		expect(result).toBe('rendered:42');
	});

	describe('Provider instance', () => {
		it('returns props.children and sets up instance methods', () => {
			const Ctx = createContext(0);
			const inst = {};
			const children = { child: true };
			const out = Ctx.call(inst, { children });
			expect(out).toBe(children);
			expect(typeof inst.getChildContext).toBe('function');
			expect(typeof inst.componentWillUnmount).toBe('function');
			expect(typeof inst.shouldComponentUpdate).toBe('function');
			expect(typeof inst.sub).toBe('function');
		});

		it('getChildContext maps the context id to the provider instance', () => {
			const Ctx = createContext(0);
			const inst = {};
			Ctx.call(inst, { children: null });
			const ctx = inst.getChildContext();
			expect(ctx[Ctx._id]).toBe(inst);
			expect(inst.getChildContext()).toBe(ctx);
		});

		it('does not re-initialize on subsequent renders', () => {
			const Ctx = createContext(0);
			const inst = {};
			Ctx.call(inst, { children: 'a' });
			const { getChildContext, sub, shouldComponentUpdate, componentWillUnmount } = inst;
			const out = Ctx.call(inst, { children: 'b' });
			expect(out).toBe('b');
			expect(inst.getChildContext).toBe(getChildContext);
			expect(inst.sub).toBe(sub);
			expect(inst.shouldComponentUpdate).toBe(shouldComponentUpdate);
			expect(inst.componentWillUnmount).toBe(componentWillUnmount);
		});

		it('shouldComponentUpdate enqueues subscribers with force flag when value changes', () => {
			const Ctx = createContext(0);
			const inst = { props: { value: 1 } };
			Ctx.call(inst, { children: null });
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
			const Ctx = createContext(0);
			const inst = { props: { value: 1 } };
			Ctx.call(inst, { children: null });
			const c = { _bits: 0 };
			inst.sub(c);

			inst.shouldComponentUpdate({ value: 1 });
			expect(enqueueRender).not.toHaveBeenCalled();
			expect(c._bits).toBe(0);
		});

		it('uses loose inequality when comparing values', () => {
			const Ctx = createContext(0);
			const inst = { props: { value: 1 } };
			Ctx.call(inst, { children: null });
			inst.sub({ _bits: 0 });
			inst.shouldComponentUpdate({ value: '1' });
			expect(enqueueRender).not.toHaveBeenCalled();
		});

		it('sub adds the same component only once', () => {
			const Ctx = createContext(0);
			const inst = { props: { value: 1 } };
			Ctx.call(inst, { children: null });
			const c = { _bits: 0 };
			inst.sub(c);
			inst.sub(c);
			inst.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).toHaveBeenCalledTimes(1);
		});

		it('sub wraps componentWillUnmount to unsubscribe and call the original', () => {
			const Ctx = createContext(0);
			const inst = { props: { value: 1 } };
			Ctx.call(inst, { children: null });
			const old = vi.fn();
			const c = { _bits: 0, componentWillUnmount: old };
			inst.sub(c);
			expect(c.componentWillUnmount).not.toBe(old);

			c.componentWillUnmount();
			expect(old).toHaveBeenCalledTimes(1);
			expect(old.mock.contexts[0]).toBe(c);

			inst.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).not.toHaveBeenCalled();
		});

		it('sub works when the component has no componentWillUnmount', () => {
			const Ctx = createContext(0);
			const inst = { props: { value: 1 } };
			Ctx.call(inst, { children: null });
			const c = { _bits: 0 };
			inst.sub(c);
			expect(typeof c.componentWillUnmount).toBe('function');
			expect(() => c.componentWillUnmount()).not.toThrow();
			inst.shouldComponentUpdate({ value: 2 });
			expect(enqueueRender).not.toHaveBeenCalled();
		});

		it('consumer unmounting after provider unmounted does not throw', () => {
			const Ctx = createContext(0);
			const inst = { props: { value: 1 } };
			Ctx.call(inst, { children: null });
			const old = vi.fn();
			const c = { _bits: 0, componentWillUnmount: old };
			inst.sub(c);

			inst.componentWillUnmount();
			expect(() => c.componentWillUnmount()).not.toThrow();
			expect(old).toHaveBeenCalledTimes(1);
		});

		it('separate provider instances have independent subscriptions', () => {
			const Ctx = createContext(0);
			const p1 = { props: { value: 1 } };
			const p2 = { props: { value: 1 } };
			Ctx.call(p1, { children: null });
			Ctx.call(p2, { children: null });
			const c1 = { _bits: 0 };
			const c2 = { _bits: 0 };
			p1.sub(c1);
			p2.sub(c2);

			p1.shouldComponentUpdate({ value: 5 });
			expect(enqueueRender).toHaveBeenCalledTimes(1);
			expect(enqueueRender).toHaveBeenCalledWith(c1);
		});
	});
});
