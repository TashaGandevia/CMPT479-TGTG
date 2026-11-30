import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type and copies the original props', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('b');
	});

	it('returns a new props object and does not mutate the original', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
		expect(clone.props.id).toBe('b');
		expect(clone.props.extra).toBe(1);
	});

	it('merges new props with existing ones', () => {
		const vnode = createElement('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(3);
		expect(clone.props.c).toBe(4);
	});

	it('keeps the original key when no key is given', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k1');
	});

	it('overrides the key and does not put it in props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('keeps the original ref when no ref is given', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and does not put it in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const ref = () => {};
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref });
		expect(clone.props.ref).toBe(ref);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('keeps the original children when called with only vnode and props', () => {
		const vnode = createElement('div', null, 'a', 'b');
		const clone = cloneElement(vnode, {});
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('sets a single child directly (not wrapped in an array)', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets multiple children as an array', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets two children as an array', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, null, 'a', 'b');
		expect(Array.isArray(clone.props.children)).toBe(true);
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('overrides children when the children argument is explicitly undefined', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over props.children', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses props.children when no children argument is given', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('works when props is null or undefined', () => {
		const vnode = createElement('span', { id: 'a' });
		expect(cloneElement(vnode, null).props.id).toBe('a');
		expect(cloneElement(vnode, undefined).props.id).toBe('a');
	});

	it('does not modify the original vnode', () => {
		const vnode = createElement('div', { id: 'a', key: 'k' }, 'child');
		cloneElement(vnode, { id: 'b', key: 'k2' }, 'other');
		expect(vnode.props.id).toBe('a');
		expect(vnode.key).toBe('k');
		expect(vnode.props.children).toBe('child');
	});
});
