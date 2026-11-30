import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' });
		const result = cloneElement(vnode);

		expect(result).not.toBe(vnode);
		expect(result.type).toBe('div');
		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ id: 'a', title: 't' });
	});

	it('overrides and adds props without mutating the original vnode', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' });
		const result = cloneElement(vnode, { id: 'b', className: 'c' });

		expect(result.props.id).toBe('b');
		expect(result.props.title).toBe('t');
		expect(result.props.className).toBe('c');
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('preserves the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'k1', ref);
		const result = cloneElement(vnode, { id: 'x' });

		expect(result.key).toBe('k1');
		expect(result.ref).toBe(ref);
	});

	it('overrides the key when provided in props and does not put it in props', () => {
		const vnode = makeVNode('div', { id: 'a' }, 'k1');
		const result = cloneElement(vnode, { key: 'k2' });

		expect(result.key).toBe('k2');
		expect(result.props.key).toBeUndefined();
	});

	it('overrides the ref for DOM element vnodes', () => {
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
	});

	it('keeps the original key for function-type vnodes when key not provided', () => {
		function Comp() {}
		const vnode = makeVNode(Comp, { a: 1 }, 'ck');
		const result = cloneElement(vnode, { a: 2 });

		expect(result.type).toBe(Comp);
		expect(result.key).toBe('ck');
		expect(result.props.a).toBe(2);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, { id: 'x' });

		expect(result.props.children).toBe('old');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, {}, 'new');

		expect(result.props.children).toBe('new');
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');

		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children with undefined when third argument is explicitly undefined', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, {}, undefined);

		expect(result.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {});
		const result = cloneElement(vnode, { children: 'from-props' }, 'from-arg');

		expect(result.props.children).toBe('from-arg');
	});

	it('works when props is null or undefined', () => {
		const vnode = makeVNode('span', { id: 'q' });

		expect(cloneElement(vnode, null).props).toEqual({ id: 'q' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'q' });
	});
});
