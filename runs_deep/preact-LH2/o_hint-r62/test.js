import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

describe('cloneElement', () => {
	it('preserves type and copies props from the original vnode', () => {
		const vnode = { type: 'div', props: { id: 'a', title: 't' }, key: null, ref: null };
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = { type: 'div', props: { id: 'a', title: 't' }, key: null, ref: null };
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('keeps the original key and ref when none are supplied', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: {}, key: 'k1', ref };
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses a new key from props and does not copy it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('uses a new ref from props for DOM element types and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('puts ref into props for function (component) types and keeps the original ref', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'orig', ref: null };
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('orig');
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'hello' }, key: null, ref: null };
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child directly when exactly three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined third argument', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const clone = cloneElement(vnode, null, undefined);
		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('works when props is undefined or null', () => {
		const vnode = { type: 'span', props: { a: 1 }, key: 'k', ref: null };
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('returns a new vnode object', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
	});
});
