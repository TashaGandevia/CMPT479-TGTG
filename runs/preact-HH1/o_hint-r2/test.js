import { describe, it, expect, vi, beforeEach } from 'vitest';

const { renderMock } = vi.hoisted(() => ({ renderMock: vi.fn() }));

vi.mock('preact', () => {
	function Component() {}
	return {
		render: renderMock,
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

import { render } from '../compat/src/render.js';

describe('compat render', () => {
	beforeEach(() => {
		renderMock.mockReset();
	});

	it('clears existing content of the parent on first render (no _children)', () => {
		const parent = { textContent: 'existing content' };
		let contentAtRender;
		renderMock.mockImplementation((v, p) => {
			contentAtRender = p.textContent;
		});

		render({ type: 'div' }, parent);

		expect(contentAtRender).toBe('');
		expect(parent.textContent).toBe('');
	});

	it('does not clear the parent when _children is already set', () => {
		const parent = { textContent: 'keep me', _children: {} };

		render({ type: 'div' }, parent);

		expect(parent.textContent).toBe('keep me');
	});

	it('clears the parent when _children is undefined or null', () => {
		const p1 = { textContent: 'a', _children: undefined };
		const p2 = { textContent: 'b', _children: null };

		render({}, p1);
		render({}, p2);

		expect(p1.textContent).toBe('');
		expect(p2.textContent).toBe('');
	});

	it('delegates to preact render with vnode and parent only', () => {
		const parent = { textContent: '' };
		const vnode = { type: 'span' };
		const cb = vi.fn();

		render(vnode, parent, cb);

		expect(renderMock).toHaveBeenCalledTimes(1);
		expect(renderMock.mock.calls[0]).toEqual([vnode, parent]);
		expect(renderMock.mock.calls[0][0]).toBe(vnode);
		expect(renderMock.mock.calls[0][1]).toBe(parent);
	});

	it('invokes the callback after rendering', () => {
		const parent = { textContent: '' };
		const order = [];
		renderMock.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));

		render({}, parent, cb);

		expect(cb).toHaveBeenCalledTimes(1);
		expect(cb).toHaveBeenCalledWith();
		expect(order).toEqual(['render', 'callback']);
	});

	it('ignores a callback that is not a function', () => {
		const parent = { textContent: '' };
		expect(() => render({}, parent, 'nope')).not.toThrow();
		expect(() => render({}, parent, 42)).not.toThrow();
		expect(() => render({}, parent, null)).not.toThrow();
		expect(renderMock).toHaveBeenCalledTimes(3);
	});

	it('returns the component instance of the vnode', () => {
		const parent = { textContent: '' };
		const instance = { isInstance: true };
		const vnode = { _component: instance };

		expect(render(vnode, parent)).toBe(instance);
	});

	it('returns the vnode _component as set during rendering', () => {
		const parent = { textContent: '' };
		const vnode = {};
		const instance = {};
		renderMock.mockImplementation(v => {
			v._component = instance;
		});

		expect(render(vnode, parent)).toBe(instance);
	});

	it('returns undefined when vnode has no _component', () => {
		const parent = { textContent: '' };
		expect(render({}, parent)).toBeUndefined();
	});

	it('returns null when vnode is falsy', () => {
		const parent = { textContent: 'x' };
		expect(render(null, parent)).toBeNull();
		expect(render(undefined, parent)).toBeNull();
		expect(render(false, parent)).toBeNull();
	});

	it('still renders and calls callback with a falsy vnode', () => {
		const parent = { textContent: 'x' };
		const cb = vi.fn();

		render(null, parent, cb);

		expect(renderMock).toHaveBeenCalledWith(null, parent);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(parent.textContent).toBe('');
	});
});
