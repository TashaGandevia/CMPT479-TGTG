import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
	preactRender: vi.fn(),
	preactHydrate: vi.fn()
}));

vi.mock('preact', () => {
	function Component() {}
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

vi.mock('../compat/src/index.js', () => ({
	useDeferredValue: vi.fn(),
	useInsertionEffect: vi.fn(),
	useSyncExternalStore: vi.fn(),
	useTransition: vi.fn()
}));

import { render } from '../compat/src/render.js';

describe('compat render', () => {
	beforeEach(() => {
		mocks.preactRender.mockReset();
	});

	it('clears existing content on first render (parent._children == null)', () => {
		const parent = { textContent: 'old content' };
		let contentAtRender;
		mocks.preactRender.mockImplementation((v, p) => {
			contentAtRender = p.textContent;
		});
		render({ type: 'div' }, parent);
		expect(contentAtRender).toBe('');
		expect(parent.textContent).toBe('');
	});

	it('clears content when _children is explicitly null', () => {
		const parent = { textContent: 'old', _children: null };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear content when parent already has _children', () => {
		const parent = { textContent: 'keep me', _children: {} };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('keep me');
	});

	it('calls preactRender with vnode and parent only', () => {
		const parent = { textContent: '' };
		const vnode = { type: 'div' };
		render(vnode, parent, () => {});
		expect(mocks.preactRender).toHaveBeenCalledTimes(1);
		expect(mocks.preactRender.mock.calls[0]).toEqual([vnode, parent]);
		expect(mocks.preactRender.mock.calls[0][0]).toBe(vnode);
		expect(mocks.preactRender.mock.calls[0][1]).toBe(parent);
		expect(mocks.preactRender.mock.calls[0].length).toBe(2);
	});

	it('invokes the callback after rendering', () => {
		const parent = { textContent: '' };
		const order = [];
		mocks.preactRender.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));
		render({}, parent, cb);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(cb).toHaveBeenCalledWith();
		expect(order).toEqual(['render', 'callback']);
	});

	it('ignores a non-function callback', () => {
		const parent = { textContent: '' };
		expect(() => render({}, parent, 'not a function')).not.toThrow();
		expect(() => render({}, parent, 42)).not.toThrow();
		expect(() => render({}, parent, {})).not.toThrow();
	});

	it('works without a callback', () => {
		const parent = { textContent: '' };
		expect(() => render({}, parent)).not.toThrow();
		expect(mocks.preactRender).toHaveBeenCalledTimes(1);
	});

	it('returns vnode._component', () => {
		const component = { id: 'comp' };
		const vnode = { _component: component };
		const result = render(vnode, { textContent: '' });
		expect(result).toBe(component);
	});

	it('returns undefined _component value as-is when vnode has none', () => {
		const result = render({}, { textContent: '' });
		expect(result).toBeUndefined();
	});

	it('returns null when vnode is falsy', () => {
		expect(render(null, { textContent: '' })).toBeNull();
		expect(render(undefined, { textContent: '' })).toBeNull();
	});

	it('still renders and clears for falsy vnode on first render', () => {
		const parent = { textContent: 'stuff' };
		const cb = vi.fn();
		render(null, parent, cb);
		expect(parent.textContent).toBe('');
		expect(mocks.preactRender).toHaveBeenCalledWith(null, parent);
		expect(cb).toHaveBeenCalledTimes(1);
	});

	it('reads _component after preactRender runs', () => {
		const vnode = {};
		mocks.preactRender.mockImplementation(v => {
			v._component = 'assigned-during-render';
		});
		expect(render(vnode, { textContent: '' })).toBe('assigned-during-render');
	});
});
