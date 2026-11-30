import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('keeps type and copies props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 'b' });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });
		expect(clone.props).toEqual({ id: 'z', title: 'b', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a', title: 'b' });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('keeps the original key when none is given', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for DOM element types and not in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('keeps the original ref when none is given', () => {
		const oldRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		expect(cloneElement(vnode, { id: 'x' }).ref).toBe(oldRef);
	});

	it('ignores ref in props for function types, keeping the original ref', () => {
		function Comp() {}
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		// ref is copied into props for function components
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'child');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('child');
	});

	it('sets a single child as is', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets multiple children as an array', () => {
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

	it('children argument takes precedence over children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('handles null props', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, null);
		expect(clone.props).toEqual({ id: 'a' });
	});

	it('creates a fresh vnode and invokes options.vnode hook', () => {
		const vnode = createElement('div', { id: 'a' });
		options.vnode = vi.fn();
		const clone = cloneElement(vnode, { id: 'b' });
		expect(options.vnode).toHaveBeenCalledTimes(1);
		expect(options.vnode).toHaveBeenCalledWith(clone);
	});

	it('does not fail when options.vnode hook is absent', () => {
		const vnode = createElement('span');
		delete options.vnode;
		expect(() => cloneElement(vnode)).not.toThrow();
	});
});
