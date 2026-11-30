import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('copies type and props from the original vnode', () => {
		const vnode = createElement('div', { id: 'a', className: 'x' });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'x' });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k', ref });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key from props and does not leave it in props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('overrides ref from props for DOM element types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('orig');
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets an array of children when multiple children are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides children given in props', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('handles null props', () => {
		const vnode = createElement('span', { a: 1 });
		const clone = cloneElement(vnode, null);
		expect(clone.props).toEqual({ a: 1 });
	});

	it('invokes options.vnode for the new vnode', () => {
		const vnode = createElement('div', { id: 'a' });
		const hook = vi.fn();
		options.vnode = hook;
		const clone = cloneElement(vnode, { id: 'b' });
		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});
});
