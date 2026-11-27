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

	it('copies props from the original vnode', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.key).toBe('k');
	});

	it('does not mutate the original props and returns a new props object', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		const result = cloneElement(vnode, { a: 2, c: 3 });
		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).toEqual({ a: 2, c: 3 });
		expect(result.props).not.toBe(vnode.props);
	});

	it('passes null as the original vnode argument', () => {
		cloneElement({ type: 'div', props: {} }, {});
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(createVNode.mock.calls[0][4]).toBeNull();
	});

	it('uses key from props and does not copy it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('uses ref from props for non-function types and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the original ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: function Comp() {}, props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'hello' } };
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const child = { type: 'span' };
		expect(cloneElement(vnode, null, child).props.children).toBe(child);
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children with undefined when children arg is explicitly undefined', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, null, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('handles undefined props argument', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'x' };
		const result = cloneElement(vnode, undefined);
		expect(result.props).toEqual({ a: 1 });
		expect(result.key).toBe('x');
	});

	it('calls createVNode with the computed arguments', () => {
		const vnode = { type: 'p', props: { a: 1 }, key: 'k1', ref: null };
		cloneElement(vnode, { b: 2, key: 'k2' });
		const [type, props, key, ref] = createVNode.mock.calls[0];
		expect(type).toBe('p');
		expect(props).toEqual({ a: 1, b: 2 });
		expect(key).toBe('k2');
		expect(ref).toBeNull();
	});
});
