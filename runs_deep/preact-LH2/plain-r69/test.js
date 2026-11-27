import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies type and props from the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 'x' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('x');
	});

	it('handles null/undefined props', () => {
		const vnode = createElement('div', { id: 'a' });
		expect(cloneElement(vnode, null).props.id).toBe('a');
		expect(cloneElement(vnode, undefined).props.id).toBe('a');
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 'x' });
		const clone = cloneElement(vnode, { id: 'b', className: 'c' });
		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('x');
		expect(clone.props.className).toBe('c');
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.className).toBeUndefined();
	});

	it('does not put key into props, and uses the new key', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('keeps the original key when none is given', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { id: 'x' }).key).toBe('old');
		expect(cloneElement(vnode).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('uses the new ref for DOM element vnodes', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('keeps the original ref when none is given', () => {
		const oldRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		expect(cloneElement(vnode, { id: 'x' }).ref).toBe(oldRef);
	});

	it('ignores a new ref for function component vnodes and keeps the old one', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		// ref is copied into props for function types
		expect(clone.props.ref).toBe(newRef);
	});

	it('preserves existing children when no children args are passed', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('a');
	});

	it('sets a single child when exactly one child argument is passed', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, 'b');
		expect(clone.props.children).toBe('b');
		expect(vnode.props.children).toBe('a');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, 'b', 'c', 'd');
		expect(clone.props.children).toEqual(['b', 'c', 'd']);
	});

	it('passes an array child through as-is when a single argument', () => {
		const vnode = createElement('div');
		const kids = ['x', 'y'];
		const clone = cloneElement(vnode, null, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children args are passed', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});
});
