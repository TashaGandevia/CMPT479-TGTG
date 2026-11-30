import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const vnode = makeVNode('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });

		expect(clone.props).toEqual({ id: 'z', title: 't', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('handles null and undefined props', () => {
		const vnode = makeVNode('span', { a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('keeps the original key when none is provided', () => {
		const vnode = makeVNode('div', {}, 'orig');
		expect(cloneElement(vnode, {}).key).toBe('orig');
	});

	it('overrides the key and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'orig');
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('orig');
		expect(cloneElement(vnode, { key: '' }).key).toBe('orig');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = vi.fn();
		const vnode = makeVNode('div', {}, undefined, ref);
		expect(cloneElement(vnode, {}).ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and does not put it in props', () => {
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		function Comp() {}
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(oldRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		expect(cloneElement(vnode, { id: 'x' }).props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with the children arguments', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});
});
