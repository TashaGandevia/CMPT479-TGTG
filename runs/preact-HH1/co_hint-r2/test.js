import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('preact', async importOriginal => {
	const actual = await importOriginal();
	return {
		...actual,
		render: vi.fn(),
		hydrate: vi.fn()
	};
});

import { render as preactRender } from 'preact';
import { render } from '../compat/src/render.js';

describe('compat render', () => {
	beforeEach(() => {
		preactRender.mockReset();
	});

	it('clears existing content when parent has no _children (undefined)', () => {
		const parent = { textContent: 'existing' };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('clears existing content when parent._children is null', () => {
		const parent = { _children: null, textContent: 'existing' };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear content when parent._children is already set', () => {
		const parent = { _children: {}, textContent: 'existing' };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('existing');
	});

	it('clears content before delegating to preact render', () => {
		const parent = { textContent: 'existing' };
		let seen;
		preactRender.mockImplementation((v, p) => {
			seen = p.textContent;
		});
		render({ type: 'div' }, parent);
		expect(seen).toBe('');
	});

	it('calls preact render with vnode and parent only', () => {
		const parent = { _children: {}, textContent: '' };
		const vnode = { type: 'div' };
		render(vnode, parent, () => {});
		expect(preactRender).toHaveBeenCalledTimes(1);
		expect(preactRender.mock.calls[0]).toHaveLength(2);
		expect(preactRender.mock.calls[0][0]).toBe(vnode);
		expect(preactRender.mock.calls[0][1]).toBe(parent);
	});

	it('invokes callback after rendering', () => {
		const parent = { _children: {}, textContent: '' };
		const order = [];
		preactRender.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));
		render({ type: 'div' }, parent, cb);
		expect(cb).toHaveBeenCalledTimes(1);
		expect(cb).toHaveBeenCalledWith();
		expect(order).toEqual(['render', 'callback']);
	});

	it('ignores a non-function callback', () => {
		const parent = { _children: {}, textContent: '' };
		expect(() => render({ type: 'div' }, parent, 'nope')).not.toThrow();
		expect(() => render({ type: 'div' }, parent, 42)).not.toThrow();
		expect(() => render({ type: 'div' }, parent, {})).not.toThrow();
		expect(preactRender).toHaveBeenCalledTimes(3);
	});

	it('returns the vnode._component', () => {
		const parent = { _children: {}, textContent: '' };
		const component = { isComponent: true };
		const vnode = { type: 'div', _component: component };
		expect(render(vnode, parent)).toBe(component);
	});

	it('returns the _component as set during preact render', () => {
		const parent = { _children: {}, textContent: '' };
		const vnode = { type: 'div' };
		const component = { id: 1 };
		preactRender.mockImplementation(v => {
			v._component = component;
		});
		expect(render(vnode, parent)).toBe(component);
	});

	it('returns undefined _component as is when vnode has none', () => {
		const parent = { _children: {}, textContent: '' };
		expect(render({ type: 'div' }, parent)).toBeUndefined();
	});

	it('returns null and still renders when vnode is null', () => {
		const parent = { textContent: 'x' };
		const result = render(null, parent);
		expect(result).toBeNull();
		expect(preactRender).toHaveBeenCalledWith(null, parent);
		expect(parent.textContent).toBe('');
	});

	it('returns null when vnode is undefined', () => {
		const parent = { _children: {}, textContent: '' };
		expect(render(undefined, parent)).toBeNull();
	});

	it('still calls callback when vnode is null', () => {
		const parent = { _children: {}, textContent: '' };
		const cb = vi.fn();
		render(null, parent, cb);
		expect(cb).toHaveBeenCalledTimes(1);
	});
});
