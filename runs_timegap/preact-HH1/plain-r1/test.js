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

	it('clears existing content when parent has no _children (first render)', () => {
		const parent = { textContent: 'existing content' };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears content when _children is undefined', () => {
		const parent = { textContent: 'old', _children: undefined };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear content when parent already has _children', () => {
		const parent = { textContent: 'keep me', _children: {} };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('keep me');
	});

	it('does not clear content when _children is non-null even if falsy-ish', () => {
		const parent = { textContent: 'keep', _children: 0 };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('keep');
	});

	it('calls preact render with vnode and parent only', () => {
		const parent = { textContent: '' };
		const vnode = { type: 'div' };
		render(vnode, parent, () => {});
		expect(preactRenderMock).toHaveBeenCalledTimes(1);
		expect(preactRenderMock).toHaveBeenCalledWith(vnode, parent);
		expect(preactRenderMock.mock.calls[0].length).toBe(2);
	});

	it('clears the parent before preact render is invoked', () => {
		const parent = { textContent: 'stale' };
		let seen;
		preactRenderMock.mockImplementation(() => {
			seen = parent.textContent;
		});
		render({}, parent);
		expect(seen).toBe('');
	});

	it('invokes the callback after rendering', () => {
		const order = [];
		preactRenderMock.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));
		render({}, { textContent: '' }, cb);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(cb).toHaveBeenCalledWith();
		expect(order).toEqual(['render', 'callback']);
	});

	it('does not throw when callback is omitted', () => {
		expect(() => render({}, { textContent: '' })).not.toThrow();
	});

	it('ignores a non-function callback', () => {
		expect(() => render({}, { textContent: '' }, 'nope')).not.toThrow();
		expect(() => render({}, { textContent: '' }, {})).not.toThrow();
	});

	it('returns the vnode._component', () => {
		const component = { isComponent: true };
		const vnode = { _component: component };
		expect(render(vnode, { textContent: '' })).toBe(component);
	});

	it('returns undefined when vnode has no _component', () => {
		expect(render({}, { textContent: '' })).toBeUndefined();
	});

	it('returns null when vnode is null', () => {
		expect(render(null, { textContent: '' })).toBeNull();
	});

	it('returns null when vnode is undefined', () => {
		expect(render(undefined, { textContent: '' })).toBeNull();
	});

	it('still calls preact render and callback when vnode is null', () => {
		const cb = vi.fn();
		const parent = { textContent: 'x' };
		render(null, parent, cb);
		expect(preactRenderMock).toHaveBeenCalledWith(null, parent);
		expect(cb).toHaveBeenCalledTimes(1);
	});

	it('returns the component that was set by the underlying render', () => {
		const vnode = {};
		const component = {};
		preactRenderMock.mockImplementation(v => {
			v._component = component;
		});
		expect(render(vnode, { textContent: '' })).toBe(component);
	});
});
