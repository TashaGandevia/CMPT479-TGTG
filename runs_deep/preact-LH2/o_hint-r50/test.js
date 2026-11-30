import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies type and props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = createElement('div', { id: 'a' });
		cloneElement(vnode, { id: 'b', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
	});

	it('keeps original key when none is given', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k1');
	});

	it('overrides key and does not put key into props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('keeps original ref when none is given', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, {});
		expect(clone.ref).toBe(ref);
	});

	it('overrides ref for DOM element types and does not put it in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).toBe(ref1);
		expect(clone.props.ref).toBe(ref2);
	});

	it('retains original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const child = createElement('span', null);
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('children argument overrides children given in props', () => {
		const vnode = createElement('div', null);
		const clone = cloneElement(vnode, { children: 'from-props' }, 'from-arg');
		expect(clone.props.children).toBe('from-arg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createElement('div', null, 'orig');
		const clone = cloneElement(vnode, { children: 'from-props' });
		expect(clone.props.children).toBe('from-props');
	});

	it('works with null/undefined props', () => {
		const vnode = createElement('div', { id: 'a' });
		expect(cloneElement(vnode, null).props).toEqual({ id: 'a' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'a' });
	});

	it('works with function component types', () => {
		const Comp = () => null;
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { b: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});
});
