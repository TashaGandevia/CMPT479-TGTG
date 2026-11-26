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
		firstChild: null,
		childNodes: [],
		ownerDocument: { fake: 'ownerDocument' },
		...extra
	};
}

describe('render', () => {
	let fakeDocument;
	let originalRoot;

	beforeEach(() => {
		fakeDocument = { documentElement: makeParent({ isDocEl: true }) };
		vi.stubGlobal('document', fakeDocument);
		diff.mockClear();
		commitRoot.mockClear();
		originalRoot = options._root;
		options._root = undefined;
	});

	afterEach(() => {
		options._root = originalRoot;
		vi.unstubAllGlobals();
	});

	it('stores a Fragment wrapping the vnode on parentDom._children', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(parent._children).toBeDefined();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);
		expect(parent._children.props.children[0]).toBe(vnode);
	});

	it('calls diff with the expected arguments on first render', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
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
		expect(args[7]).toBe(parent.firstChild);
		expect(args[8]).toBeFalsy();
		expect(Array.isArray(args[9])).toBe(true);
		expect(args[10]).toBe(parent.ownerDocument);
	});

	it('passes existing DOM children as excess DOM children when mounting', () => {
		const a = { n: 'a' };
		const b = { n: 'b' };
		const parent = makeParent({
			firstChild: a,
			childNodes: [a, b]
		});
		render({ type: 'div', props: {} }, parent);

		const args = diff.mock.calls[0];
		expect(args[5]).toEqual([a, b]);
		expect(args[5]).not.toBe(parent.childNodes);
		expect(args[7]).toBe(a);
	});

	it('uses the previous tree as old vnode on subsequent renders', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);
		const first = parent._children;
		first._dom = { fake: 'dom' };

		const existing = { n: 'x' };
		parent.firstChild = existing;
		parent.childNodes = [existing];

		render({ type: 'span', props: {} }, parent);

		expect(parent._children).not.toBe(first);
		const args = diff.mock.calls[1];
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(first);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(first._dom);
	});

	it('passes commitQueue and refQueue to commitRoot', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);

		const diffArgs = diff.mock.calls[0];
		expect(commitRoot).toHaveBeenCalledTimes(1);
		const cArgs = commitRoot.mock.calls[0];
		expect(cArgs[0]).toBe(diffArgs[6]);
		expect(cArgs[1]).toBe(parent._children);
		expect(cArgs[2]).toBe(diffArgs[9]);
	});

	it('calls commitRoot after diff', () => {
		const order = [];
		diff.mockImplementationOnce(() => order.push('diff'));
		commitRoot.mockImplementationOnce(() => order.push('commit'));
		render({ type: 'div', props: {} }, makeParent());
		expect(order).toEqual(['diff', 'commit']);
	});

	it('renders into document.documentElement when parentDom is document', () => {
		const vnode = { type: 'div', props: {} };
		render(vnode, fakeDocument);

		const docEl = fakeDocument.documentElement;
		expect(docEl._children).toBeDefined();
		expect(docEl._children.props.children[0]).toBe(vnode);
		expect(diff.mock.calls[0][0]).toBe(docEl);
		expect(fakeDocument._children).toBeUndefined();
	});

	it('invokes options._root with vnode and parentDom', () => {
		const spy = vi.fn();
		options._root = spy;
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy).toHaveBeenCalledWith(vnode, parent);
	});

	it('passes documentElement to options._root when document is given', () => {
		const spy = vi.fn();
		options._root = spy;
		const vnode = { type: 'div', props: {} };
		render(vnode, fakeDocument);
		expect(spy).toHaveBeenCalledWith(vnode, fakeDocument.documentElement);
	});

	it('ignores the previous tree and hydrates when MODE_HYDRATE flag is set', () => {
		const parent = makeParent();
		const previous = { _dom: { prev: true } };
		parent._children = previous;
		const child = { n: 'c' };
		parent.firstChild = child;
		parent.childNodes = [child];

		const vnode = { type: 'div', props: {}, _flags: MODE_HYDRATE };
		render(vnode, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([child]);
		expect(args[7]).toBe(child);
		expect(args[8]).toBeTruthy();
		expect(parent._children).not.toBe(previous);
	});

	it('does not hydrate when vnode has no hydrate flag', () => {
		const parent = makeParent();
		render({ type: 'div', props: {}, _flags: 0 }, parent);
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
