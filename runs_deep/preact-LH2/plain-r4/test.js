import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves type, props, key and ref when nothing is overridden', () => {
		const ref = () => {};
		const vnode = makeVNode('div', { id: 'a', className: 'b' }, 'k1', ref);
		const clone = cloneElement(vnode);

		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('returns a new vnode with a new props object and does not mutate the original', () => {
		const vnode = makeVNode('div', { id: 'a' }, 'k', null);
		const clone = cloneElement(vnode, { id: 'b', title: 't' });

		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ id: 'a' });
		expect(clone.props).toEqual({ id: 'b', title: 't' });
	});

	it('merges new props and overrides existing ones', () => {
		const vnode = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('works when props is undefined or null', () => {
		const vnode = makeVNode('div', { a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('overrides the key and does not place it into props', () => {
		const vnode = makeVNode('div', { a: 1 }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).toEqual({ a: 1 });
		expect('key' in clone.props).toBe(false);
	});

	it('keeps the original key when the provided key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: undefined }).key).toBe('old');
	});

	it('overrides the ref for DOM element types and does not place it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', { a: 1 }, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref when no ref is provided', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, null, oldRef);
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('treats ref as a regular prop when the vnode type is a function', () => {
		function Comp() {}
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(oldRef);
		expect(clone.type).toBe(Comp);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const child = makeVNode('span', {});
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('does not wrap a single array child in another array', () => {
		const vnode = makeVNode('div', {});
		const kids = ['a', 'b'];
		const clone = cloneElement(vnode, null, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('sets children to an array when multiple children arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('does not mutate the original vnode children', () => {
		const vnode = makeVNode('div', { children: 'old' });
		cloneElement(vnode, null, 'x', 'y');
		expect(vnode.props.children).toBe('old');
	});
});
