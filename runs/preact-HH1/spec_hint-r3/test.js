import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('preact', () => {
	class Component {}
	return {
		render: vi.fn(),
		hydrate: vi.fn(),
		options: {},
		toChildArray: vi.fn(),
		Component
	};
});

vi.mock('preact/hooks', () => ({
	useCallback: vi.fn(),
	useContext: vi.fn(),
	useDebugValue: vi.fn(),
	useEffect: vi.fn(),
	useId: vi.fn(),
	useImperativeHandle: vi.fn(),
	useLayoutEffect: vi.fn(),
	useMemo: vi.fn(),
	useReducer: vi.fn(),
	useRef: vi.fn(),
	useState: vi.fn()
}));

vi.mock('../compat/src/index', () => ({
	useDeferredValue: vi.fn(),
	useInsertionEffect: vi.fn(),
	useSyncExternalStore: vi.fn(),
	useTransition: vi.fn()
}));

import { render as preactRender } from 'preact';
import { render } from '../compat/src/render.js';

describe('compat render', () => {
	beforeEach(() => {
		preactRender.mockReset();
	});

	it('clears parent.textContent when parent has no _children (first render)', () => {
		const parent = { textContent: 'existing content' };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears parent.textContent when _children is undefined explicitly', () => {
		const parent = { textContent: 'old', _children: undefined };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears parent.textContent when _children is null', () => {
		const parent = { textContent: 'old', _children: null };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear parent.textContent on subsequent renders', () => {
		const parent = { textContent: 'keep me', _children: {} };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('keep me');
	});

	it('clears the content before calling preactRender', () => {
		const parent = { textContent: 'old' };
		let seen;
		preactRender.mockImplementation((v, p) => {
			seen = p.textContent;
		});
		render({ type: 'div' }, parent);
		expect(seen).toBe('');
	});

	it('calls preactRender with vnode and parent only', () => {
		const parent = {};
		const vnode = { type: 'span' };
		render(vnode, parent, () => {});
		expect(preactRender).toHaveBeenCalledTimes(1);
		expect(preactRender.mock.calls[0]).toHaveLength(2);
		expect(preactRender.mock.calls[0][0]).toBe(vnode);
		expect(preactRender.mock.calls[0][1]).toBe(parent);
	});

	it('invokes callback after preactRender', () => {
		const order = [];
		preactRender.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));
		render({ type: 'div' }, {}, cb);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(cb).toHaveBeenCalledWith();
		expect(order).toEqual(['render', 'callback']);
	});

	it('ignores a non-function callback', () => {
		expect(() => render({ type: 'div' }, {}, 'nope')).not.toThrow();
		expect(() => render({ type: 'div' }, {}, 42)).not.toThrow();
		expect(() => render({ type: 'div' }, {}, {})).not.toThrow();
		expect(preactRender).toHaveBeenCalledTimes(3);
	});

	it('works without a callback', () => {
		expect(() => render({ type: 'div' }, {})).not.toThrow();
		expect(preactRender).toHaveBeenCalledTimes(1);
	});

	it('returns vnode._component', () => {
		const component = { id: 'comp' };
		const vnode = { type: 'div', _component: component };
		expect(render(vnode, {})).toBe(component);
	});

	it('returns undefined when vnode has no _component', () => {
		expect(render({ type: 'div' }, {})).toBeUndefined();
	});

	it('returns null when vnode is falsy', () => {
		expect(render(null, {})).toBeNull();
		expect(render(undefined, {})).toBeNull();
		expect(render(0, {})).toBeNull();
		expect(render('', {})).toBeNull();
	});

	it('still renders and calls callback when vnode is null', () => {
		const parent = { textContent: 'x' };
		const cb = vi.fn();
		render(null, parent, cb);
		expect(preactRender).toHaveBeenCalledWith(null, parent);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(parent.textContent).toBe('');
	});

	it('returns component read after preactRender runs', () => {
		const vnode = { type: 'div' };
		const component = {};
		preactRender.mockImplementation(v => {
			v._component = component;
		});
		expect(render(vnode, {})).toBe(component);
	});
});
