import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import options from '../src/options.js';

function makeVNode(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('copies props from the original vnode and preserves type, key and ref', () => {
		const ref = () => {};
		const vnode = makeVNode('div', { id: 'a', title: 't' }, 'k1', ref);
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { id: 'a' }, undefined, undefined);
		cloneElement(vnode, { id: 'b', extra: 1 }, 'child');
		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
	});

	it('handles undefined props argument', () => {
		const vnode = makeVNode('span', { a: 1 });
		const clone = cloneElement(vnode, undefined);
		expect(clone.props).toEqual({ a: 1 });
	});

	it('overrides key from props and does not put it in props', () => {
		const vnode = makeVNode('div', { id: 'a' }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('overrides ref for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('ignores a new ref for function component types (keeps original ref, drops from props)', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props).not.toHaveProperty('ref');
		expect(clone.type).toBe(Comp);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('orig');
	});

	it('sets a single children argument as is', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets multiple children arguments as an array', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('an explicit undefined children argument overrides existing children', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('invokes options.vnode with the new vnode', () => {
		const hook = vi.fn();
		options.vnode = hook;
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode);
		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});
});
