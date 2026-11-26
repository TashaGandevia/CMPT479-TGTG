import { describe, it, expect, vi, beforeEach } from 'vitest';

const { preactRenderMock, preactHydrateMock } = vi.hoisted(() => ({
	preactRenderMock: vi.fn(),
	preactHydrateMock: vi.fn()
}));

vi.mock('preact', () => {
	function Component() {}
	return {
		render: preactRenderMock,
		hydrate: preactHydrateMock,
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

describe('compat render', () => {
	beforeEach(() => {
		preactRenderMock.mockReset();
	});

	it('clears parent textContent on the first render (no _children)', () => {
		const parent = { textContent: '<existing>' };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears parent textContent when _children is undefined explicitly', () => {
		const parent = { textContent: 'abc', _children: undefined };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear parent textContent when _children already exists', () => {
		const parent = { textContent: 'keep me', _children: {} };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('keep me');
	});

	it('clears textContent before calling preact render', () => {
		const parent = { textContent: 'old' };
		let seen;
		preactRenderMock.mockImplementation(() => {
			seen = parent.textContent;
		});
		render({ type: 'div' }, parent);
		expect(seen).toBe('');
	});

	it('calls preact render with vnode and parent only', () => {
		const parent = { textContent: '' };
		const vnode = { type: 'div' };
		render(vnode, parent, () => {});
		expect(preactRenderMock).toHaveBeenCalledTimes(1);
		expect(preactRenderMock.mock.calls[0]).toHaveLength(2);
		expect(preactRenderMock.mock.calls[0][0]).toBe(vnode);
		expect(preactRenderMock.mock.calls[0][1]).toBe(parent);
	});

	it('invokes the callback after rendering', () => {
		const parent = { textContent: '' };
		const order = [];
		preactRenderMock.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));
		render({ type: 'div' }, parent, cb);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(order).toEqual(['render', 'callback']);
	});

	it('does not throw when callback is not a function', () => {
		const parent = { textContent: '' };
		expect(() => render({ type: 'div' }, parent, 'nope')).not.toThrow();
		expect(() => render({ type: 'div' }, parent, 42)).not.toThrow();
		expect(() => render({ type: 'div' }, parent, null)).not.toThrow();
		expect(() => render({ type: 'div' }, parent)).not.toThrow();
	});

	it('returns the vnode._component', () => {
		const parent = { textContent: '' };
		const component = { isComponent: true };
		const vnode = { type: 'div', _component: component };
		expect(render(vnode, parent)).toBe(component);
	});

	it('returns undefined-ish _component as-is when vnode has none', () => {
		const parent = { textContent: '' };
		const vnode = { type: 'div' };
		expect(render(vnode, parent)).toBeUndefined();
	});

	it('returns null when vnode is falsy', () => {
		const parent = { textContent: '' };
		expect(render(null, parent)).toBeNull();
		expect(render(undefined, parent)).toBeNull();
		expect(preactRenderMock).toHaveBeenCalledTimes(2);
	});

	it('still calls the callback when vnode is falsy', () => {
		const parent = { textContent: '' };
		const cb = vi.fn();
		render(null, parent, cb);
		expect(cb).toHaveBeenCalledTimes(1);
	});

	it('only clears on the first render when called repeatedly', () => {
		const parent = { textContent: 'initial' };
		preactRenderMock.mockImplementation((v, p) => {
			p._children = {};
		});
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
		parent.textContent = 'added externally';
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('added externally');
	});
});
