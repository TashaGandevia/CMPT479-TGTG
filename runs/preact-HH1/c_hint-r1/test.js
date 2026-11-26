import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('preact', () => {
	function Component() {}
	Component.prototype = {};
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

	it('clears textContent when parent has no _children (undefined)', () => {
		const parent = { textContent: 'existing content' };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears textContent when parent._children is null', () => {
		const parent = { _children: null, textContent: 'existing content' };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear textContent when parent already has _children', () => {
		const parent = { _children: {}, textContent: 'existing content' };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('existing content');
	});

	it('clears textContent before delegating to preact render', () => {
		const parent = { textContent: 'old' };
		let contentAtRender;
		preactRender.mockImplementation((v, p) => {
			contentAtRender = p.textContent;
		});
		render({ type: 'div' }, parent);
		expect(contentAtRender).toBe('');
	});

	it('calls preact render with vnode and parent', () => {
		const parent = { _children: {} };
		const vnode = { type: 'div' };
		render(vnode, parent);
		expect(preactRender).toHaveBeenCalledTimes(1);
		expect(preactRender.mock.calls[0]).toEqual([vnode, parent]);
		expect(preactRender.mock.calls[0][0]).toBe(vnode);
		expect(preactRender.mock.calls[0][1]).toBe(parent);
		expect(preactRender.mock.calls[0].length).toBe(2);
	});

	it('calls the callback after rendering', () => {
		const order = [];
		preactRender.mockImplementation(() => order.push('render'));
		const callback = vi.fn(() => order.push('callback'));
		render({ type: 'div' }, { _children: {} }, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(order).toEqual(['render', 'callback']);
	});

	it('calls the callback without arguments', () => {
		const callback = vi.fn();
		render({ type: 'div' }, { _children: {} }, callback);
		expect(callback).toHaveBeenCalledWith();
	});

	it('ignores a non-function callback', () => {
		const parent = { _children: {} };
		expect(() => render({ type: 'div' }, parent, 'nope')).not.toThrow();
		expect(() => render({ type: 'div' }, parent, {})).not.toThrow();
		expect(preactRender).toHaveBeenCalledTimes(2);
	});

	it('returns the vnode _component', () => {
		const component = { isComponent: true };
		const vnode = { type: 'div', _component: component };
		const result = render(vnode, { _children: {} });
		expect(result).toBe(component);
	});

	it('returns the component as set by preact render during rendering', () => {
		const component = { id: 1 };
		const vnode = { type: 'div' };
		preactRender.mockImplementation(v => {
			v._component = component;
		});
		expect(render(vnode, { _children: {} })).toBe(component);
	});

	it('returns null when vnode is null', () => {
		expect(render(null, { _children: {} })).toBeNull();
	});

	it('returns null when vnode is undefined', () => {
		expect(render(undefined, { _children: {} })).toBeNull();
	});

	it('still renders and calls callback when vnode is null', () => {
		const callback = vi.fn();
		const parent = { _children: {} };
		render(null, parent, callback);
		expect(preactRender).toHaveBeenCalledWith(null, parent);
		expect(callback).toHaveBeenCalledTimes(1);
	});

	it('returns undefined when vnode has no _component', () => {
		expect(render({ type: 'div' }, { _children: {} })).toBeUndefined();
	});
});
