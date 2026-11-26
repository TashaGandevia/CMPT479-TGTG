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

function makeParent(extra = {}) {
	return {
		namespaceURI: 'http://www.w3.org/1999/xhtml',
		ownerDocument: { fake: 'ownerDocument' },
		firstChild: null,
		childNodes: [],
		...extra
	};
}

describe('render', () => {
	let fakeDocumentElement;
	let fakeDocument;
	let originalRoot;

	beforeEach(() => {
		diff.mockReset();
		commitRoot.mockReset();
		fakeDocumentElement = makeParent();
		fakeDocument = { documentElement: fakeDocumentElement };
		vi.stubGlobal('document', fakeDocument);
		originalRoot = options._root;
		delete options._root;
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		if (originalRoot) options._root = originalRoot;
		else delete options._root;
	});

	it('stores a Fragment vnode wrapping the vnode on parentDom._children', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {}, _flags: 0 };
		render(vnode, parent);

		expect(parent._children).toBeDefined();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);
		expect(parent._children.props.children[0]).toBe(vnode);
	});

	it('calls diff once with the expected arguments on first render', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {}, _flags: 0 };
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
		expect(args[6]).toHaveLength(0);
		expect(args[7]).toBeNull();
		expect(args[8]).toBeFalsy();
		expect(Array.isArray(args[9])).toBe(true);
		expect(args[10]).toBe(parent.ownerDocument);
	});

	it('passes existing DOM children as excess DOM nodes and firstChild as oldDom', () => {
		const a = { nodeName: 'A' };
		const b = { nodeName: 'B' };
		const parent = makeParent({ firstChild: a, childNodes: [a, b] });
		render({ type: 'div', props: {}, _flags: 0 }, parent);

		const args = diff.mock.calls[0];
		expect(args[5]).toEqual([a, b]);
		expect(args[5]).not.toBe(parent.childNodes);
		expect(args[7]).toBe(a);
	});

	it('calls commitRoot with the same queues passed to diff and the new root vnode', () => {
		const parent = makeParent();
		render({ type: 'div', props: {}, _flags: 0 }, parent);

		expect(commitRoot).toHaveBeenCalledTimes(1);
		const diffArgs = diff.mock.calls[0];
		const commitArgs = commitRoot.mock.calls[0];
		expect(commitArgs[0]).toBe(diffArgs[6]);
		expect(commitArgs[1]).toBe(parent._children);
		expect(commitArgs[2]).toBe(diffArgs[9]);
	});

	it('calls commitRoot after diff', () => {
		const order = [];
		diff.mockImplementation(() => order.push('diff'));
		commitRoot.mockImplementation(() => order.push('commit'));
		render({ type: 'div', props: {}, _flags: 0 }, makeParent());
		expect(order).toEqual(['diff', 'commit']);
	});

	it('reuses the previous tree as the old vnode when rendering again', () => {
		const parent = makeParent();
		const domNode = { nodeName: 'DIV' };
		diff.mockImplementation((p, newVNode) => {
			newVNode._dom = domNode;
		});

		render({ type: 'div', props: {}, _flags: 0 }, parent);
		const firstTree = parent._children;

		render({ type: 'span', props: {}, _flags: 0 }, parent);
		const args = diff.mock.calls[1];

		expect(args[1]).not.toBe(firstTree);
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(firstTree);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(domNode);
	});

	it('ignores previous tree and passes hydrate flag when vnode has MODE_HYDRATE', () => {
		const first = { nodeName: 'X' };
		const parent = makeParent({
			firstChild: first,
			childNodes: [first],
			_children: { _dom: { nodeName: 'OLD' } }
		});
		render({ type: 'div', props: {}, _flags: MODE_HYDRATE }, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([first]);
		expect(args[7]).toBe(first);
		expect(args[8]).toBeTruthy();
	});

	it('does not hydrate when the vnode flags lack MODE_HYDRATE', () => {
		const parent = makeParent();
		render({ type: 'div', props: {}, _flags: 0 }, parent);
		expect(diff.mock.calls[0][8]).toBeFalsy();
	});

	it('uses document.documentElement when parentDom is document', () => {
		const vnode = { type: 'div', props: {}, _flags: 0 };
		render(vnode, fakeDocument);

		expect(fakeDocumentElement._children).toBeDefined();
		expect(fakeDocumentElement._children.props.children[0]).toBe(vnode);
		expect(fakeDocument._children).toBeUndefined();
		expect(diff.mock.calls[0][0]).toBe(fakeDocumentElement);
		expect(diff.mock.calls[0][10]).toBe(fakeDocumentElement.ownerDocument);
	});

	it('invokes options._root with vnode and parentDom', () => {
		const root = vi.fn();
		options._root = root;
		const parent = makeParent();
		const vnode = { type: 'div', props: {}, _flags: 0 };
		render(vnode, parent);

		expect(root).toHaveBeenCalledTimes(1);
		expect(root).toHaveBeenCalledWith(vnode, parent);
	});

	it('invokes options._root with the documentElement when given document', () => {
		const root = vi.fn();
		options._root = root;
		const vnode = { type: 'div', props: {}, _flags: 0 };
		render(vnode, fakeDocument);
		expect(root).toHaveBeenCalledWith(vnode, fakeDocumentElement);
	});

	it('handles a null vnode (unmount) using the previous tree', () => {
		const parent = makeParent();
		render({ type: 'div', props: {}, _flags: 0 }, parent);
		const prev = parent._children;

		render(null, parent);
		const args = diff.mock.calls[1];
		expect(args[2]).toBe(prev);
		expect(args[8]).toBeFalsy();
		expect(parent._children.props.children).toEqual([null]);
	});
});
