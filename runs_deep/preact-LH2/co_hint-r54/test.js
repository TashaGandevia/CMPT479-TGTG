import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('copies type and props from the original vnode', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });
		expect(clone.props).toEqual({ id: 'z', title: 't', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('handles null / undefined props argument', () => {
		const vnode = createElement('span', { a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('keeps original key and ref when not provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k', ref });
		const clone = cloneElement(vnode, { id: 1 });
		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('takes key from props and does not put it in props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to original key when new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('old');
	});

	it('takes ref from props for DOM element vnodes', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not treat ref as a ref for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to an array of one when four arguments with one child', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, null, 'a', 'b');
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('explicit undefined children argument overrides existing children', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides children given in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument given', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('invokes options.vnode hook with the new vnode', () => {
		const vnode = createElement('div', { id: 'a' });
		const spy = vi.fn();
		options.vnode = spy;
		const clone = cloneElement(vnode, { id: 'b' });
		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy).toHaveBeenCalledWith(clone);
	});

	it('hook can modify the cloned vnode', () => {
		const vnode = createElement('div');
		options.vnode = v => {
			v.props = { hooked: true };
		};
		const clone = cloneElement(vnode, { id: 'b' });
		expect(clone.props).toEqual({ hooked: true });
	});

	it('works with function component types', () => {
		const Comp = props => props.children;
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { b: 2 }, 'child');
		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2, children: 'child' });
	});
});
