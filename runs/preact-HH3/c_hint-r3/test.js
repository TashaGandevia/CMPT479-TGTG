import { describe, it, expect, vi, afterEach } from 'vitest';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { useState, useReducer } from '../hooks/src/index.js';

function createRoot() {
	if (typeof document !== 'undefined') {
		return document.createElement('div');
	}
	// Components in these tests render null, so a bare object is enough
	return { childNodes: [], firstChild: null };
}

describe('updateHookState (via useState / useReducer)', () => {
	let root;

	afterEach(() => {
		if (root) {
			act(() => {
				render(null, root);
			});
			root = null;
		}
	});

	it('does not re-render when state is set to an equal value', () => {
		root = createRoot();
		let renders = 0;
		let setState;
		function Comp() {
			const [v, set] = useState(0);
			setState = set;
			renders++;
			return null;
		}
		act(() => {
			render(h(Comp, {}), root);
		});
		expect(renders).toBe(1);

		act(() => {
			setState(0);
		});
		expect(renders).toBe(1);
	});

	it('re-renders and commits the new value when state changes', () => {
		root = createRoot();
		const seen = [];
		let setState;
		function Comp() {
			const [v, set] = useState(0);
			setState = set;
			seen.push(v);
			return null;
		}
		act(() => {
			render(h(Comp, {}), root);
		});
		act(() => {
			setState(5);
		});
		expect(seen).toEqual([0, 5]);

		act(() => {
			setState(5);
		});
		expect(seen).toEqual([0, 5]);
	});

	it('works with useReducer dispatches', () => {
		root = createRoot();
		const seen = [];
		let dispatch;
		function Comp() {
			const [v, d] = useReducer((s, a) => (a === 'inc' ? s + 1 : s), 0);
			dispatch = d;
			seen.push(v);
			return null;
		}
		act(() => {
			render(h(Comp, {}), root);
		});
		act(() => {
			dispatch('noop');
		});
		expect(seen).toEqual([0]);
		act(() => {
			dispatch('inc');
		});
		expect(seen).toEqual([0, 1]);
	});

	it('re-renders when the props object changes even if state is unchanged', () => {
		root = createRoot();
		let renders = 0;
		function Comp() {
			useState(0);
			renders++;
			return null;
		}
		act(() => {
			render(h(Comp, { n: 1 }), root);
		});
		expect(renders).toBe(1);
		act(() => {
			render(h(Comp, { n: 2 }), root);
		});
		expect(renders).toBe(2);
	});

	it('re-renders on a plain setState({}) when no hook has a pending value', () => {
		root = createRoot();
		let renders = 0;
		let inst;
		function Comp() {
			inst = this;
			useState(0);
			renders++;
			return null;
		}
		act(() => {
			render(h(Comp, {}), root);
		});
		expect(renders).toBe(1);
		act(() => {
			inst.setState({});
		});
		expect(renders).toBe(2);
	});

	it('skips re-render when a pending update is reverted to the original value', () => {
		root = createRoot();
		const seen = [];
		let setState;
		function Comp() {
			const [v, set] = useState(0);
			setState = set;
			seen.push(v);
			return null;
		}
		act(() => {
			render(h(Comp, {}), root);
		});
		act(() => {
			setState(p => p + 1);
			setState(p => p - 1);
		});
		expect(seen).toEqual([0]);

		// state is still consistent afterwards
		act(() => {
			setState(p => p + 1);
		});
		expect(seen).toEqual([0, 1]);
	});

	it('processes all hooks with pending values and re-renders if any changed', () => {
		root = createRoot();
		const seen = [];
		let setA, setB;
		function Comp() {
			const [a, sa] = useState(0);
			const [b, sb] = useState(0);
			setA = sa;
			setB = sb;
			seen.push([a, b]);
			return null;
		}
		act(() => {
			render(h(Comp, {}), root);
		});
		act(() => {
			setA(p => p + 1);
			setA(p => p - 1);
			setB(p => p + 1);
		});
		expect(seen).toEqual([
			[0, 0],
			[0, 1]
		]);
	});

	it('clears pending values so later no-op updates do not re-render', () => {
		root = createRoot();
		let renders = 0;
		let setA, setB;
		function Comp() {
			const [, sa] = useState(0);
			const [, sb] = useState(0);
			setA = sa;
			setB = sb;
			renders++;
			return null;
		}
		act(() => {
			render(h(Comp, {}), root);
		});
		act(() => {
			setA(1);
			setB(1);
		});
		expect(renders).toBe(2);
		act(() => {
			setA(1);
			setB(1);
		});
		expect(renders).toBe(2);
	});

	describe('with a previously defined shouldComponentUpdate', () => {
		function makeComp(scu, seen) {
			let inst;
			let setState;
			function Comp() {
				if (!inst) {
					this.shouldComponentUpdate = scu;
				}
				inst = this;
				const [v, set] = useState(0);
				setState = set;
				seen.push(v);
				return null;
			}
			return {
				Comp,
				getInst: () => inst,
				getSet: () => setState
			};
		}

		it('calls the previous shouldComponentUpdate with props, state and context', () => {
			root = createRoot();
			root = root;
			const scu = vi.fn(() => false);
			const seen = [];
			const { Comp, getInst } = makeComp(scu, seen);
			act(() => {
				render(h(Comp, {}), root);
			});
			act(() => {
				getInst().setState({});
			});
			expect(scu).toHaveBeenCalled();
			const args = scu.mock.calls[0];
			expect(args[0]).toBe(getInst().props);
			expect(args.length).toBe(3);
		});

		it('re-renders when previous sCU returns false but a hook value changed', () => {
			root = createRoot();
			const scu = vi.fn(() => false);
			const seen = [];
			const { Comp, getSet } = makeComp(scu, seen);
			act(() => {
				render(h(Comp, {}), root);
			});
			act(() => {
				getSet()(3);
			});
			expect(seen).toEqual([0, 3]);
		});

		it('does not re-render when previous sCU returns false and nothing changed', () => {
			root = createRoot();
			const scu = vi.fn(() => false);
			const seen = [];
			const { Comp, getSet } = makeComp(scu, seen);
			act(() => {
				render(h(Comp, {}), root);
			});
			act(() => {
				getSet()(p => p + 1);
				getSet()(p => p - 1);
			});
			expect(seen).toEqual([0]);
		});

		it('re-renders when previous sCU returns true even if hook value reverted', () => {
			root = createRoot();
			const scu = vi.fn(() => true);
			const seen = [];
			const { Comp, getSet } = makeComp(scu, seen);
			act(() => {
				render(h(Comp, {}), root);
			});
			act(() => {
				getSet()(p => p + 1);
				getSet()(p => p - 1);
			});
			expect(seen).toEqual([0, 0]);
		});
	});
});
