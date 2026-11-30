import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement, createVNode } from '../src/create-element.js';
import { NULL } from '../src/constants.js';

vi.mock('../src/create-element.js', async importOriginal => {
	const actual = await importOriginal();
	return {
		...actual,
		createVNode: vi.fn(actual.createVNode)
	};
});

describe('cloneElement', () => {
	it('copies the props of the original vnode and keeps its type', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('overrides and adds props without mutating the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.className).toBeUndefined();
	});

	it('handles undefined and null props', () => {
		const vnode = createElement('div', { id: 'a' });
		expect(cloneElement(vnode, undefined).props.id).toBe('a');
		expect(cloneElement(vnode, null).props.id).toBe('a');
	});

	it('takes the key from props and does not copy it into props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when no key is given', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { id: 'x' }).key).toBe('old');
		expect(cloneElement(vnode).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('takes the ref from props for DOM element vnodes', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('keeps the original ref for DOM vnodes when no ref is given', () => {
		const oldRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		expect(cloneElement(vnode, { id: 'x' }).ref).toBe(oldRef);
	});

	it('does not treat ref as a vnode ref for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('preserves original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('a');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, 'b');
		expect(clone.props.children).toBe('b');
		expect(vnode.props.children).toBe('a');
	});

	it('sets an array of children when several children are passed', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, 'b', 'c', 'd');
		expect(clone.props.children).toEqual(['b', 'c', 'd']);
	});

	it('sets children to undefined when an explicit undefined child is passed', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, undefined);
		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over props.children', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('calls createVNode with the original type, merged props, key, ref and NULL', () => {
		const ref = () => {};
		const vnode = createElement('span', { key: 'k', ref, id: 'a' });
		createVNode.mockClear();

		cloneElement(vnode, { id: 'b' });

		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('span');
		expect(args[1].id).toBe('b');
		expect(args[2]).toBe('k');
		expect(args[3]).toBe(ref);
		expect(args[4]).toBe(NULL);
	});
});
