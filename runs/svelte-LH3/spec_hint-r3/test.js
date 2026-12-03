import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';

class FakeNode {
	constructor() {
		this.childNodes = [];
		this.parentNode = null;
	}
	get firstChild() {
		return this.childNodes.length > 0 ? this.childNodes[0] : null;
	}
	get nextSibling() {
		if (!this.parentNode) return null;
		var siblings = this.parentNode.childNodes;
		var i = siblings.indexOf(this);
		return i >= 0 && i + 1 < siblings.length ? siblings[i + 1] : null;
	}
	appendChild(child) {
		if (child.parentNode) {
			var old = child.parentNode.childNodes;
			old.splice(old.indexOf(child), 1);
		}
		child.parentNode = this;
		this.childNodes.push(child);
		return child;
	}
	before(...nodes) {
		var parent = this.parentNode;
		if (!parent) return;
		for (var n of nodes) {
			var idx = parent.childNodes.indexOf(this);
			n.parentNode = parent;
			parent.childNodes.splice(idx, 0, n);
		}
	}
}

class FakeElement extends FakeNode {
	constructor(tag = 'div') {
		super();
		this.nodeType = 1;
		this.tagName = tag.toUpperCase();
	}
}

class FakeText extends FakeNode {
	constructor(value = '') {
		super();
		this.nodeType = 3;
		this.nodeValue = value;
	}
	get data() {
		return this.nodeValue;
	}
	set data(v) {
		this.nodeValue = v;
	}
}

let ops;
let hydration;

beforeAll(async () => {
	vi.stubGlobal('Node', FakeNode);
	vi.stubGlobal('Element', FakeElement);
	vi.stubGlobal('Text', FakeText);
	vi.stubGlobal('window', {});
	vi.stubGlobal('document', {
		createTextNode: (v) => new FakeText(v),
		createElement: (t) => new FakeElement(t),
		createComment: () => new FakeNode()
	});
	vi.stubGlobal('navigator', { userAgent: 'test' });

	ops = await import('../packages/svelte/src/internal/client/dom/operations.js');
	hydration = await import('../packages/svelte/src/internal/client/dom/hydration.js');
	ops.init_operations();
});

beforeEach(() => {
	hydration.set_hydrating(false);
});

afterEach(() => {
	hydration.set_hydrating(false);
});

describe('child', () => {
	it('returns the first child when not hydrating, without touching hydrate_node', () => {
		var parent = new FakeElement('p');
		var first = new FakeElement('span');
		var second = new FakeElement('b');
		parent.appendChild(first);
		parent.appendChild(second);

		var other = new FakeElement('div');
		hydration.set_hydrate_node(other);

		expect(ops.child(parent, false)).toBe(first);
		expect(hydration.hydrate_node).toBe(other);
	});

	it('returns null when not hydrating and node has no children', () => {
		var parent = new FakeElement('p');
		expect(ops.child(parent, false)).toBe(null);
		expect(ops.child(parent, true)).toBe(null);
		expect(parent.childNodes.length).toBe(0);
	});

	it('when hydrating, returns first child and updates hydrate_node', () => {
		var parent = new FakeElement('p');
		var first = new FakeElement('span');
		parent.appendChild(first);
		parent.appendChild(new FakeElement('b'));

		hydration.set_hydrate_node(parent);
		hydration.set_hydrating(true);

		var result = ops.child(parent, false);
		expect(result).toBe(first);
		expect(hydration.hydrate_node).toBe(first);
		expect(parent.childNodes.length).toBe(2);
	});

	it('when hydrating with no child, appends an empty text node to hydrate_node', () => {
		var parent = new FakeElement('p');
		hydration.set_hydrate_node(parent);
		hydration.set_hydrating(true);

		var result = ops.child(parent, false);
		expect(parent.childNodes.length).toBe(1);
		expect(result).toBe(parent.childNodes[0]);
		expect(result.nodeType).toBe(3);
		expect(result.nodeValue).toBe('');
		expect(hydration.hydrate_node).toBe(result);
	});

	it('when hydrating with no child and is_text, also creates an empty text node', () => {
		var parent = new FakeElement('p');
		hydration.set_hydrate_node(parent);
		hydration.set_hydrating(true);

		var result = ops.child(parent, true);
		expect(parent.childNodes).toEqual([result]);
		expect(result.nodeType).toBe(3);
		expect(hydration.hydrate_node).toBe(result);
	});

	it('when hydrating with is_text and a non-text first child, inserts a text node before it', () => {
		var parent = new FakeElement('p');
		var el = new FakeElement('span');
		parent.appendChild(el);
		hydration.set_hydrate_node(parent);
		hydration.set_hydrating(true);

		var result = ops.child(parent, true);
		expect(result.nodeType).toBe(3);
		expect(result.nodeValue).toBe('');
		expect(parent.childNodes[0]).toBe(result);
		expect(parent.childNodes[1]).toBe(el);
		expect(hydration.hydrate_node).toBe(result);
	});

	it('when hydrating with is_text and a text first child, returns that text node', () => {
		var parent = new FakeElement('p');
		var text = new FakeText('hello');
		parent.appendChild(text);
		hydration.set_hydrate_node(parent);
		hydration.set_hydrating(true);

		var result = ops.child(parent, true);
		expect(result).toBe(text);
		expect(hydration.hydrate_node).toBe(text);
		expect(parent.childNodes.length).toBe(1);
	});

	it('does not insert a text node for a non-text child when is_text is false', () => {
		var parent = new FakeElement('div');
		var el = new FakeElement('span');
		parent.appendChild(el);
		hydration.set_hydrate_node(parent);
		hydration.set_hydrating(true);

		var result = ops.child(parent, false);
		expect(result).toBe(el);
		expect(parent.childNodes).toEqual([el]);
	});
});
