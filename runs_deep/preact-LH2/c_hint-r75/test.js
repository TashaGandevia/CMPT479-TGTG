import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element.js', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	}))
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies the props of the original vnode and merges new props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('does not mutate the original vnode props or the passed props', () => {
		const vnodeProps = { a: 1 };
		const newProps = { b: 2 };
		const vnode = { type: 'div', props: vnodeProps, key: null, ref: null };
		const result = cloneElement(vnode, newProps);

		expect(vnodeProps).toEqual({ a: 1 });
		expect(newProps).toEqual({ b: 2 });
		expect(result.props).not.toBe(vnodeProps);
	});

	it('handles undefined props argument', () => {
		const vnode = { type: 'span', props: { a: 1 }, key: 'x', ref: 'r' };
		const result = cloneElement(vnode);

		expect(result.props).toEqual({ a: 1 });
		expect(result.key).toBe('x');
		expect(result.ref).toBe('r');
	});

	it('passes null as the original argument to createVNode', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode, {});

		expect(createVNode.mock.calls[0][4]).toBe(null);
	});

	it('uses the key from props and does not copy it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the vnode key when no key is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('falls back to the vnode key when the provided key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses the ref from props for non-function types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the vnode ref when no ref is provided', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('treats ref as a regular prop for function (component) types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.props.ref).toBe(newRef);
		expect(result.ref).toBe(oldRef);
		expect(result.type).toBe(Comp);
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, { a: 1 });

		expect(result.props.children).toBe('orig');
	});

	it('sets a single child directly when three arguments are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const child = { type: 'b' };
		const result = cloneElement(vnode, {}, child);

		expect(result.props.children).toBe(child);
	});

	it('overrides children prop from props with the explicit children argument', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');

		expect(result.props.children).toBe('explicit');
	});

	it('sets children to undefined when third argument is explicitly undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, undefined);

		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('collects multiple children into an array', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');

		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes type, props, key and ref to createVNode in order', () => {
		const ref = () => {};
		const vnode = { type: 'p', props: { x: 1 }, key: 'k', ref };
		cloneElement(vnode, { y: 2 });

		expect(createVNode).toHaveBeenCalledWith(
			'p',
			{ x: 1, y: 2 },
			'k',
			ref,
			null
		);
	});

	it('returns whatever createVNode returns', () => {
		const sentinel = { sentinel: true };
		createVNode.mockReturnValueOnce(sentinel);
		const vnode = { type: 'div', props: {}, key: null, ref: null };

		expect(cloneElement(vnode, {})).toBe(sentinel);
	});
});
