import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component.js', () => ({
	enqueueRender: vi.fn()
}));

import { createContext, i as counter } from '../src/create-context.js';
import { enqueueRender } from '../src/component.js';
import { COMPONENT_FORCE } from '../src/constants.js';

function makeProvider(Context, value) {
	const inst = {};
	inst.props = { value };
	Context.call(inst, { children: 'child' });
	return inst;
}

describe('createContext', () => {
	beforeEach(() => {
		enqueueRender.mockClear();
	});

	it('returns a function with _defaultValue set', () => {
		const ctx = createContext('def');
		expect(typeof ctx).toBe('function');
		expect(ctx._defaultValue).toBe('def');
	});

	it('assigns unique incrementing ids with __cC prefix', () => {
		const before = counter;
		const a = createContext(1);
		const b = createContext(2);
		expect(a._id).toBe('__cC' + before);
		expect(b._id).toBe('__cC' + (before + 1));
		expect(a._id).not.toBe(b._id);
		expect(counter).toBe(before + 2);
	});

	it('Provider, _contextRef and Consumer.contextType all reference the Context', () => {
		const ctx = createContext(0);
		expect(ctx.Provider).toBe(ctx);
		expect(ctx._contextRef).toBe(ctx);
		expect(ctx.Consumer.contextType).toBe(ctx);
	});

	it('Consumer calls children with the context value', () => {
		const ctx = createContext(0);
		const children = vi.fn(() => 'rendered');
		const result = ctx.Consumer({ children }, 42);
		expect(children).toHaveBeenCalledWith(42);
		expect(result).toBe('rendered');
	});

	it('Context returns props.children and sets up provider methods on first call', () => {
		const ctx = createContext(0);
		const inst = {};
		const children = ['a', 'b'];
		const result = ctx.call(inst, { children });
		expect(result).toBe(children);
		expect(typeof inst.getChildContext).toBe('function');
		expect(typeof inst.componentWillUnmount).toBe('function');
		expect(typeof inst.shouldComponentUpdate).toBe('function');
		expect(typeof inst.sub).toBe('function');
	});

	it('getChildContext maps the context id to the provider instance', () => {
		const ctx = createContext(0);
		const inst = makeProvider(ctx, 1);
		const childCtx = inst.getChildContext();
		expect(childCtx[ctx._id]).toBe(inst);
		expect(inst.getChildContext()).toBe(childCtx);
	});

	it('does not re-initialize when getChildContext already exists', () => {
		const ctx = createContext(0);
		const inst = {};
		const existing = () => ({});
		inst.getChildContext = existing;
		const result = ctx.call(inst, { children: 'x' });
		expect(result).toBe('x');
		expect(inst.getChildContext).toBe(existing);
		expect(inst.sub).toBeUndefined();
		expect(inst.shouldComponentUpdate).toBeUndefined();
	});

	it('shouldComponentUpdate enqueues subscribed components when value changes', () => {
		const ctx = createContext(0);
		const provider = makeProvider(ctx, 1);
		const c1 = { _bits: 0 };
		const c2 = { _bits: 0 };
		provider.sub(c1);
		provider.sub(c2);

		provider.shouldComponentUpdate({ value: 2 });

		expect(enqueueRender).toHaveBeenCalledTimes(2);
		expect(enqueueRender).toHaveBeenCalledWith(c1);
		expect(enqueueRender).toHaveBeenCalledWith(c2);
		expect(c1._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
		expect(c2._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
	});

	it('shouldComponentUpdate does nothing when value is unchanged', () => {
		const ctx = createContext(0);
		const provider = makeProvider(ctx, 1);
		const c = { _bits: 0 };
		provider.sub(c);

		provider.shouldComponentUpdate({ value: 1 });

		expect(enqueueRender).not.toHaveBeenCalled();
		expect(c._bits).toBe(0);
	});

	it('uses loose inequality when comparing values', () => {
		const ctx = createContext(0);
		const provider = makeProvider(ctx, 1);
		const c = { _bits: 0 };
		provider.sub(c);

		provider.shouldComponentUpdate({ value: '1' });

		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('shouldComponentUpdate does not return false (lets provider re-render)', () => {
		const ctx = createContext(0);
		const provider = makeProvider(ctx, 1);
		expect(provider.shouldComponentUpdate({ value: 2 })).toBeUndefined();
	});

	it('sub preserves existing bits when forcing', () => {
		const ctx = createContext(0);
		const provider = makeProvider(ctx, 1);
		const c = { _bits: 1 << 10 };
		provider.sub(c);
		provider.shouldComponentUpdate({ value: 2 });
		expect(c._bits & (1 << 10)).toBe(1 << 10);
		expect(c._bits & COMPONENT_FORCE).toBe(COMPONENT_FORCE);
	});

	it('sub wraps componentWillUnmount: removes subscriber and calls the original', () => {
		const ctx = createContext(0);
		const provider = makeProvider(ctx, 1);
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		provider.sub(c);

		expect(c.componentWillUnmount).not.toBe(old);
		c.componentWillUnmount();
		expect(old).toHaveBeenCalledTimes(1);

		provider.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('original componentWillUnmount is called with the component as this', () => {
		const ctx = createContext(0);
		const provider = makeProvider(ctx, 1);
		let seen;
		const c = {
			_bits: 0,
			componentWillUnmount() {
				seen = this;
			}
		};
		provider.sub(c);
		c.componentWillUnmount();
		expect(seen).toBe(c);
	});

	it('sub works when the component has no componentWillUnmount', () => {
		const ctx = createContext(0);
		const provider = makeProvider(ctx, 1);
		const c = { _bits: 0 };
		provider.sub(c);
		expect(() => c.componentWillUnmount()).not.toThrow();
		provider.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).not.toHaveBeenCalled();
	});

	it('subscribing the same component twice only enqueues it once', () => {
		const ctx = createContext(0);
		const provider = makeProvider(ctx, 1);
		const c = { _bits: 0 };
		provider.sub(c);
		provider.sub(c);
		provider.shouldComponentUpdate({ value: 2 });
		expect(enqueueRender).toHaveBeenCalledTimes(1);
	});

	it('unmounting the provider does not break later subscriber unmounts', () => {
		const ctx = createContext(0);
		const provider = makeProvider(ctx, 1);
		const old = vi.fn();
		const c = { _bits: 0, componentWillUnmount: old };
		provider.sub(c);

		provider.componentWillUnmount();
		expect(() => c.componentWillUnmount()).not.toThrow();
		expect(old).toHaveBeenCalledTimes(1);
	});

	it('separate provider instances keep separate subscriber sets', () => {
		const ctx = createContext(0);
		const p1 = makeProvider(ctx, 1);
		const p2 = makeProvider(ctx, 1);
		const c1 = { _bits: 0 };
		const c2 = { _bits: 0 };
		p1.sub(c1);
		p2.sub(c2);

		p1.shouldComponentUpdate({ value: 2 });

		expect(enqueueRender).toHaveBeenCalledTimes(1);
		expect(enqueueRender).toHaveBeenCalledWith(c1);
	});
});
