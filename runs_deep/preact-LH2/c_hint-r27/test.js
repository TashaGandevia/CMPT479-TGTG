import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import { options } from '../src/options.js';

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('returns a new vnode with the same type and copied props', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props).toEqual({ id: 'a', title: 't' });
	});

	it('overrides and adds props without mutating the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('does not copy key into props and uses it for the vnode key', () => {
		const vnode = createElement('div', { key: 'old', id: 'a' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('keeps the original key when no key is provided', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { id: 'x' }).key).toBe('old');
		expect(cloneElement(vnode).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses a new ref for DOM element vnodes and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('keeps the original ref when no ref is provided', () => {
		const oldRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		expect(cloneElement(vnode, { id: 'x' }).ref).toBe(oldRef);
	});

	it('ignores a ref prop for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.type).toBe(Comp);
		expect(clone.ref).toBe(oldRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('a');
	});

	it('replaces children with a single child argument', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, 'b');
		expect(clone.props.children).toBe('b');
		expect(vnode.props.children).toBe('a');
	});

	it('collects multiple children arguments into an array', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, 'b', 'c', 'd');
		expect(clone.props.children).toEqual(['b', 'c', 'd']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, { children: 'p' }, 'arg');
		expect(clone.props.children).toBe('arg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, { children: 'p' });
		expect(clone.props.children).toBe('p');
	});

	it('invokes the options.vnode hook for the cloned vnode', () => {
		const hook = vi.fn();
		options.vnode = hook;
		const vnode = createElement('span', { id: 'a' });
		hook.mockClear();

		const clone = cloneElement(vnode, { id: 'b' });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('works with undefined or null props', () => {
		const vnode = createElement('div', { id: 'a' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'a' });
		expect(cloneElement(vnode, null).props).toEqual({ id: 'a' });
	});
});
