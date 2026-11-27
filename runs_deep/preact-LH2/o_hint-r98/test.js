import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('keeps the type, key and ref of the original vnode', () => {
		const vnode = makeVNode('div', { a: 1 }, 'k', 'r');
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.key).toBe('k');
		expect(clone.ref).toBe('r');
		expect(clone.props).toEqual({ a: 1 });
	});

	it('returns a new vnode and a new props object', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges new props over the originals without mutating the original', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('handles undefined and null props', () => {
		const vnode = makeVNode('div', { a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('takes key from props and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('old');
	});

	it('takes ref from props for DOM element types and does not put it in props', () => {
		const vnode = makeVNode('div', {}, null, 'oldRef');
		const clone = cloneElement(vnode, { ref: 'newRef' });
		expect(clone.ref).toBe('newRef');
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const vnode = makeVNode(Comp, {}, null, 'oldRef');
		const clone = cloneElement(vnode, { ref: 'newRef' });
		expect(clone.ref).toBe('oldRef');
		expect(clone.props.ref).toBe('newRef');
	});

	it('keeps the original ref when no new ref is given', () => {
		const vnode = makeVNode('div', {}, null, 'oldRef');
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.ref).toBe('oldRef');
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		expect(cloneElement(vnode).props.children).toBe('hello');
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('hello');
	});

	it('sets a single child as-is when three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, {}, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('overrides children with undefined if the third argument is explicitly undefined', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, {}, undefined);
		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('collects multiple children into an array', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});
});
