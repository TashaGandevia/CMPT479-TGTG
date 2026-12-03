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

	it('clears parent.textContent when parent._children is undefined', () => {
		const parent = { textContent: 'existing content' };
		render({}, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears parent.textContent when parent._children is null', () => {
		const parent = { _children: null, textContent: 'existing content' };
		render({}, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear parent.textContent when parent._children is set', () => {
		const parent = { _children: [{}], textContent: 'existing content' };
		render({}, parent);
		expect(parent.textContent).toBe('existing content');
	});

	it('calls preactRender with vnode and parent only', () => {
		const vnode = { type: 'div' };
		const parent = { _children: null, textContent: '' };
		const cb = vi.fn();
		render(vnode, parent, cb);
		expect(preactRenderMock).toHaveBeenCalledTimes(1);
		expect(preactRenderMock.mock.calls[0]).toEqual([vnode, parent]);
		expect(preactRenderMock.mock.calls[0][0]).toBe(vnode);
		expect(preactRenderMock.mock.calls[0][1]).toBe(parent);
	});

	it('clears textContent before calling preactRender', () => {
		const parent = { textContent: 'old' };
		let seen;
		preactRenderMock.mockImplementation((v, p) => {
			seen = p.textContent;
		});
		render({}, parent);
		expect(seen).toBe('');
	});

	it('invokes the callback after rendering', () => {
		const order = [];
		preactRenderMock.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));
		render({}, { _children: [] }, cb);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(cb).toHaveBeenCalledWith();
		expect(order).toEqual(['render', 'callback']);
	});

	it('ignores a non-function callback', () => {
		const parent = { _children: [] };
		expect(() => render({}, parent, 'not a function')).not.toThrow();
		expect(() => render({}, parent, 42)).not.toThrow();
		expect(() => render({}, parent, null)).not.toThrow();
		expect(preactRenderMock).toHaveBeenCalledTimes(3);
	});

	it('returns vnode._component', () => {
		const component = { name: 'comp' };
		const vnode = { _component: component };
		expect(render(vnode, { _children: [] })).toBe(component);
	});

	it('returns undefined when vnode has no _component', () => {
		expect(render({}, { _children: [] })).toBeUndefined();
	});

	it('returns null when vnode is falsy', () => {
		expect(render(null, { _children: [] })).toBeNull();
		expect(render(undefined, { _children: [] })).toBeNull();
	});

	it('still renders and calls callback with a falsy vnode', () => {
		const cb = vi.fn();
		const parent = { _children: [] };
		const result = render(null, parent, cb);
		expect(preactRenderMock).toHaveBeenCalledWith(null, parent);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(result).toBeNull();
	});
});
