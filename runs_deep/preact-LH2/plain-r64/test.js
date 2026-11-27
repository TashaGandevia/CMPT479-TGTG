import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type and copies props', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });
		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
		expect(vnode.props.id).toBe('a');
		expect('extra' in vnode.props).toBe(false);
	});

	it('handles null props', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, null);
		expect(clone.props.id).toBe('a');
	});

	it('uses the new key and does not put it into props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('keeps the original key when none is given', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('old');
	});

	it('uses the new ref for DOM element types and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref when none is given', () => {
		const oldRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(vnode.ref);
		expect(clone.type).toBe(Comp);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'bye');
		expect(clone.props.children).toBe('bye');
	});

	it('sets children as an array when more than three arguments are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through unchanged when given as the third argument', () => {
		const vnode = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(vnode, null, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('overrides children passed in props with the children argument', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'from-props' }, 'from-arg');
		expect(clone.props.children).toBe('from-arg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'from-props' });
		expect(clone.props.children).toBe('from-props');
	});

	it('does not mutate the original vnode children', () => {
		const vnode = createElement('div', null, 'hello');
		cloneElement(vnode, null, 'x', 'y');
		expect(vnode.props.children).toBe('hello');
	});
});
