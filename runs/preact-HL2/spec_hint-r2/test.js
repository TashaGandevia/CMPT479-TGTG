import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom(initialStyle = {}) {
	const style = Object.assign({}, initialStyle);
	style.setProperty = vi.fn();
	return { style };
}

describe('setStyle (via setProperty with name "style")', () => {
	it('assigns a regular property on the style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red' }, undefined);
		expect(dom.style.color).toBe('red');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('assigns multiple regular properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', width: '10px' }, {});
		expect(dom.style.color).toBe('red');
		expect(dom.style.width).toBe('10px');
	});

	it('sets a regular property to empty string when value is null', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: null }, { color: 'red' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('sets a regular property to empty string when value is undefined', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: undefined }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('clears a regular property removed from the new style object', () => {
		const dom = makeDom({ color: 'red', width: '10px' });
		setProperty(
			dom,
			'style',
			{ width: '10px' },
			{ color: 'red', width: '10px' }
		);
		expect(dom.style.color).toBe('');
		expect(dom.style.width).toBe('10px');
	});

	it('clears all old properties when new value is null', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', null, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('uses style.setProperty for custom properties (starting with "-")', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--main-color': 'blue' }, {});
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'blue');
		expect(dom.style['--main-color']).toBeUndefined();
	});

	it('uses style.setProperty for vendor-prefixed dashed keys', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '-webkit-transition': 'none' }, {});
		expect(dom.style.setProperty).toHaveBeenCalledWith(
			'-webkit-transition',
			'none'
		);
	});

	it('passes empty string to setProperty when custom property value is null', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': null }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('passes empty string to setProperty when custom property value is undefined', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': undefined }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('clears a removed custom property via setProperty with empty string', () => {
		const dom = makeDom();
		setProperty(dom, 'style', {}, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('passes falsy-but-not-null values (0) to setProperty for custom properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--n': 0 }, {});
		expect(dom.style.setProperty).toHaveBeenCalledWith('--n', 0);
	});

	it('assigns falsy-but-not-null values (0) directly for regular properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { opacity: 0 }, {});
		expect(dom.style.opacity).toBe(0);
	});

	it('does not touch properties whose value is unchanged', () => {
		const writes = [];
		const style = {
			setProperty: vi.fn()
		};
		let color = 'red';
		Object.defineProperty(style, 'color', {
			get: () => color,
			set: v => {
				writes.push(v);
				color = v;
			},
			enumerable: true
		});
		const dom = { style };
		setProperty(dom, 'style', { color: 'red' }, { color: 'red' });
		expect(writes).toEqual([]);
	});

	it('updates a property whose value changed', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: 'green' }, { color: 'red' });
		expect(dom.style.color).toBe('green');
	});

	it('handles string style by setting cssText rather than calling setStyle', () => {
		const dom = makeDom();
		setProperty(dom, 'style', 'color: red;', undefined);
		expect(dom.style.cssText).toBe('color: red;');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('resets cssText when old value was a string and applies new object styles', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'blue', '--v': '1' }, 'color: red;');
		expect(dom.style.cssText).toBe('');
		expect(dom.style.color).toBe('blue');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--v', '1');
	});
});
