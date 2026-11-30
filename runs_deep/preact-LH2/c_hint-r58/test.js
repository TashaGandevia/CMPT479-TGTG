import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('copies the type and props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });
		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('keeps the original key and ref when none are supplied', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k', ref });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key and ref from props, and does not put them in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { key: 'k', ref: ref1 });
		const clone = cloneElement(vnode, { key: 'k2', ref: ref2 });
		expect(clone.key).toBe('k2');
		expect(clone.ref).toBe(ref2);
		expect('key' in clone.props).toBe(false);
		expect('ref' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('orig');
	});

	it('treats ref as a regular prop for function component vnodes', () => {
		const Comp = () => null;
		const ref = () => {};
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { ref });
		expect(clone.props.ref).toBe(ref);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one child argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
		expect(vnode.props.children).toBe('old');
	});

	it('passing an array as single child keeps it as is', () => {
		const vnode = createElement('div');
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, null, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicit undefined child overrides existing children', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('invokes the options.vnode hook with the cloned vnode', () => {
		const hook = vi.fn();
		const vnode = createElement('span', { id: 's' });
		options.vnode = hook;
		const clone = cloneElement(vnode, { id: 't' });
		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('handles undefined props argument', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, undefined);
		expect(clone.props).toEqual({ id: 'a' });
	});
});
