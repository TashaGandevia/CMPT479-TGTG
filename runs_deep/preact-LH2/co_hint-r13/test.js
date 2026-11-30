import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { options } from '../src/options.js';

function makeVNode(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('copies type and props into a new vnode', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' }, 'k1', null);
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(null);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' }, undefined, null);
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('handles undefined and null props', () => {
		const vnode = makeVNode('span', { a: 1 }, undefined, null);
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'old', null);
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('keeps the original key when none is given', () => {
		const vnode = makeVNode('div', {}, 'old', null);
		expect(cloneElement(vnode, { id: 'x' }).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old', null);
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for DOM element types and removes it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('keeps the original ref when no ref is provided', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		expect(cloneElement(vnode, { id: 'x' }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		function Comp() {}
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(oldRef);
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' }, undefined, null);
		expect(cloneElement(vnode, { id: 'x' }).props.children).toBe('hello');
	});

	it('sets a single children value when three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'hello' }, undefined, null);
		const clone = cloneElement(vnode, {}, 'world');
		expect(clone.props.children).toBe('world');
	});

	it('overrides children with undefined when explicitly passed as the third argument', () => {
		const vnode = makeVNode('div', { children: 'hello' }, undefined, null);
		const clone = cloneElement(vnode, {}, undefined);
		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('does not wrap a single children array', () => {
		const vnode = makeVNode('div', {}, undefined, null);
		const kids = ['a', 'b'];
		expect(cloneElement(vnode, {}, kids).props.children).toBe(kids);
	});

	it('collects multiple children into an array', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, null);
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {}, undefined, null);
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('calls options.vnode with the newly created vnode', () => {
		const hook = vi.fn();
		options.vnode = hook;
		const vnode = makeVNode('div', { a: 1 }, undefined, null);
		const clone = cloneElement(vnode, { b: 2 });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('gives each clone a distinct identity', () => {
		const vnode = makeVNode('div', {}, undefined, null);
		const a = cloneElement(vnode);
		const b = cloneElement(vnode);
		expect(a).not.toBe(b);
	});
});
