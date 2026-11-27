import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	}))
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('returns the result of createVNode', () => {
		const vnode = { type: 'div', props: {}, key: 'a', ref: null };
		const result = cloneElement(vnode, {});
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result).toBe(createVNode.mock.results[0].value);
	});

	it('copies the vnode type and props, passing null as original', () => {
		const vnode = { type: 'span', props: { a: 1, b: 2 }, key: undefined, ref: undefined };
		const result = cloneElement(vnode);
		expect(result.type).toBe('span');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.original).toBeNull();
	});

	it('does not mutate the original vnode props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 2, c: 3 });
		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).not.toBe(vnode.props);
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 20, c: 30 });
		expect(result.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('handles undefined and null props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('does not put key into props and uses it as the vnode key', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new', x: 1 });
		expect(result.key).toBe('new');
		expect(result.props).toEqual({ x: 1 });
		expect('key' in result.props).toBe(false);
	});

	it('falls back to the vnode key when no key is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('falls back to the vnode key when the given key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses the ref from props for non-function types and removes it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
	});

	it('keeps the vnode ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('treats ref as a regular prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('leaves existing children untouched when no children arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'hello' }, key: null, ref: null };
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'new');
		expect(result.props.children).toBe('new');
	});

	it('passes an array child through as-is with three arguments', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const kids = ['a', 'b'];
		expect(cloneElement(vnode, {}, kids).props.children).toBe(kids);
	});

	it('sets children to undefined when explicitly passed as third argument', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, {}, undefined);
		expect('children' in result.props).toBe(true);
		expect(result.props.children).toBeUndefined();
	});

	it('collects multiple children into an array', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children arguments override a children prop', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'prop' }, 'arg');
		expect(result.props.children).toBe('arg');
	});

	it('keeps a children prop when no children arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'prop' });
		expect(result.props.children).toBe('prop');
	});
});
