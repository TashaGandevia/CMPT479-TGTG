import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('copies the type and props of the original vnode', () => {
		const vnode = makeVNode('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 'b' });
	});

	it('returns a new vnode and new props object without mutating the original', () => {
		const vnode = makeVNode('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ id: 'a' });
		expect(clone.props).toEqual({ id: 'b', extra: 1 });
	});

	it('overrides existing props and adds new ones', () => {
		const vnode = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('preserves key and ref of the original when not overridden', () => {
		const vnode = makeVNode('div', {}, 'k1', 'r1');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe('r1');
	});

	it('uses key from props and does not put it in the props', () => {
		const vnode = makeVNode('div', { id: 'a' }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for DOM (non-function) types and does not put it in props', () => {
		const vnode = makeVNode('div', {}, undefined, 'oldRef');
		const newRef = () => {};
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		function Comp() {}
		const vnode = makeVNode(Comp, { a: 1 }, undefined, 'oldRef');
		const clone = cloneElement(vnode, { ref: 'newRef' });
		expect(clone.props.ref).toBe('newRef');
		expect(clone.ref).toBe('oldRef');
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets an array of children when multiple children arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array as-is when given as a single children argument', () => {
		const vnode = makeVNode('div', {});
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, null, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('overrides children from props with the explicit children argument', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(clone.props.children).toBe('explicit');
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('handles undefined or null props', () => {
		const vnode = makeVNode('div', { id: 'a' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'a' });
		expect(cloneElement(vnode, null).props).toEqual({ id: 'a' });
	});
});
