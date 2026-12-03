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

import { render as preactRender } from 'preact';
import { render } from '../compat/src/render.js';

describe('compat render', () => {
	beforeEach(() => {
		preactRender.mockReset();
	});

	it('clears parent textContent on first render when _children is null', () => {
		const parent = { _children: null, textContent: 'existing' };
		let contentDuringRender;
		preactRender.mockImplementation((v, p) => {
			contentDuringRender = p.textContent;
		});
		render({ type: 'div' }, parent);
		expect(contentDuringRender).toBe('');
		expect(parent.textContent).toBe('');
	});

	it('clears parent textContent when _children is undefined', () => {
		const parent = { textContent: 'existing' };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear parent textContent when _children already exists', () => {
		const parent = { _children: {}, textContent: 'existing' };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('existing');
	});

	it('delegates to preact render with vnode and parent', () => {
		const parent = { _children: null, textContent: '' };
		const vnode = { type: 'div' };
		render(vnode, parent);
		expect(preactRender).toHaveBeenCalledTimes(1);
		expect(preactRender).toHaveBeenCalledWith(vnode, parent);
	});

	it('calls the callback after rendering', () => {
		const parent = { _children: null, textContent: '' };
		const order = [];
		preactRender.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));
		render({ type: 'div' }, parent, cb);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(order).toEqual(['render', 'callback']);
	});

	it('ignores a non-function callback', () => {
		const parent = { _children: null, textContent: '' };
		expect(() => render({ type: 'div' }, parent, 'nope')).not.toThrow();
		expect(() => render({ type: 'div' }, parent, 42)).not.toThrow();
	});

	it('returns the vnode _component', () => {
		const parent = { _children: null, textContent: '' };
		const component = { name: 'inst' };
		const vnode = { type: 'div', _component: component };
		expect(render(vnode, parent)).toBe(component);
	});

	it('returns undefined when vnode has no _component', () => {
		const parent = { _children: null, textContent: '' };
		expect(render({ type: 'div' }, parent)).toBeUndefined();
	});

	it('returns null when vnode is falsy', () => {
		const parent = { _children: null, textContent: '' };
		expect(render(null, parent)).toBeNull();
		expect(render(undefined, parent)).toBeNull();
	});

	it('still renders and calls callback with a falsy vnode', () => {
		const parent = { _children: null, textContent: 'x' };
		const cb = vi.fn();
		const result = render(null, parent, cb);
		expect(preactRender).toHaveBeenCalledWith(null, parent);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(result).toBeNull();
		expect(parent.textContent).toBe('');
	});
});
