import { describe, it, expect, vi, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({ hydrating: false, hydrate_node: null }));

vi.mock('../packages/svelte/src/internal/client/dom/hydration.js', async (importOriginal) => {
	const actual = await importOriginal();
	const mod = {};
	for (const k of Object.keys(actual)) {
		if (!['hydrating', 'hydrate_node', 'set_hydrate_node'].includes(k)) {
			mod[k] = actual[k];
		}
	}
	Object.defineProperty(mod, 'hydrating', { get: () => state.hydrating, enumerable: true });
	Object.defineProperty(mod, 'hydrate_node', { get: () => state.hydrate_node, enumerable: true });
	mod.set_hydrate_node = (node) => {
		state.hydrate_node = node;
	};
	return mod;
});

function define(name, value) {
	Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}

class FakeNode {
	constructor() {
		this._children = [];
		this._parent = null;
		this.nodeType = 1;
	}
	get firstChild() {
		return this._children[0] ?? null;
	}
	get nextSibling() {
		if (!this._parent) return null;
		var siblings = this._parent._children;
		return siblings[siblings.indexOf(this) + 1] ?? null;
	}
	appendChild(child) {
		if (child._parent) child.remove();
		child._parent = this;
		this._children.push(child);
		return child;
	}
	before(...nodes) {
		var parent = this._parent;
		if (!parent) return;
		for (var n of nodes) {
			if (n._parent) n.remove();
			var idx = parent._children.indexOf(this);
			parent._children.splice(idx, 0, n);
			n._parent = parent;
		}
	}
	remove() {
		if (!this._parent) return;
		var siblings = this._parent._children;
		siblings.splice(siblings.indexOf(this), 1);
		this._parent = null;
	}
}

class FakeElement extends FakeNode {
	constructor(tag) {
		super();
		this.nodeType = 1;
		this.tagName = String(tag).toUpperCase();
	}
}

class FakeText extends FakeNode {
	constructor(data = '') {
		super();
		this.nodeType = 3;
		this.data = String(data);
	}
	get nodeValue() {
		return this.data;
	}
	set nodeValue(v) {
		this.data = String(v);
	}
}

var fake_document = {
	createTextNode: (d) => new FakeText(d),
	createElement: (t) => new FakeElement(t),
	createComment: () => new FakeNode()
};

define('Node', FakeNode);
define('Element', FakeElement);
define('Text', FakeText);
define('document', fake_document);
define('window', globalThis);
define('navigator', { userAgent: 'vitest' });

const { child, init_operations } = await import(
	'../packages/svelte/src/internal/client/dom/operations.js'
);

init_operations();

describe('child', () => {
	beforeEach(() => {
		state.hydrating = false;
		state.hydrate_node = null;
	});

	describe('when not hydrating', () => {
		it('returns the first child of the node', () => {
			var parent = new FakeElement('div');
			var a = new FakeElement('span');
			var b = new FakeText('hi');
			parent.appendChild(a);
			parent.appendChild(b);

			expect(child(parent, false)).toBe(a);
		});

		it('returns null when the node has no children and does not modify it', () => {
			var parent = new FakeElement('div');
			expect(child(parent, true)).toBe(null);
			expect(parent._children.length).toBe(0);
		});

		it('does not change hydrate_node', () => {
			var parent = new FakeElement('div');
			parent.appendChild(new FakeElement('span'));
			state.hydrate_node = parent;
			child(parent, false);
			expect(state.hydrate_node).toBe(parent);
		});
	});

	describe('when hydrating', () => {
		it('returns the first child of hydrate_node and sets it as hydrate_node', () => {
			var parent = new FakeElement('div');
			var a = new FakeElement('span');
			parent.appendChild(a);
			parent.appendChild(new FakeElement('b'));
			state.hydrating = true;
			state.hydrate_node = parent;

			var result = child(parent, false);

			expect(result).toBe(a);
			expect(state.hydrate_node).toBe(a);
		});

		it('uses hydrate_node rather than the passed node', () => {
			var other = new FakeElement('section');
			var parent = new FakeElement('div');
			var a = new FakeElement('span');
			parent.appendChild(a);
			state.hydrating = true;
			state.hydrate_node = parent;

			expect(child(other, false)).toBe(a);
		});

		it('appends an empty text node when there is no child', () => {
			var parent = new FakeElement('p');
			state.hydrating = true;
			state.hydrate_node = parent;

			var result = child(parent, false);

			expect(result.nodeType).toBe(3);
			expect(result.data).toBe('');
			expect(parent._children).toEqual([result]);
			expect(state.hydrate_node).toBe(result);
		});

		it('appends an empty text node when there is no child and is_text is true', () => {
			var parent = new FakeElement('p');
			state.hydrating = true;
			state.hydrate_node = parent;

			var result = child(parent, true);

			expect(result.nodeType).toBe(3);
			expect(parent._children).toEqual([result]);
			expect(state.hydrate_node).toBe(result);
		});

		it('inserts a new text node before a non-text first child when is_text is true', () => {
			var parent = new FakeElement('div');
			var el = new FakeElement('span');
			parent.appendChild(el);
			state.hydrating = true;
			state.hydrate_node = parent;

			var result = child(parent, true);

			expect(result).not.toBe(el);
			expect(result.nodeType).toBe(3);
			expect(result.data).toBe('');
			expect(parent._children).toEqual([result, el]);
			expect(state.hydrate_node).toBe(result);
		});

		it('returns an existing text first child when is_text is true', () => {
			var parent = new FakeElement('div');
			var text = new FakeText('hello');
			parent.appendChild(text);
			state.hydrating = true;
			state.hydrate_node = parent;

			var result = child(parent, true);

			expect(result).toBe(text);
			expect(result.data).toBe('hello');
			expect(state.hydrate_node).toBe(text);
			expect(parent._children[0]).toBe(text);
		});

		it('returns a text first child unchanged when is_text is false', () => {
			var parent = new FakeElement('div');
			var text = new FakeText('hello');
			parent.appendChild(text);
			state.hydrating = true;
			state.hydrate_node = parent;

			expect(child(parent, false)).toBe(text);
			expect(state.hydrate_node).toBe(text);
		});
	});
});
