import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('preact', () => {
	function Component() {}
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

	it('clears parent textContent when parent has no _children (undefined)', () => {
		const parent = { textContent: 'existing' };
		let contentAtRender;
		preactRender.mockImplementation((v, p) => {
			contentAtRender = p.textContent;
		});
		render({}, parent);
		expect(contentAtRender).toBe('');
		expect(parent.textContent).toBe('');
	});

	it('clears parent textContent when _children is null', () => {
		const parent = { textContent: 'existing', _children: null };
		render({}, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear parent textContent when _children already exists', () => {
		const parent = { textContent: 'existing', _children: {} };
		render({}, parent);
		expect(parent.textContent).toBe('existing');
	});

	it('delegates to preact render with vnode and parent', () => {
		const parent = { textContent: '' };
		const vnode = { type: 'div' };
		render(vnode, parent);
		expect(preactRender).toHaveBeenCalledTimes(1);
		expect(preactRender).toHaveBeenCalledWith(vnode, parent);
	});

	it('calls the callback after rendering', () => {
		const parent = { textContent: '' };
		const order = [];
		preactRender.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));
		render({}, parent, cb);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(order).toEqual(['render', 'callback']);
	});

	it('ignores a non-function callback', () => {
		const parent = { textContent: '' };
		expect(() => render({}, parent, 'not a function')).not.toThrow();
		expect(() => render({}, parent, 42)).not.toThrow();
		expect(preactRender).toHaveBeenCalledTimes(2);
	});

	it('returns the vnode._component', () => {
		const component = { id: 'comp' };
		const vnode = { _component: component };
		expect(render(vnode, { textContent: '' })).toBe(component);
	});

	it('returns undefined when vnode has no _component', () => {
		expect(render({}, { textContent: '' })).toBeUndefined();
	});

	it('returns null when vnode is falsy', () => {
		expect(render(null, { textContent: '' })).toBeNull();
		expect(render(undefined, { textContent: '' })).toBeNull();
	});

	it('still calls preact render and callback with a null vnode', () => {
		const parent = { textContent: '' };
		const cb = vi.fn();
		render(null, parent, cb);
		expect(preactRender).toHaveBeenCalledWith(null, parent);
		expect(cb).toHaveBeenCalledTimes(1);
	});
});
