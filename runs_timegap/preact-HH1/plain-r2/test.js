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

	it('clears existing content on the first render (parent._children == null)', () => {
		const parent = { textContent: 'old content' };
		const vnode = { type: 'div' };
		render(vnode, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears content when _children is explicitly undefined', () => {
		const parent = { textContent: 'old', _children: undefined };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears content before delegating to preact render', () => {
		const parent = { textContent: 'old content' };
		let seen;
		preactRender.mockImplementation((v, p) => {
			seen = p.textContent;
		});
		render({ type: 'div' }, parent);
		expect(seen).toBe('');
	});

	it('does not clear content on subsequent renders (parent._children set)', () => {
		const parent = { textContent: 'existing', _children: {} };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('existing');
	});

	it('delegates to preactRender with vnode and parent only', () => {
		const parent = {};
		const vnode = { type: 'span' };
		render(vnode, parent);
		expect(preactRender).toHaveBeenCalledTimes(1);
		expect(preactRender).toHaveBeenCalledWith(vnode, parent);
		expect(preactRender.mock.calls[0]).toHaveLength(2);
	});

	it('calls the callback after rendering', () => {
		const order = [];
		preactRender.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));
		render({ type: 'div' }, {}, cb);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(cb).toHaveBeenCalledWith();
		expect(order).toEqual(['render', 'callback']);
	});

	it('ignores a callback that is not a function', () => {
		expect(() => render({ type: 'div' }, {}, 'nope')).not.toThrow();
		expect(() => render({ type: 'div' }, {}, 42)).not.toThrow();
		expect(() => render({ type: 'div' }, {}, {})).not.toThrow();
		expect(preactRender).toHaveBeenCalledTimes(3);
	});

	it('returns the vnode _component', () => {
		const component = { name: 'comp' };
		const vnode = { type: 'div', _component: component };
		expect(render(vnode, {})).toBe(component);
	});

	it('returns undefined when vnode has no _component', () => {
		expect(render({ type: 'div' }, {})).toBeUndefined();
	});

	it('returns null when vnode is falsy', () => {
		expect(render(null, {})).toBeNull();
		expect(render(undefined, {})).toBeNull();
	});

	it('still renders and calls callback with a falsy vnode', () => {
		const parent = { textContent: 'x' };
		const cb = vi.fn();
		const result = render(null, parent, cb);
		expect(preactRender).toHaveBeenCalledWith(null, parent);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(result).toBeNull();
	});

	it('reads _component after rendering', () => {
		const component = {};
		const vnode = { type: 'div' };
		preactRender.mockImplementation(v => {
			v._component = component;
		});
		expect(render(vnode, {})).toBe(component);
	});
});
