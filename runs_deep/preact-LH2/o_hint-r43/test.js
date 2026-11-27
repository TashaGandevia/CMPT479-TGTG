import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const vnode = { type: 'div', props: { id: 'a', title: 't' }, key: undefined, ref: undefined };
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = { type: 'div', props: { id: 'a' } };
		cloneElement(vnode, { id: 'b', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'div', props: { id: 'a', title: 't' } };
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
	});

	it('works with null or undefined props', () => {
		const vnode = { type: 'span', props: { a: 1 } };
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('keeps the original key and ref when not overridden', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: {}, key: 'k1', ref };
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('uses ref from props for DOM element types and not in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not treat ref as a vnode ref for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const vnode = { type: Comp, props: {}, ref: oldRef };
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'hello' } };
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument as-is', () => {
		const vnode = { type: 'div', props: { children: 'hello' } };
		const child = { type: 'b', props: {} };
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = { type: 'div', props: { children: 'hello' } };
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('collects multiple children into an array', () => {
		const vnode = { type: 'div', props: { children: 'hello' } };
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {} };
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('works on vnodes created with createElement', () => {
		const vnode = createElement('p', { id: 'p1', key: 'kk' }, 'text');
		const clone = cloneElement(vnode, { className: 'c' });
		expect(clone.type).toBe('p');
		expect(clone.key).toBe('kk');
		expect(clone.props.id).toBe('p1');
		expect(clone.props.className).toBe('c');
		expect(clone.props.children).toBe('text');
	});
});
