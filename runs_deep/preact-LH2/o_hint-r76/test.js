import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props = {}, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('preserves type, props, key and ref when no overrides are given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', { id: 'a', className: 'b' }, 'k1', ref);
		const result = cloneElement(vnode);

		expect(result.type).toBe('div');
		expect(result.props).toEqual({ id: 'a', className: 'b' });
		expect(result.key).toBe('k1');
		expect(result.ref).toBe(ref);
	});

	it('returns a new vnode and a new props object, without mutating the original', () => {
		const vnode = makeVNode('div', { id: 'a' });
		const result = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(result).not.toBe(vnode);
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ id: 'a' });
		expect(result.props).toEqual({ id: 'b', extra: 1 });
	});

	it('overrides existing props and adds new ones', () => {
		const vnode = makeVNode('span', { a: 1, b: 2 });
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('works when props argument is undefined or null', () => {
		const vnode = makeVNode('div', { a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it into the props object', () => {
		const vnode = makeVNode('div', { a: 1 }, 'old');
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).toEqual({ a: 1 });
		expect('key' in result.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: undefined }).key).toBe('old');
	});

	it('uses ref from props for non-function types and does not put it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', { a: 1 }, undefined, oldRef);
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
		expect(result.props).toEqual({ a: 1 });
	});

	it('keeps the original ref when no new ref is given', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('does not override ref for function (component) types; ref goes into props instead', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, { a: 1 }, undefined, oldRef);
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.type).toBe(Comp);
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('still applies key override for function types', () => {
		const Comp = () => null;
		const vnode = makeVNode(Comp, {}, 'a');
		expect(cloneElement(vnode, { key: 'b' }).key).toBe('b');
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		const result = cloneElement(vnode, { id: 'x' });

		expect(result.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, {}, 'new');

		expect(result.props.children).toBe('new');
	});

	it('passes an array as-is when it is the only children argument', () => {
		const vnode = makeVNode('div', {});
		const arr = ['a', 'b'];
		const result = cloneElement(vnode, {}, arr);

		expect(result.props.children).toBe(arr);
	});

	it('sets children to an array when multiple children arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');

		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as third argument', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, {}, undefined);

		expect(result.props.children).toBeUndefined();
	});

	it('children argument overrides children given in props', () => {
		const vnode = makeVNode('div', {});
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(result.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const result = cloneElement(vnode, { children: 'fromProps' });

		expect(result.props.children).toBe('fromProps');
	});
});
