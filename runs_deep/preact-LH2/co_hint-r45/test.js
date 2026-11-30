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

	it('copies type, props, key and ref from the original vnode', () => {
		const ref = () => {};
		const vnode = makeVNode('div', { id: 'a', class: 'b' }, 'k1', ref);
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', class: 'b' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('returns a new vnode and a new props object without mutating the original', () => {
		const vnode = makeVNode('div', { id: 'a' }, undefined, undefined);
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ id: 'a' });
		expect(clone.props).toEqual({ id: 'b', extra: 1 });
	});

	it('overrides and adds props', () => {
		const vnode = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('works when props argument is undefined or null', () => {
		const vnode = makeVNode('span', { a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = makeVNode('div', { a: 1 }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props).toEqual({ a: 1 });
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: undefined }).key).toBe('old');
	});

	it('uses ref from props for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref when no new ref is given', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(oldRef);
	});

	it('does not touch children when only vnode and props are given', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('orig');
	});

	it('sets a single child as-is when three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const child = { type: 'b' };
		const clone = cloneElement(vnode, {}, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, undefined);
		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to an array of one element when passing 4 args with one extra', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, {}, 'a', 'b');
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('explicit children arguments override children in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(clone.props.children).toBe('explicit');
	});

	it('invokes the options.vnode hook for the cloned vnode', () => {
		const hook = vi.fn();
		options.vnode = hook;
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode);
		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('allows the options.vnode hook to see the normalized props', () => {
		let seen;
		options.vnode = v => {
			seen = v.props;
		};
		const vnode = makeVNode('div', { a: 1 });
		cloneElement(vnode, { b: 2 });
		expect(seen).toEqual({ a: 1, b: 2 });
	});
});
