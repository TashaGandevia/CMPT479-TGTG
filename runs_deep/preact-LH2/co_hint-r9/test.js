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

	it('copies type and props into a new vnode', () => {
		const vnode = makeVNode('div', { id: 'a', className: 'b' }, 'k', undefined);
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
		expect(clone.key).toBe('k');
	});

	it('does not mutate the original vnode props', () => {
		const props = { id: 'a' };
		const vnode = makeVNode('div', props, undefined, undefined);
		const clone = cloneElement(vnode, { id: 'b', title: 't' });
		expect(props).toEqual({ id: 'a' });
		expect(clone.props).not.toBe(props);
		expect(clone.props).toEqual({ id: 'b', title: 't' });
	});

	it('overrides and adds props', () => {
		const vnode = makeVNode('span', { a: 1, b: 2 }, undefined, undefined);
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('handles missing props argument', () => {
		const vnode = makeVNode('span', { a: 1 }, undefined, undefined);
		expect(cloneElement(vnode).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it into props', () => {
		const vnode = makeVNode('div', {}, 'old', undefined);
		const clone = cloneElement(vnode, { key: 'new', id: 'x' });
		expect(clone.key).toBe('new');
		expect(clone.props).toEqual({ id: 'x' });
		expect('key' in clone.props).toBe(false);
	});

	it('keeps the original key when no key is given', () => {
		const vnode = makeVNode('div', {}, 'old', undefined);
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old', undefined);
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('uses ref from props for DOM element types and not in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref when no ref is given', () => {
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
		expect(clone.type).toBe(Comp);
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(oldRef);
	});

	it('leaves existing children untouched when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' }, undefined, undefined);
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, {}, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets children to undefined when explicitly passed as the third argument', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, {}, undefined);
		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('calls options.vnode hook for the new vnode', () => {
		const hook = vi.fn();
		options.vnode = hook;
		const vnode = makeVNode('div', { a: 1 }, undefined, undefined);
		const clone = cloneElement(vnode, { b: 2 });
		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('returns distinct vnodes on each call', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const a = cloneElement(vnode);
		const b = cloneElement(vnode);
		expect(a).not.toBe(b);
		expect(a.props).not.toBe(b.props);
	});
});
