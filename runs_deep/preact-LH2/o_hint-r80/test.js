import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props.id).toBe('a');
	});

	it('copies original props when no new props are given', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', className: 'c' });
		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.className).toBeUndefined();
	});

	it('does not put key in props, and uses it as the vnode key', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, { key: 'newKey' });
		expect(clone.key).toBe('newKey');
		expect('key' in clone.props).toBe(false);
	});

	it('keeps the original key if no key is provided', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('orig');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('orig');
	});

	it('uses ref as the vnode ref for DOM element types', () => {
		const ref = () => {};
		const vnode = createElement('div', {});
		const clone = cloneElement(vnode, { ref });
		expect(clone.ref).toBe(ref);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref if no ref is provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.ref).toBe(ref);
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const ref = () => {};
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref });
		expect(clone.props.ref).toBe(ref);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', {}, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', {}, 'hello');
		const clone = cloneElement(vnode, null, 'bye');
		expect(clone.props.children).toBe('bye');
		expect(vnode.props.children).toBe('hello');
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = createElement('div', {}, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', {}, 'hello');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides a children prop in props', () => {
		const vnode = createElement('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createElement('div', {}, 'orig');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('handles null props', () => {
		const vnode = createElement('span', { id: 'a' });
		const clone = cloneElement(vnode, null);
		expect(clone.props.id).toBe('a');
		expect(clone.type).toBe('span');
	});
});
