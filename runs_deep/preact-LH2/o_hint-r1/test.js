import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies props', () => {
		const vnode = makeVNode('div', { a: 1, b: 'two' }, undefined, undefined);
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 'two' });
	});

	it('returns a new vnode with a new props object and does not mutate the original', () => {
		const vnode = makeVNode('div', { a: 1 }, 'k', undefined);
		const clone = cloneElement(vnode, { a: 2, c: 3 });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(vnode.key).toBe('k');
		expect(clone.props).toEqual({ a: 2, c: 3 });
	});

	it('works when props argument is undefined or null', () => {
		const vnode = makeVNode('span', { x: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ x: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ x: 1 });
	});

	it('keeps the original key when none is given', () => {
		const vnode = makeVNode('div', {}, 'orig', undefined);
		expect(cloneElement(vnode, { a: 1 }).key).toBe('orig');
	});

	it('overrides the key with props.key and does not put key in props', () => {
		const vnode = makeVNode('div', {}, 'orig', undefined);
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when props.key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig', undefined);
		expect(cloneElement(vnode, { key: 0 }).key).toBe('orig');
		expect(cloneElement(vnode, { key: '' }).key).toBe('orig');
	});

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, undefined, ref);
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and does not put ref in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('leaves existing children untouched when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const child = { type: 'b', props: {} };
		const clone = cloneElement(vnode, {}, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to an array of two when two children are passed', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, {}, 'a', 'b');
		expect(Array.isArray(clone.props.children)).toBe(true);
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('passing an array as the single child keeps that array', () => {
		const vnode = makeVNode('div', {});
		const kids = ['x', 'y'];
		const clone = cloneElement(vnode, {}, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('explicit undefined children argument overrides existing children', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, {}, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('children argument takes precedence over props.children', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('props.children is used when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});
});
