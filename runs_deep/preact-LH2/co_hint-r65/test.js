import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies props and type from the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
	});

	it('returns a new vnode and new props object without mutating the original', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ id: 'a' });
		expect(clone.props).toEqual({ id: 'b', extra: 1 });
	});

	it('overrides and adds props', () => {
		const vnode = createElement('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('uses ref from props for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const child = createElement('b', null);
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides props.children when a children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('sets children to undefined when explicitly passed undefined as the third argument', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('handles missing props argument', () => {
		const vnode = createElement('p', { a: 1 });
		const clone = cloneElement(vnode, undefined);
		expect(clone.props).toEqual({ a: 1 });
	});

	it('invokes the options.vnode hook for the new vnode (original is null)', async () => {
		const { options } = await import('../src/options.js');
		const hook = vi.fn();
		const prev = options.vnode;
		options.vnode = hook;
		try {
			const vnode = createElement('div', {});
			hook.mockClear();
			const clone = cloneElement(vnode, { id: 1 });
			expect(hook).toHaveBeenCalledTimes(1);
			expect(hook).toHaveBeenCalledWith(clone);
		} finally {
			options.vnode = prev;
		}
	});
});
