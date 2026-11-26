import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('copies the type and props of the original vnode', () => {
		const vnode = makeVNode('div', { id: 'a', title: 'b' }, 'k', null);
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 'b' });
		expect(clone.key).toBe('k');
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a' });
		expect(clone.props).not.toBe(vnode.props);
		expect(clone).not.toBe(vnode);
	});

	it('overrides and adds props', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = makeVNode('div', { id: 'a' }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: undefined }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('uses ref from props for DOM element types and not in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref when none is provided', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, null, oldRef);
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
		expect(cloneElement(vnode).ref).toBe(oldRef);
	});

	it('treats ref as a regular prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const vnode = makeVNode(Comp, {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('orig');
	});

	it('sets a single children argument as-is', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const child = { type: 'span', props: {} };
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('collects multiple children into an array', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('works with undefined props object', () => {
		const vnode = makeVNode('p', { a: 1 });
		const clone = cloneElement(vnode, undefined, 'text');
		expect(clone.props).toEqual({ a: 1, children: 'text' });
	});
});
