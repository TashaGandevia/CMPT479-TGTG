import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/diff/index', () => ({
	diff: vi.fn(),
	commitRoot: vi.fn()
}));

import { render } from '../src/render.js';
import { diff, commitRoot } from '../src/diff/index';
import { createElement, Fragment } from '../src/create-element';
import { EMPTY_OBJ, MODE_HYDRATE } from '../src/constants';
import options from '../src/options';

function makeParent(overrides = {}) {
	return {
		namespaceURI: 'http://www.w3.org/1999/xhtml',
		firstChild: null,
		childNodes: [],
		ownerDocument: { fake: 'doc' },
		...overrides
	};
}

describe('render', () => {
	beforeEach(() => {
		diff.mockClear();
		commitRoot.mockClear();
		vi.stubGlobal('document', {
			documentElement: makeParent({ isDocumentElement: true })
		});
	});

	afterEach(() => {
		delete options._root;
		vi.unstubAllGlobals();
	});

	it('wraps the vnode in a Fragment stored on parentDom._children', () => {
		const parent = makeParent();
		const vnode = createElement('div', null);
		render(vnode, parent);

		expect(parent._children).toBeTruthy();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);
		expect(parent._children.props.children[0]).toBe(vnode);
	});

	it('calls diff with the expected arguments on first render', () => {
		const parent = makeParent();
		const vnode = createElement('div', null);
		render(vnode, parent);

		expect(diff).toHaveBeenCalledTimes(1);
		const args = diff.mock.calls[0];
		expect(args[0]).toBe(parent);
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[3]).toBe(EMPTY_OBJ);
		expect(args[4]).toBe(parent.namespaceURI);
		expect(args[5]).toBeNull();
		expect(Array.isArray(args[6])).toBe(true);
		expect(args[7]).toBeNull();
		expect(args[8]).toBeFalsy();
		expect(Array.isArray(args[9])).toBe(true);
		expect(args[10]).toBe(parent.ownerDocument);
	});

	it('passes existing child nodes as excess DOM nodes on first render', () => {
		const a = { name: 'a' };
		const b = { name: 'b' };
		const parent = makeParent({ firstChild: a, childNodes: [a, b] });
		render(createElement('div', null), parent);

		const args = diff.mock.calls[0];
		expect(args[5]).toEqual([a, b]);
		expect(args[5]).not.toBe(parent.childNodes);
		expect(args[7]).toBe(a);
	});

	it('calls commitRoot with the same queues passed to diff', () => {
		const parent = makeParent();
		render(createElement('div', null), parent);

		const args = diff.mock.calls[0];
		expect(commitRoot).toHaveBeenCalledTimes(1);
		const cargs = commitRoot.mock.calls[0];
		expect(cargs[0]).toBe(args[6]);
		expect(cargs[1]).toBe(parent._children);
		expect(cargs[2]).toBe(args[9]);
	});

	it('calls diff before commitRoot', () => {
		const order = [];
		diff.mockImplementationOnce(() => order.push('diff'));
		commitRoot.mockImplementationOnce(() => order.push('commit'));
		render(createElement('div', null), makeParent());
		expect(order).toEqual(['diff', 'commit']);
	});

	it('uses the previous tree as old vnode when rendering again', () => {
		const parent = makeParent();
		render(createElement('div', null), parent);
		const previous = parent._children;
		previous._dom = { prev: true };

		render(createElement('span', null), parent);

		expect(diff).toHaveBeenCalledTimes(2);
		const args = diff.mock.calls[1];
		expect(args[1]).toBe(parent._children);
		expect(parent._children).not.toBe(previous);
		expect(args[2]).toBe(previous);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(previous._dom);
	});

	it('does not pass excess DOM nodes when there is an old tree', () => {
		const child = {};
		const parent = makeParent({ firstChild: child, childNodes: [child] });
		parent._children = createElement(Fragment, null, []);
		parent._children._dom = child;

		render(createElement('div', null), parent);
		const args = diff.mock.calls[0];
		expect(args[2]).not.toBe(EMPTY_OBJ);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(child);
	});

	it('ignores the old tree and flags hydration for hydrate-mode vnodes', () => {
		const child = { name: 'existing' };
		const parent = makeParent({ firstChild: child, childNodes: [child] });
		parent._children = createElement(Fragment, null, []);
		parent._children._dom = { old: true };

		const vnode = createElement('div', null);
		vnode._flags = MODE_HYDRATE;
		render(vnode, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([child]);
		expect(args[7]).toBe(child);
		expect(args[8]).toBeTruthy();
	});

	it('uses documentElement when parentDom is the document', () => {
		const doc = document;
		render(createElement('div', null), doc);

		const args = diff.mock.calls[0];
		expect(args[0]).toBe(doc.documentElement);
		expect(doc.documentElement._children).toBeTruthy();
		expect(doc.documentElement._children.type).toBe(Fragment);
	});

	it('calls options._root with the vnode and parent when defined', () => {
		options._root = vi.fn();
		const parent = makeParent();
		const vnode = createElement('div', null);
		render(vnode, parent);

		expect(options._root).toHaveBeenCalledTimes(1);
		expect(options._root).toHaveBeenCalledWith(vnode, parent);
	});

	it('calls options._root with the documentElement when given the document', () => {
		options._root = vi.fn();
		const vnode = createElement('div', null);
		render(vnode, document);

		expect(options._root).toHaveBeenCalledWith(vnode, document.documentElement);
	});

	it('handles a null vnode', () => {
		const parent = makeParent();
		expect(() => render(null, parent)).not.toThrow();

		expect(parent._children.props.children).toEqual([null]);
		expect(diff.mock.calls[0][8]).toBeFalsy();
		expect(commitRoot).toHaveBeenCalledTimes(1);
	});
});
