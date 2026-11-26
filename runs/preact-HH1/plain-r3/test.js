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

vi.mock('../compat/src/index.js', () => ({
	useDeferredValue: vi.fn(),
	useInsertionEffect: vi.fn(),
	useSyncExternalStore: vi.fn(),
	useTransition: vi.fn()
}));

import { render } from '../compat/src/render.js';
import { render as preactRender } from 'preact';

describe('compat render', () => {
	beforeEach(() => {
		preactRender.mockReset();
	});

	it('clears parent.textContent when parent._children is null', () => {
		const parent = { textContent: 'existing', _children: null };
		render({ _component: {} }, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears parent.textContent when parent._children is undefined', () => {
		const parent = { textContent: 'existing' };
		render({ _component: {} }, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear parent.textContent when parent._children already exists', () => {
		const parent = { textContent: 'existing', _children: [] };
		render({ _component: {} }, parent);
		expect(parent.textContent).toBe('existing');
	});

	it('clears the content before delegating to preact render', () => {
		const parent = { textContent: 'existing', _children: null };
		let contentAtRender;
		preactRender.mockImplementation((v, p) => {
			contentAtRender = p.textContent;
		});
		render({ _component: {} }, parent);
		expect(contentAtRender).toBe('');
	});

	it('calls preact render with vnode and parent', () => {
		const vnode = { _component: {} };
		const parent = { textContent: '', _children: null };
		render(vnode, parent);
		expect(preactRender).toHaveBeenCalledTimes(1);
		expect(preactRender).toHaveBeenCalledWith(vnode, parent);
	});

	it('invokes the callback after rendering', () => {
		const order = [];
		preactRender.mockImplementation(() => order.push('render'));
		const callback = vi.fn(() => order.push('callback'));
		render({ _component: {} }, { _children: [] }, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(order).toEqual(['render', 'callback']);
	});

	it('does not throw when callback is not a function', () => {
		expect(() =>
			render({ _component: {} }, { _children: [] }, 'not a function')
		).not.toThrow();
		expect(() => render({ _component: {} }, { _children: [] })).not.toThrow();
		expect(preactRender).toHaveBeenCalledTimes(2);
	});

	it('returns the vnode._component', () => {
		const component = { name: 'comp' };
		const result = render({ _component: component }, { _children: [] });
		expect(result).toBe(component);
	});

	it('returns null when vnode is falsy', () => {
		expect(render(null, { _children: [] })).toBeNull();
		expect(render(undefined, { _children: [] })).toBeNull();
	});

	it('still renders and calls callback for a falsy vnode', () => {
		const callback = vi.fn();
		const parent = { _children: [] };
		render(null, parent, callback);
		expect(preactRender).toHaveBeenCalledWith(null, parent);
		expect(callback).toHaveBeenCalledTimes(1);
	});
});
