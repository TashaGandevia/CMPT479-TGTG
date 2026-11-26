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

function makeParent(initial = {}) {
	const log = [];
	let text = 'existing content';
	const parent = {
		log,
		...initial
	};
	Object.defineProperty(parent, 'textContent', {
		get() {
			return text;
		},
		set(v) {
			text = v;
			log.push('clear');
		},
		enumerable: true,
		configurable: true
	});
	return parent;
}

describe('compat render', () => {
	beforeEach(() => {
		mocks.preactRender.mockReset();
	});

	it('clears parent textContent when parent._children is undefined', () => {
		const parent = makeParent();
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
		expect(parent.log).toEqual(['clear']);
	});

	it('clears parent textContent when parent._children is null', () => {
		const parent = makeParent({ _children: null });
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear parent textContent when parent._children is set', () => {
		const parent = makeParent({ _children: {} });
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('existing content');
		expect(parent.log).toEqual([]);
	});

	it('does not clear when _children is a falsy but non-null value', () => {
		const parent = makeParent({ _children: 0 });
		render({ type: 'div' }, parent);
		expect(parent.log).toEqual([]);
	});

	it('calls preact render with vnode and parent', () => {
		const parent = makeParent();
		const vnode = { type: 'div' };
		render(vnode, parent);
		expect(mocks.preactRender).toHaveBeenCalledTimes(1);
		expect(mocks.preactRender).toHaveBeenCalledWith(vnode, parent);
		expect(mocks.preactRender.mock.calls[0]).toHaveLength(2);
	});

	it('clears the parent before delegating to preact render', () => {
		const parent = makeParent();
		const order = [];
		mocks.preactRender.mockImplementation(() => {
			order.push('render:' + parent.textContent);
		});
		render({}, parent);
		expect(order).toEqual(['render:']);
	});

	it('invokes the callback after rendering', () => {
		const parent = makeParent();
		const order = [];
		mocks.preactRender.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));
		render({}, parent, cb);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(cb).toHaveBeenCalledWith();
		expect(order).toEqual(['render', 'callback']);
	});

	it('ignores a non-function callback', () => {
		const parent = makeParent();
		expect(() => render({}, parent, 'not a function')).not.toThrow();
		expect(() => render({}, parent, {})).not.toThrow();
		expect(mocks.preactRender).toHaveBeenCalledTimes(2);
	});

	it('works without a callback', () => {
		const parent = makeParent();
		expect(() => render({}, parent)).not.toThrow();
	});

	it('returns the vnode._component', () => {
		const parent = makeParent();
		const component = { isComponent: true };
		const vnode = { _component: component };
		expect(render(vnode, parent)).toBe(component);
	});

	it('returns the component as set during preact render', () => {
		const parent = makeParent();
		const component = {};
		const vnode = {};
		mocks.preactRender.mockImplementation(v => {
			v._component = component;
		});
		expect(render(vnode, parent)).toBe(component);
	});

	it('returns null when vnode is null', () => {
		const parent = makeParent();
		expect(render(null, parent)).toBeNull();
		expect(mocks.preactRender).toHaveBeenCalledWith(null, parent);
	});

	it('returns null when vnode is undefined', () => {
		const parent = makeParent();
		expect(render(undefined, parent)).toBeNull();
	});

	it('returns undefined when vnode has no _component', () => {
		const parent = makeParent();
		expect(render({ type: 'div' }, parent)).toBeUndefined();
	});

	it('still calls callback when vnode is null', () => {
		const parent = makeParent();
		const cb = vi.fn();
		render(null, parent, cb);
		expect(cb).toHaveBeenCalledTimes(1);
	});
});
