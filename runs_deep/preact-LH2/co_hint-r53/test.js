import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import { options } from '../src/options.js';

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('returns a new vnode with the same type and copied props', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props).toEqual(vnode.props);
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

	it('works with undefined or null props', () => {
		const vnode = createElement('span', { id: 'x' });
		expect(cloneElement(vnode, undefined).props.id).toBe('x');
		expect(cloneElement(vnode, null).props.id).toBe('x');
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: {}, key: 'k1', ref };
		const clone = cloneElement(vnode, { id: 'z' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not leave it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps ref in props for function component types and retains the vnode ref', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'a', 'b');
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'a', 'b');
		const clone = cloneElement(vnode, null, 'only');

		expect(clone.props.children).toBe('only');
	});

	it('sets children to an array when multiple children arguments are passed', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, 'x', 'y', 'z');

		expect(clone.props.children).toEqual(['x', 'y', 'z']);
	});

	it('passes an array of children through as-is when a single argument', () => {
		const vnode = createElement('div', null, 'a');
		const kids = ['p', 'q'];
		const clone = cloneElement(vnode, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('overrides children from props with explicit children argument', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'explicit');

		expect(clone.props.children).toBe('explicit');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('invokes options.vnode for the cloned vnode', () => {
		const spy = vi.fn();
		options.vnode = spy;
		const vnode = { type: 'div', props: { id: 'a' }, key: null, ref: null };
		const clone = cloneElement(vnode, { id: 'b' });

		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy).toHaveBeenCalledWith(clone);
	});
});
