import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('keeps the type and copies the props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props).toEqual({ id: 'a', title: 't' });
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('does not put key into props, and uses it as the new key', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('preserves the original key when none is given', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('preserves the original ref when none is given', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function component vnodes', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref == null).toBe(true);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument as-is', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'bye');

		expect(clone.props.children).toBe('bye');
	});

	it('sets multiple children as an array', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children with undefined when explicitly passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
		expect(clone.props).toHaveProperty('children');
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('works with null or undefined props', () => {
		const vnode = createElement('span', { id: 'a' });

		expect(cloneElement(vnode, null).props).toEqual({ id: 'a' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'a' });
	});

	it('creates a fresh vnode and calls options.vnode with it', () => {
		const vnode = createElement('div', { id: 'a' });
		const hook = vi.fn();
		options.vnode = hook;

		const clone = cloneElement(vnode, { id: 'b' });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});
});
