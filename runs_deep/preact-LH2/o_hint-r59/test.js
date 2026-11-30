import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props = {}, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('preserves type, props, key and ref when no overrides are given', () => {
		const vnode = makeVNode('div', { a: 1, b: 'two' }, 'k1', 'r1');
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 'two' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe('r1');
	});

	it('returns a new vnode and a new props object without mutating the original', () => {
		const vnode = makeVNode('div', { a: 1 }, 'k', null);
		const clone = cloneElement(vnode, { a: 2, c: 3 });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(clone.props).toEqual({ a: 2, c: 3 });
	});

	it('handles null and undefined props', () => {
		const vnode = makeVNode('span', { x: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ x: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ x: 1 });
	});

	it('uses key from props and does not copy it into props', () => {
		const vnode = makeVNode('div', { a: 1 }, 'old');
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

	it('uses ref from props for non-function types and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref when no new ref is given', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, null, oldRef);
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		function Comp() {}
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
		expect(clone.type).toBe(Comp);
	});

	it('leaves existing children untouched when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('passes an array child through unchanged with three arguments', () => {
		const vnode = makeVNode('div', {});
		const kids = ['a', 'b'];
		const clone = cloneElement(vnode, null, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('collects multiple children into an array when more than three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with the children argument', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('sets children to undefined when explicitly passed as undefined third argument', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('keeps children from props when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'propChildren' });
		expect(clone.props.children).toBe('propChildren');
	});
});
