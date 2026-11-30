import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('copies the type and props of the original vnode', () => {
		const vnode = makeVNode('div', { a: 1, b: 'two' }, undefined, undefined);
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 'two' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('works when props argument is undefined or null', () => {
		const vnode = makeVNode('span', { a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('does not put key into props, and uses it as the vnode key', () => {
		const vnode = makeVNode('div', { a: 1 }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('keeps original key when no key is provided', () => {
		const vnode = makeVNode('div', {}, 'orig');
		expect(cloneElement(vnode, { a: 1 }).key).toBe('orig');
	});

	it('falls back to original key when the provided key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('orig');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('keeps original ref when no ref is provided', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(oldRef);
	});

	it('preserves original children when no children argument is given', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is given', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const child = { type: 'b', props: {} };
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when multiple children are given', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with children arguments', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children arguments are given', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('creates a fresh vnode object each time', () => {
		const vnode = makeVNode('div', { a: 1 });
		const c1 = cloneElement(vnode);
		const c2 = cloneElement(vnode);
		expect(c1).not.toBe(c2);
		expect(c1.props).not.toBe(c2.props);
	});

	it('invokes nothing unexpected and is usable with vi spies on props', () => {
		const fn = vi.fn();
		const vnode = makeVNode('button', { onClick: fn });
		const clone = cloneElement(vnode, { disabled: true });
		expect(clone.props.onClick).toBe(fn);
		expect(clone.props.disabled).toBe(true);
		expect(fn).not.toHaveBeenCalled();
	});
});
