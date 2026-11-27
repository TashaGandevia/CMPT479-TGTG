import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const vnode = { type: 'div', props: { id: 'a', className: 'b' }, key: 'k', ref: null };
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.key).toBe('k');
	});

	it('does not mutate the original vnode props', () => {
		const vnode = { type: 'div', props: { id: 'a' }, key: undefined, ref: undefined };
		cloneElement(vnode, { id: 'z', extra: 1 });

		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('merges and overrides props', () => {
		const vnode = { type: 'div', props: { id: 'a', title: 't' }, key: undefined, ref: undefined };
		const clone = cloneElement(vnode, { id: 'b', extra: 2 });

		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 2 });
	});

	it('uses the key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: undefined };
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('keeps the original key when no key is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: undefined };
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: undefined };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses the ref from props for DOM element types and not in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: undefined, ref: oldRef };
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: undefined, ref: oldRef };
		expect(cloneElement(vnode, { id: 'x' }).ref).toBe(oldRef);
	});

	it('treats ref as a regular prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const vnode = { type: Comp, props: {}, key: undefined, ref: oldRef };
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.type).toBe(Comp);
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'hello' }, key: undefined, ref: undefined };
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one child argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: undefined, ref: undefined };
		const child = { type: 'span' };
		const clone = cloneElement(vnode, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when multiple child arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: undefined, ref: undefined };
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array of children through as-is when given as a single argument', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		const arr = ['x', 'y'];
		const clone = cloneElement(vnode, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('overrides children when explicitly passed as undefined', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: undefined, ref: undefined };
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over props.children', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses props.children when no children argument is given', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: undefined, ref: undefined };
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});
});
