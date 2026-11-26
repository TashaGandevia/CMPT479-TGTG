import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component', () => ({
	resetRenderCount: vi.fn()
}));

import { _catchError } from '../src/diff/catch-error.js';
import { resetRenderCount } from '../src/component';
import {
	COMPONENT_DIRTY,
	COMPONENT_PENDING_ERROR,
	COMPONENT_PROCESSING_EXCEPTION,
	COMPONENT_FORCE
} from '../src/constants';

/**
 * Create a fake component.
 * setState marks the component dirty (like a real setState enqueueing a render)
 */
function makeComponent({
	getDerivedStateFromError,
	componentDidCatch,
	markDirty = true,
	bits = 0
} = {}) {
	const ctor = function () {};
	if (getDerivedStateFromError) {
		ctor.getDerivedStateFromError = getDerivedStateFromError;
	}
	const component = {
		constructor: ctor,
		_bits: bits,
		setState: vi.fn(function () {
			if (markDirty) component._bits |= COMPONENT_DIRTY;
		})
	};
	if (componentDidCatch) component.componentDidCatch = componentDidCatch;
	return component;
}

/** Build a chain of vnodes; returns [leaf, ...ancestors] */
function makeTree(components) {
	// components: array from outermost (root) to innermost parent; null = no component
	let parent = null;
	const nodes = [];
	for (const c of components) {
		const node = { _parent: parent, _component: c };
		nodes.push(node);
		parent = node;
	}
	const leaf = { _parent: parent, _component: null };
	return { leaf, nodes };
}

describe('_catchError', () => {
	beforeEach(() => {
		resetRenderCount.mockClear();
	});

	it('rethrows the error and resets render count when there is no parent', () => {
		const err = new Error('boom');
		const vnode = { _parent: null, _component: null };
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('rethrows when no ancestor is an error boundary', () => {
		const err = new Error('boom');
		const comp = makeComponent();
		const { leaf } = makeTree([comp, null]);
		expect(() => _catchError(err, leaf, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
		expect(comp.setState).not.toHaveBeenCalled();
		// still marked with force flag while being inspected
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});

	it('does not inspect the failing vnode itself, only its ancestors', () => {
		const err = new Error('boom');
		const own = makeComponent({ componentDidCatch: vi.fn() });
		const vnode = { _parent: null, _component: own };
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(own.componentDidCatch).not.toHaveBeenCalled();
	});

	it('handles error with getDerivedStateFromError', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(e => ({ error: e }));
		const boundary = makeComponent({ getDerivedStateFromError: gdsfe });
		const { leaf } = makeTree([boundary]);

		const result = _catchError(err, leaf, {});

		expect(result).toBeUndefined();
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(boundary.setState).toHaveBeenCalledWith({ error: err });
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('handles error with componentDidCatch and passes errorInfo', () => {
		const err = new Error('boom');
		const info = { componentStack: 'stack' };
		const boundary = makeComponent({ componentDidCatch: vi.fn() });
		// componentDidCatch alone doesn't set dirty; simulate setState in it
		boundary.componentDidCatch = vi.fn(() => {
			boundary._bits |= COMPONENT_DIRTY;
		});
		const { leaf } = makeTree([boundary]);

		expect(_catchError(err, leaf, {}, info)).toBeUndefined();
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(err, info);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('passes an empty object as errorInfo when none is given', () => {
		const err = new Error('boom');
		const boundary = makeComponent();
		boundary.componentDidCatch = vi.fn(() => {
			boundary._bits |= COMPONENT_DIRTY;
		});
		const { leaf } = makeTree([boundary]);

		_catchError(err, leaf, {});
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(err, {});
	});

	it('calls both getDerivedStateFromError and componentDidCatch when present', () => {
		const err = new Error('boom');
		const order = [];
		const boundary = makeComponent({
			getDerivedStateFromError: () => {
				order.push('gdsfe');
				return { failed: true };
			}
		});
		boundary.componentDidCatch = vi.fn(() => order.push('cdc'));
		const { leaf } = makeTree([boundary]);

		_catchError(err, leaf, {});
		expect(order).toEqual(['gdsfe', 'cdc']);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('walks past non-component vnodes to find the boundary', () => {
		const err = new Error('boom');
		const boundary = makeComponent({ getDerivedStateFromError: () => ({}) });
		const { leaf } = makeTree([boundary, null, null]);

		expect(_catchError(err, leaf, {})).toBeUndefined();
		expect(boundary.setState).toHaveBeenCalledTimes(1);
	});

	it('uses the nearest boundary and does not call outer ones when handled', () => {
		const err = new Error('boom');
		const outer = makeComponent({ getDerivedStateFromError: vi.fn(() => ({})) });
		const inner = makeComponent({ getDerivedStateFromError: vi.fn(() => ({})) });
		const { leaf } = makeTree([outer, inner]);

		_catchError(err, leaf, {});
		expect(inner.setState).toHaveBeenCalled();
		expect(outer.setState).not.toHaveBeenCalled();
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});

	it('continues to outer boundary if inner one did not become dirty', () => {
		const err = new Error('boom');
		const outer = makeComponent({ getDerivedStateFromError: () => ({ o: 1 }) });
		const inner = makeComponent({
			getDerivedStateFromError: () => ({ i: 1 }),
			markDirty: false
		});
		const { leaf } = makeTree([outer, inner]);

		expect(_catchError(err, leaf, {})).toBeUndefined();
		expect(inner.setState).toHaveBeenCalled();
		expect(inner._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(outer.setState).toHaveBeenCalledWith({ o: 1 });
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('skips components that are already processing an exception', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({}));
		const boundary = makeComponent({
			getDerivedStateFromError: gdsfe,
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		const { leaf } = makeTree([boundary]);

		expect(() => _catchError(err, leaf, {})).toThrow(err);
		expect(gdsfe).not.toHaveBeenCalled();
		expect(boundary.setState).not.toHaveBeenCalled();
		expect(boundary._bits & COMPONENT_FORCE).toBeFalsy();
	});

	it('passes a new error thrown by a boundary to the next boundary', () => {
		const err = new Error('original');
		const err2 = new Error('from boundary');
		const outerCatch = vi.fn();
		const outer = makeComponent();
		outer.componentDidCatch = vi.fn((e, info) => {
			outerCatch(e);
			outer._bits |= COMPONENT_DIRTY;
		});
		const inner = makeComponent({
			getDerivedStateFromError: () => {
				throw err2;
			}
		});
		const { leaf } = makeTree([outer, inner]);

		expect(_catchError(err, leaf, {})).toBeUndefined();
		expect(outerCatch).toHaveBeenCalledWith(err2);
		expect(inner._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('throws the error produced by a boundary if nobody else handles it', () => {
		const err = new Error('original');
		const err2 = new Error('from boundary');
		const inner = makeComponent();
		inner.componentDidCatch = () => {
			throw err2;
		};
		const { leaf } = makeTree([inner]);

		expect(() => _catchError(err, leaf, {})).toThrow(err2);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not call getDerivedStateFromError when it is not defined', () => {
		const err = new Error('boom');
		const comp = makeComponent();
		const { leaf } = makeTree([comp]);
		expect(() => _catchError(err, leaf, {})).toThrow(err);
		expect(comp.setState).not.toHaveBeenCalled();
	});
});
