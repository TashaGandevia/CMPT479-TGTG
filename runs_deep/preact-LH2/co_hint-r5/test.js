import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { options } from '../src/options.js';

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('copies type, props, key and ref from the original vnode', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref };
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('returns a new vnode and a new props object without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		const clone = cloneElement(vnode, { a: 2, c: 3 });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(clone.props).toEqual({ a: 2, c: 3 });
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'span', props: { a: 1, b: 2 }, key: null, ref: null };
		const clone = cloneElement(vnode, { b: 'x', c: 'y' });
		expect(clone.props).toEqual({ a: 1, b: 'x', c: 'y' });
	});

	it('handles undefined props argument', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		const clone = cloneElement(vnode, undefined);
		expect(clone.props).toEqual({ a: 1 });
	});

	it('takes key from props and does not put it in normalized props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const clone = cloneElement(vnode, { key: 'new', x: 1 });
		expect(clone.key).toBe('new');
		expect(clone.props).toEqual({ x: 1 });
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: undefined }).key).toBe('old');
	});

	it('takes ref from props for DOM element types and strips it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref when no new ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop when the vnode type is a function', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'hello' },
			key: null,
			ref: null
		};
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('hello');
	});

	it('sets a single child as given when exactly three arguments are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const child = { type: 'b', props: {} };
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('passes an array of children through unchanged with three arguments', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const arr = ['a', 'b'];
		expect(cloneElement(vnode, null, arr).props.children).toBe(arr);
	});

	it('sets children to undefined when explicitly passed as third argument', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const clone = cloneElement(vnode, null, undefined);
		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('collects multiple children into an array', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('invokes options.vnode hook for the new vnode', () => {
		const hook = vi.fn();
		options.vnode = hook;
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		const clone = cloneElement(vnode);
		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('preserves a function type', () => {
		const Comp = () => null;
		const vnode = { type: Comp, props: { a: 1 }, key: null, ref: null };
		expect(cloneElement(vnode).type).toBe(Comp);
	});
});
