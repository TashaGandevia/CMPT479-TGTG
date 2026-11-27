import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props = {}, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('copies type, props, key and ref from the original vnode', () => {
		const ref = () => {};
		const vnode = makeVNode('div', { id: 'a', className: 'x' }, 'k1', ref);
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'x' });
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { id: 'a' });
		cloneElement(vnode, { id: 'b', extra: 1 }, 'child');
		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
	});

	it('uses key from props and does not place it in props', () => {
		const vnode = makeVNode('div', {}, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('uses ref from props for DOM element types and does not place it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps original ref when no new ref is provided', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		expect(cloneElement(vnode, { id: 'x' }).ref).toBe(oldRef);
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		expect(cloneElement(vnode).props.children).toBe('orig');
		expect(cloneElement(vnode, { id: 1 }).props.children).toBe('orig');
	});

	it('sets a single child directly when exactly three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const child = { type: 'span', props: {} };
		expect(cloneElement(vnode, null, child).props.children).toBe(child);
	});

	it('allows an array passed as the single children argument', () => {
		const vnode = makeVNode('div', {});
		const arr = ['a', 'b'];
		expect(cloneElement(vnode, null, arr).props.children).toBe(arr);
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('children argument takes precedence over props.children', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('handles undefined/null props', () => {
		const vnode = makeVNode('div', { id: 'a' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'a' });
		expect(cloneElement(vnode, null).props).toEqual({ id: 'a' });
	});

	it('produces a new vnode each time', () => {
		const vnode = makeVNode('div', {});
		const a = cloneElement(vnode);
		const b = cloneElement(vnode);
		expect(a).not.toBe(b);
	});
});
