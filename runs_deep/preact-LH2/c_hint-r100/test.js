import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

vi.mock('../src/create-element.js', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	}))
}));

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('calls createVNode with type, copied props, key, ref and null original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		const [type, props, key, ref, original] = createVNode.mock.calls[0];
		expect(type).toBe('div');
		expect(props).toEqual({ a: 1 });
		expect(key).toBe('k');
		expect(ref).toBe('r');
		expect(original).toBeNull();
		expect(result).toEqual({
			type: 'div',
			props: { a: 1 },
			key: 'k',
			ref: 'r',
			original: null
		});
	});

	it('does not mutate the original vnode props and creates a new props object', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		cloneElement(vnode, { a: 2, b: 3 });

		expect(vnode.props).toEqual({ a: 1 });
		expect(createVNode.mock.calls[0][1]).not.toBe(vnode.props);
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'div', props: { a: 1, c: 5 } };
		cloneElement(vnode, { a: 2, b: 3 });

		expect(createVNode.mock.calls[0][1]).toEqual({ a: 2, b: 3, c: 5 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: 'new' });

		const [, props, key] = createVNode.mock.calls[0];
		expect(key).toBe('new');
		expect(props).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: 0 });

		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('uses ref from props for non-function types and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		const newRef = () => {};
		cloneElement(vnode, { ref: newRef });

		const [, props, , ref] = createVNode.mock.calls[0];
		expect(ref).toBe(newRef);
		expect(props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => {};
		const vnode = { type: Comp, props: {}, ref: 'oldRef' };
		cloneElement(vnode, { ref: 'newRef' });

		const [, props, , ref] = createVNode.mock.calls[0];
		expect(ref).toBe('oldRef');
		expect(props.ref).toBe('newRef');
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		cloneElement(vnode, { a: 1 });

		expect(createVNode.mock.calls[0][1].children).toBe('old');
	});

	it('sets a single child as-is', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		cloneElement(vnode, null, 'new');

		expect(createVNode.mock.calls[0][1].children).toBe('new');
	});

	it('sets multiple children as an array', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		cloneElement(vnode, null, 'a', 'b', 'c');

		expect(createVNode.mock.calls[0][1].children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children with undefined when explicitly passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		cloneElement(vnode, {}, undefined);

		expect(createVNode.mock.calls[0][1].children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(createVNode.mock.calls[0][1].children).toBe('fromArg');
	});

	it('works with undefined props argument', () => {
		const vnode = { type: 'span', props: { x: 1 } };
		expect(() => cloneElement(vnode, undefined)).not.toThrow();
		expect(createVNode.mock.calls[0][1]).toEqual({ x: 1 });
	});
});
