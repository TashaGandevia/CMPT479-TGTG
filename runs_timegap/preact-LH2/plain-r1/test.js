import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies the original props', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' }, 'k', null);
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('works when props is undefined or null', () => {
		const vnode = makeVNode('span', { a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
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
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, null, ref);
		expect(cloneElement(vnode, {}).ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not override the ref for function (component) types; it becomes a prop', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		expect(cloneElement(vnode, { id: 'x' }).props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const child = { type: 'b', props: {} };
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets an array of children when more than one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children arguments override a children prop passed in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses the children prop from props when no children argument is given', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('explicitly passing undefined as children overrides existing children', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('returns a new vnode object with props, type, key and ref fields', () => {
		const vnode = makeVNode('p', { a: 1 }, 'k', null);
		const clone = cloneElement(vnode, { b: 2 });
		expect(clone).toHaveProperty('type', 'p');
		expect(clone).toHaveProperty('props');
		expect(clone).toHaveProperty('key', 'k');
		expect(clone).toHaveProperty('ref');
	});
});
