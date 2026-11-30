import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { options } from '../src/index.js';

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('copies type and props from the original vnode', () => {
		const vnode = { type: 'div', props: { id: 'a', title: 't' } };
		const result = cloneElement(vnode);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ id: 'a', title: 't' });
	});

	it('returns a new vnode and a new props object, without mutating the original', () => {
		const vnode = { type: 'div', props: { id: 'a' } };
		const result = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(result).not.toBe(vnode);
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ id: 'a' });
		expect(result.props).toEqual({ id: 'b', extra: 1 });
	});

	it('merges and overrides props', () => {
		const vnode = { type: 'span', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('extracts key from props and does not leave it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect('key' in result.props).toBe(false);
	});

	it('keeps the original key when none is provided', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { id: 'x' });
		expect(result.key).toBe('old');
	});

	it('falls back to the original key if the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 0 });
		expect(result.key).toBe('old');
	});

	it('extracts ref from props for DOM element types', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: {}, ref: null };
		const result = cloneElement(vnode, { ref });
		expect(result.ref).toBe(ref);
		expect('ref' in result.props).toBe(false);
	});

	it('keeps the original ref when none is provided', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		const result = cloneElement(vnode, { id: 'x' });
		expect(result.ref).toBe(oldRef);
	});

	it('does not extract ref for function (component) types; it stays in props', () => {
		const ref = () => {};
		const oldRef = () => {};
		function Comp() {}
		const vnode = { type: Comp, props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(ref);
	});

	it('does not touch children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { id: 'x' });
		expect(result.props.children).toBe('orig');
	});

	it('sets a single child as given (not wrapped in an array)', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, null, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets multiple children as an array', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides props.children when children argument is passed', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'arg');
		expect(result.props.children).toBe('arg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, null, undefined);
		expect('children' in result.props).toBe(true);
		expect(result.props.children).toBeUndefined();
	});

	it('handles null/undefined props', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('invokes the options.vnode hook with the new vnode', () => {
		const hook = vi.fn();
		options.vnode = hook;
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { id: 'x' });
		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(result);
	});

	it('creates vnodes with distinct identities on repeated clones', () => {
		const vnode = { type: 'div', props: {} };
		const a = cloneElement(vnode);
		const b = cloneElement(vnode);
		expect(a).not.toBe(b);
	});
});
