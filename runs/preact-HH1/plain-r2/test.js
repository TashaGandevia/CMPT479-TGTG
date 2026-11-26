import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
	preactRender: vi.fn(),
	preactHydrate: vi.fn()
}));

vi.mock('preact', () => {
	class Component {}
	return {
		render: mocks.preactRender,
		hydrate: mocks.preactHydrate,
		options: {},
		toChildArray: (c) => (Array.isArray(c) ? c : [c]),
		Component
	};
});

vi.mock('preact/hooks', () => ({
	useCallback: () => {},
	useContext: () => {},
	useDebugValue: () => {},
	useEffect: () => {},
	useId: () => {},
	useImperativeHandle: () => {},
	useLayoutEffect: () => {},
	useMemo: () => {},
	useReducer: () => {},
	useRef: () => {},
	useState: () => {}
}));

vi.mock('../compat/src/index', () => ({
	useDeferredValue: () => {},
	useInsertionEffect: () => {},
	useSyncExternalStore: () => {},
	useTransition: () => {}
}));

import { render } from '../compat/src/render.js';

describe('compat render', () => {
	beforeEach(() => {
		mocks.preactRender.mockReset();
	});

	it('clears parent textContent when parent has no _children (first render)', () => {
		const parent = { textContent: 'existing' };
		render({ _component: {} }, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears parent textContent when _children is null', () => {
		const parent = { _children: null, textContent: 'existing' };
		render({ _component: {} }, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear parent textContent when _children already exists', () => {
		const parent = { _children: {}, textContent: 'existing' };
		render({ _component: {} }, parent);
		expect(parent.textContent).toBe('existing');
	});

	it('clears textContent before delegating to preact render', () => {
		const parent = { _children: null, textContent: 'existing' };
		let seen;
		mocks.preactRender.mockImplementation((v, p) => {
			seen = p.textContent;
		});
		render({ _component: {} }, parent);
		expect(seen).toBe('');
	});

	it('calls preact render with vnode and parent', () => {
		const parent = { _children: {} };
		const vnode = { _component: {} };
		render(vnode, parent);
		expect(mocks.preactRender).toHaveBeenCalledTimes(1);
		expect(mocks.preactRender.mock.calls[0]).toEqual([vnode, parent]);
		expect(mocks.preactRender.mock.calls[0][0]).toBe(vnode);
		expect(mocks.preactRender.mock.calls[0][1]).toBe(parent);
	});

	it('invokes the callback after rendering', () => {
		const parent = { _children: {} };
		const order = [];
		mocks.preactRender.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));
		render({ _component: {} }, parent, cb);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(order).toEqual(['render', 'callback']);
	});

	it('ignores a callback that is not a function', () => {
		const parent = { _children: {} };
		expect(() => render({ _component: {} }, parent, 'nope')).not.toThrow();
		expect(() => render({ _component: {} }, parent, 42)).not.toThrow();
		expect(() => render({ _component: {} }, parent, null)).not.toThrow();
	});

	it('returns the vnode _component', () => {
		const component = { id: 'comp' };
		const result = render({ _component: component }, { _children: {} });
		expect(result).toBe(component);
	});

	it('returns undefined when vnode has no _component', () => {
		const result = render({}, { _children: {} });
		expect(result).toBeUndefined();
	});

	it('returns null when vnode is falsy', () => {
		expect(render(null, { _children: {} })).toBeNull();
		expect(render(undefined, { _children: {} })).toBeNull();
	});

	it('still calls preact render and callback with a null vnode', () => {
		const parent = { _children: {} };
		const cb = vi.fn();
		render(null, parent, cb);
		expect(mocks.preactRender).toHaveBeenCalledWith(null, parent);
		expect(cb).toHaveBeenCalledTimes(1);
	});
});
