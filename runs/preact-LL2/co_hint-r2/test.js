import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/diff/index', () => ({
	diff: vi.fn(),
	commitRoot: vi.fn()
}));

import { render } from '../src/render.js';
import { diff, commitRoot } from '../src/diff/index';
import { EMPTY_OBJ, MODE_HYDRATE } from '../src/constants';
import { Fragment } from '../src/create-element';
import options from '../src/options';

function makeParent(overrides = {}) {
	return {
		namespaceURI: 'http://www.w3.org/1999/xhtml',
		firstChild: null,
		childNodes: [],
		ownerDocument: { fake: 'ownerDocument' },
		...overrides
	};
}

describe('render', () => {
	let fakeDocument;

	beforeEach(() => {
		diff.mockReset();
		commitRoot.mockReset();
		fakeDocument = { documentElement: makeParent({ tag: 'html' }) };
		vi.stubGlobal('document', fakeDocument);
	});

	afterEach(() => {
		delete options._root;
		vi.unstubAllGlobals();
	});

	it('wraps the vnode in a Fragment stored on parentDom._children', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(parent._children).toBeDefined();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);
		expect(parent._children.props.children[0]).toBe(vnode);
	});

	it('calls diff with expected args on first render into an empty container', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);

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

	it('passes existing child nodes as excess DOM nodes and firstChild as oldDom', () => {
		const a = { name: 'a' };
		const b = { name: 'b' };
		const parent = makeParent({ firstChild: a, childNodes: [a, b] });
		render({ type: 'div', props: {} }, parent);

		const args = diff.mock.calls[0];
		expect(args[5]).toEqual([a, b]);
		expect(args[5]).not.toBe(parent.childNodes);
		expect(args[7]).toBe(a);
	});

	it('calls commitRoot with the same queues passed to diff and the new root', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);

		const args = diff.mock.calls[0];
		expect(commitRoot).toHaveBeenCalledTimes(1);
		const cargs = commitRoot.mock.calls[0];
		expect(cargs[0]).toBe(args[6]);
		expect(cargs[1]).toBe(parent._children);
		expect(cargs[2]).toBe(args[9]);
	});

	it('calls diff before commitRoot', () => {
		const order = [];
		diff.mockImplementation(() => order.push('diff'));
		commitRoot.mockImplementation(() => order.push('commit'));
		render({ type: 'div', props: {} }, makeParent());
		expect(order).toEqual(['diff', 'commit']);
	});

	it('uses the previous tree as oldVNode when re-rendering', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);
		const firstTree = parent._children;
		firstTree._dom = { name: 'renderedDom' };

		render({ type: 'span', props: {} }, parent);

		expect(parent._children).not.toBe(firstTree);
		const args = diff.mock.calls[1];
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(firstTree);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(firstTree._dom);
	});

	it('does not use excess DOM nodes when re-rendering even if children exist', () => {
		const child = { name: 'c' };
		const parent = makeParent({ firstChild: child, childNodes: [child] });
		render({ type: 'div', props: {} }, parent);
		parent._children._dom = child;
		render({ type: 'div', props: {} }, parent);

		expect(diff.mock.calls[1][5]).toBeNull();
	});

	it('renders into document.documentElement when parentDom is document', () => {
		render({ type: 'div', props: {} }, fakeDocument);

		const args = diff.mock.calls[0];
		expect(args[0]).toBe(fakeDocument.documentElement);
		expect(fakeDocument.documentElement._children).toBeDefined();
		expect(fakeDocument._children).toBeUndefined();
	});

	it('calls options._root with vnode and parentDom when defined', () => {
		options._root = vi.fn();
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(options._root).toHaveBeenCalledTimes(1);
		expect(options._root).toHaveBeenCalledWith(vnode, parent);
	});

	it('passes the document.documentElement to options._root when given document', () => {
		options._root = vi.fn();
		const vnode = { type: 'div', props: {} };
		render(vnode, fakeDocument);
		expect(options._root).toHaveBeenCalledWith(
			vnode,
			fakeDocument.documentElement
		);
	});

	it('hydrates when vnode has the MODE_HYDRATE flag, ignoring previous tree', () => {
		const first = makeParent();
		render({ type: 'div', props: {} }, first);
		const previous = first._children;
		previous._dom = { name: 'old' };

		const existing = { name: 'existing' };
		first.firstChild = existing;
		first.childNodes = [existing];

		const vnode = { type: 'div', props: {}, _flags: MODE_HYDRATE };
		render(vnode, first);

		const args = diff.mock.calls[1];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([existing]);
		expect(args[7]).toBe(existing);
		expect(args[8]).toBeTruthy();
	});

	it('is not hydrating for vnodes without the hydrate flag', () => {
		render({ type: 'div', props: {}, _flags: 0 }, makeParent());
		expect(diff.mock.calls[0][8]).toBeFalsy();
	});

	it('handles a null vnode', () => {
		const parent = makeParent();
		expect(() => render(null, parent)).not.toThrow();
		expect(parent._children.props.children).toEqual([null]);
		expect(diff.mock.calls[0][8]).toBeFalsy();
		expect(commitRoot).toHaveBeenCalledTimes(1);
	});
});
