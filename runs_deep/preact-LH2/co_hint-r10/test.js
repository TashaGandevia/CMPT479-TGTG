import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import * as optionsModule from '../src/options.js';

const options = optionsModule.default || optionsModule.options;

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('copies type and props from the original vnode', () => {
		const original = createElement('div', { id: 'a', class: 'b' });
		const clone = cloneElement(original);
		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual(original.props);
		expect(clone.props).not.toBe(original.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'z', extra: 1 });
		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('does not put key in props, but uses it as vnode key', () => {
		const original = createElement('div', { key: 'old' });
		const clone = cloneElement(original, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('keeps the original key when none or a falsy one is given', () => {
		const original = createElement('div', { key: 'old' });
		expect(cloneElement(original).key).toBe('old');
		expect(cloneElement(original, {}).key).toBe('old');
		expect(cloneElement(original, { key: '' }).key).toBe('old');
		expect(cloneElement(original, { key: 0 }).key).toBe('old');
	});

	it('uses a new ref for DOM element vnodes and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('keeps the original ref when no ref is provided', () => {
		const oldRef = () => {};
		const original = createElement('div', { ref: oldRef });
		expect(cloneElement(original, { id: 'x' }).ref).toBe(oldRef);
		expect(cloneElement(original).ref).toBe(oldRef);
	});

	it('ignores the ref prop for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('does not set children when only vnode and props are passed', () => {
		const original = createElement('div', null, 'orig');
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.props.children).toBe('orig');
	});

	it('sets a single child directly when exactly three arguments are passed', () => {
		const original = createElement('div', null, 'orig');
		const clone = cloneElement(original, {}, 'new');
		expect(clone.props.children).toBe('new');
		expect(original.props.children).toBe('orig');
	});

	it('sets children to an array when more than one child is passed', () => {
		const original = createElement('div', null, 'orig');
		const clone = cloneElement(original, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through unchanged for three arguments', () => {
		const original = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(original, {}, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('overrides children from props with explicit children arguments', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'explicit');
		expect(clone.props.children).toBe('explicit');
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const original = createElement('div', null, 'orig');
		const clone = cloneElement(original, {}, undefined);
		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('handles null/undefined props', () => {
		const original = createElement('span', { id: 'q' });
		expect(cloneElement(original, null).props.id).toBe('q');
		expect(cloneElement(original, undefined).props.id).toBe('q');
	});

	it('creates a fresh vnode that triggers options.vnode', () => {
		const original = createElement('div', { id: 'a' });
		const spy = vi.fn();
		options.vnode = spy;
		const clone = cloneElement(original, { id: 'b' });
		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy).toHaveBeenCalledWith(clone);
	});

	it('allows options.vnode to modify the cloned vnode', () => {
		const original = createElement('div');
		options.vnode = v => {
			v.props = { ...v.props, hooked: true };
		};
		const clone = cloneElement(original);
		expect(clone.props.hooked).toBe(true);
		expect(original.props.hooked).toBeUndefined();
	});
});
