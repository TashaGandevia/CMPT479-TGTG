import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type of the original vnode', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');

		const Comp = () => null;
		const vnode2 = createElement(Comp, { foo: 1 });
		expect(cloneElement(vnode2).type).toBe(Comp);
	});

	it('returns a new vnode object with copied props', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', className: 'c' });
		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.className).toBeUndefined();
	});

	it('handles null props', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, null);
		expect(clone.props.id).toBe('a');
	});

	it('keeps the original key when none is given', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k1');
	});

	it('overrides the key when given', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect(vnode.key).toBe('k1');
	});

	it('keeps the original ref when none is given', () => {
		const ref = vi.fn();
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes', () => {
		const ref1 = vi.fn();
		const ref2 = vi.fn();
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect(vnode.ref).toBe(ref1);
	});

	it('does not override the ref for function component vnodes', () => {
		const Comp = () => null;
		const ref1 = vi.fn();
		const ref2 = vi.fn();
		const vnode = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).toBe(ref1);
	});

	it('does not set a new ref on a function component vnode that had none', () => {
		const Comp = () => null;
		const ref2 = vi.fn();
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).not.toBe(ref2);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('replaces children with a single child argument', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'world');
		expect(clone.props.children).toBe('world');
		expect(vnode.props.children).toBe('hello');
	});

	it('uses an array of children when multiple children are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('uses two children as an array', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, null, 'a', 'b');
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('passes an array child through unchanged when given as a single argument', () => {
		const vnode = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(vnode, null, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children passed as argument take precedence over children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is passed', () => {
		const vnode = createElement('div', null, 'orig');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});
});
