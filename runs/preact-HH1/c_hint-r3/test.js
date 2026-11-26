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
	});

	it('clears existing content of the parent when parent._children is null', () => {
		const parent = { textContent: 'existing', _children: null };
		render({ _component: {} }, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears existing content of the parent when parent._children is undefined', () => {
		const parent = { textContent: 'existing' };
		render({ _component: {} }, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear content when parent has already been rendered into', () => {
		const parent = { textContent: 'existing', _children: [{}] };
		render({ _component: {} }, parent);
		expect(parent.textContent).toBe('existing');
	});

	it('clears content before delegating to preact render', () => {
		const parent = { textContent: 'existing', _children: null };
		let contentAtRender;
		preactRenderMock.mockImplementation((v, p) => {
			contentAtRender = p.textContent;
		});
		render({ _component: {} }, parent);
		expect(contentAtRender).toBe('');
	});

	it('delegates to preact render with vnode and parent only', () => {
		const parent = { textContent: '', _children: null };
		const vnode = { _component: {} };
		render(vnode, parent, () => {});
		expect(preactRenderMock).toHaveBeenCalledTimes(1);
		expect(preactRenderMock.mock.calls[0]).toHaveLength(2);
		expect(preactRenderMock.mock.calls[0][0]).toBe(vnode);
		expect(preactRenderMock.mock.calls[0][1]).toBe(parent);
	});

	it('calls the callback after rendering, with no arguments', () => {
		const parent = { textContent: '', _children: null };
		const order = [];
		preactRenderMock.mockImplementation(() => order.push('render'));
		const callback = vi.fn(() => order.push('callback'));
		render({ _component: {} }, parent, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith();
		expect(order).toEqual(['render', 'callback']);
	});

	it('ignores a callback that is not a function', () => {
		const parent = { textContent: '', _children: null };
		expect(() => render({ _component: {} }, parent, 'nope')).not.toThrow();
		expect(() => render({ _component: {} }, parent, 42)).not.toThrow();
		expect(() => render({ _component: {} }, parent, null)).not.toThrow();
		expect(preactRenderMock).toHaveBeenCalledTimes(3);
	});

	it('returns the vnode component', () => {
		const parent = { textContent: '', _children: null };
		const component = { id: 'comp' };
		const result = render({ _component: component }, parent);
		expect(result).toBe(component);
	});

	it('returns undefined component as-is when vnode has no _component', () => {
		const parent = { textContent: '', _children: null };
		expect(render({}, parent)).toBeUndefined();
	});

	it('returns null when vnode is falsy', () => {
		const parent = { textContent: 'x', _children: null };
		expect(render(null, parent)).toBeNull();
		expect(render(undefined, parent)).toBeNull();
		expect(preactRenderMock).toHaveBeenCalledTimes(2);
	});

	it('still calls the callback when vnode is falsy', () => {
		const parent = { textContent: '', _children: null };
		const callback = vi.fn();
		render(null, parent, callback);
		expect(callback).toHaveBeenCalledTimes(1);
	});

	it('propagates errors thrown by preact render and skips the callback', () => {
		const parent = { textContent: '', _children: null };
		preactRenderMock.mockImplementation(() => {
			throw new Error('boom');
		});
		const callback = vi.fn();
		expect(() => render({ _component: {} }, parent, callback)).toThrow('boom');
		expect(callback).not.toHaveBeenCalled();
	});
});
