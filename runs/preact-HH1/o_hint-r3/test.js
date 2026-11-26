import { describe, it, expect, vi, beforeEach } from 'vitest';

const { preactRenderMock, preactHydrateMock } = vi.hoisted(() => ({
	preactRenderMock: vi.fn(),
	preactHydrateMock: vi.fn()
}));

vi.mock('preact', () => {
	function Component() {}
	Component.prototype = {};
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

vi.mock('../compat/src/index', () => ({
	useDeferredValue: vi.fn(),
	useInsertionEffect: vi.fn(),
	useSyncExternalStore: vi.fn(),
	useTransition: vi.fn()
}));

import { render } from '../compat/src/render.js';

describe('compat render', () => {
	beforeEach(() => {
		preactRenderMock.mockReset();
		preactHydrateMock.mockReset();
	});

	it('clears parent.textContent on first render when _children is null', () => {
		const parent = { _children: null, textContent: 'existing' };
		render({ _component: {} }, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears parent.textContent when _children is undefined', () => {
		const parent = { textContent: 'existing' };
		render({ _component: {} }, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears textContent before delegating to preact render', () => {
		const parent = { _children: null, textContent: 'existing' };
		let contentAtRender;
		preactRenderMock.mockImplementation((v, p) => {
			contentAtRender = p.textContent;
		});
		render({}, parent);
		expect(contentAtRender).toBe('');
	});

	it('does not clear textContent when parent already has _children', () => {
		const parent = { _children: {}, textContent: 'existing' };
		render({ _component: {} }, parent);
		expect(parent.textContent).toBe('existing');
	});

	it('calls preact render with vnode and parent', () => {
		const vnode = { _component: {} };
		const parent = { _children: null };
		render(vnode, parent);
		expect(preactRenderMock).toHaveBeenCalledTimes(1);
		expect(preactRenderMock.mock.calls[0]).toHaveLength(2);
		expect(preactRenderMock.mock.calls[0][0]).toBe(vnode);
		expect(preactRenderMock.mock.calls[0][1]).toBe(parent);
	});

	it('invokes the callback after rendering, with no arguments', () => {
		const order = [];
		preactRenderMock.mockImplementation(() => order.push('render'));
		const callback = vi.fn(() => order.push('callback'));
		render({}, { _children: {} }, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback.mock.calls[0]).toHaveLength(0);
		expect(order).toEqual(['render', 'callback']);
	});

	it('ignores a non-function callback', () => {
		expect(() => render({}, { _children: {} }, 'nope')).not.toThrow();
		expect(() => render({}, { _children: {} }, 42)).not.toThrow();
		expect(() => render({}, { _children: {} }, {})).not.toThrow();
		expect(preactRenderMock).toHaveBeenCalledTimes(3);
	});

	it('returns the vnode._component', () => {
		const component = { name: 'instance' };
		const vnode = { _component: component };
		expect(render(vnode, { _children: {} })).toBe(component);
	});

	it('returns undefined when vnode has no _component', () => {
		expect(render({}, { _children: {} })).toBeUndefined();
	});

	it('returns null when vnode is null', () => {
		expect(render(null, { _children: {} })).toBeNull();
	});

	it('returns null when vnode is undefined and still calls callback', () => {
		const callback = vi.fn();
		expect(render(undefined, { _children: {} }, callback)).toBeNull();
		expect(callback).toHaveBeenCalledTimes(1);
		expect(preactRenderMock).toHaveBeenCalledWith(undefined, expect.anything());
	});
});
