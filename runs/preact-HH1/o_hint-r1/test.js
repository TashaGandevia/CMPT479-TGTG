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

	it('clears existing content when parent has no _children (null)', () => {
		const parent = { textContent: 'old content', _children: null };
		let contentDuringRender;
		preactRender.mockImplementation((v, p) => {
			contentDuringRender = p.textContent;
		});

		render({ type: 'div' }, parent);

		expect(contentDuringRender).toBe('');
		expect(parent.textContent).toBe('');
	});

	it('clears existing content when _children is undefined', () => {
		const parent = { textContent: 'old content' };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('');
	});

	it('does not clear content when parent already has _children', () => {
		const parent = { textContent: 'keep me', _children: [] };
		render({ type: 'div' }, parent);
		expect(parent.textContent).toBe('keep me');
	});

	it('delegates to preact render with vnode and parent', () => {
		const parent = { textContent: '', _children: null };
		const vnode = { type: 'div' };
		render(vnode, parent);
		expect(preactRender).toHaveBeenCalledTimes(1);
		expect(preactRender).toHaveBeenCalledWith(vnode, parent);
	});

	it('calls the callback after rendering', () => {
		const parent = { textContent: '', _children: null };
		const order = [];
		preactRender.mockImplementation(() => order.push('render'));
		const cb = vi.fn(() => order.push('callback'));

		render({ type: 'div' }, parent, cb);

		expect(cb).toHaveBeenCalledTimes(1);
		expect(order).toEqual(['render', 'callback']);
	});

	it('does not throw when callback is not a function', () => {
		const parent = { textContent: '', _children: null };
		expect(() => render({ type: 'div' }, parent, 'nope')).not.toThrow();
		expect(() => render({ type: 'div' }, parent, 42)).not.toThrow();
		expect(() => render({ type: 'div' }, parent, null)).not.toThrow();
	});

	it('returns the vnode _component', () => {
		const parent = { textContent: '', _children: null };
		const component = { isComponent: true };
		const vnode = { type: 'div', _component: component };
		expect(render(vnode, parent)).toBe(component);
	});

	it('returns undefined when vnode has no _component', () => {
		const parent = { textContent: '', _children: null };
		expect(render({ type: 'div' }, parent)).toBeUndefined();
	});

	it('returns null when vnode is falsy', () => {
		const parent = { textContent: 'x', _children: null };
		expect(render(null, parent)).toBeNull();
		expect(render(undefined, parent)).toBeNull();
	});

	it('still clears content and calls callback when vnode is null', () => {
		const parent = { textContent: 'x', _children: null };
		const cb = vi.fn();
		render(null, parent, cb);
		expect(parent.textContent).toBe('');
		expect(preactRender).toHaveBeenCalledWith(null, parent);
		expect(cb).toHaveBeenCalledTimes(1);
	});
});
