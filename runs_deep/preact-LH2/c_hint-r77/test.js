import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element.js', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	})),
	createElement: vi.fn(),
	Fragment: function Fragment() {},
	createRef: vi.fn()
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';
import { NULL } from '../src/constants.js';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies the props of the original vnode and passes type through', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('does not mutate the original vnode props or the passed props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: undefined, ref: undefined };
		const props = { b: 2 };
		cloneElement(vnode, props);

		expect(vnode.props).toEqual({ a: 1 });
		expect(props).toEqual({ b: 2 });
	});

	it('passes NULL as the original argument', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		const result = cloneElement(vnode);

		expect(result.original).toBe(NULL);
	});

	it('uses key from props and removes it from props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: undefined };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the vnode key when no key is provided', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: undefined };
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode).key).toBe('old');
	});

	it('falls back to the vnode key when provided key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: undefined };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: undefined, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('falls back to the vnode ref when no ref is provided', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: undefined, ref: oldRef };

		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const vnode = { type: Comp, props: {}, key: undefined, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.props.ref).toBe(newRef);
		expect(result.ref).toBe(oldRef);
	});

	it('keeps existing children when no children argument is given', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: undefined, ref: undefined };

		expect(cloneElement(vnode).props.children).toBe('old');
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('old');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, {}, 'new');

		expect(result.props.children).toBe('new');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, {}, undefined);

		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets an array of children when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');

		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(result.props.children).toBe('fromArg');
	});

	it('uses children from props when no children arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, { children: 'fromProps' });

		expect(result.props.children).toBe('fromProps');
	});

	it('handles null/undefined props argument', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: undefined };

		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});
});
