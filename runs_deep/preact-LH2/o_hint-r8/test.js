import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves type, props, key and ref when no overrides are given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', { id: 'a', title: 't' }, 'k1', ref);
		const clone = cloneElement(vnode);

		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('returns a new vnode with a new props object and does not mutate the original', () => {
		const vnode = makeVNode('div', { id: 'a' }, 'k', null);
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ id: 'a' });
		expect(clone.props).toEqual({ id: 'b', extra: 1 });
	});

	it('works when props argument is undefined or null', () => {
		const vnode = makeVNode('span', { a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('uses key from props and does not copy it into props', () => {
		const vnode = makeVNode('div', { a: 1 }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).toEqual({ a: 1 });
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: undefined }).key).toBe('old');
	});

	it('uses ref from props for DOM (string-type) vnodes and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', { a: 1 }, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
		expect(clone.props).toEqual({ a: 1 });
	});

	it('keeps original ref for DOM vnodes when no ref is passed', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function-type vnodes', () => {
		function Comp() {}
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.type).toBe(Comp);
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(oldRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const child = { type: 'span', props: {} };
		const clone = cloneElement(vnode, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('does not wrap a single array child', () => {
		const vnode = makeVNode('div', {});
		const arr = ['a', 'b'];
		expect(cloneElement(vnode, null, arr).props.children).toBe(arr);
	});

	it('sets children to an array when multiple children arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicit children argument overrides children in props', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'explicit');

		expect(clone.props.children).toBe('explicit');
	});

	it('uses children from props when no children arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('explicitly passing undefined as children overrides existing children', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});
});
