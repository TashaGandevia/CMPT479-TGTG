import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom() {
	return {
		style: {
			setProperty: vi.fn()
		}
	};
}

describe('setStyle (via setProperty with name "style")', () => {
	it('assigns regular style keys directly on the style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', width: '10px' }, null);
		expect(dom.style.color).toBe('red');
		expect(dom.style.width).toBe('10px');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('uses style.setProperty for keys starting with "-"', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--main-color': 'blue' }, null);
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith(
			'--main-color',
			'blue'
		);
		expect(dom.style['--main-color']).toBeUndefined();
	});

	it('passes vendor-prefixed "-" keys through setProperty', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '-webkit-foo': 'bar' }, null);
		expect(dom.style.setProperty).toHaveBeenCalledWith('-webkit-foo', 'bar');
	});

	it('sets a regular key to empty string when value is null', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: null }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('sets a regular key to empty string when value is undefined', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: undefined }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('sets a custom property to empty string when value is null', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': null }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('sets a custom property to empty string when value is undefined', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': undefined }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('clears regular keys removed from the old style object', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		dom.style.width = '5px';
		setProperty(dom, 'style', { width: '5px' }, { color: 'red', width: '5px' });
		expect(dom.style.color).toBe('');
		expect(dom.style.width).toBe('5px');
	});

	it('clears custom properties removed from the old style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', {}, { '--gone': 'x' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--gone', '');
	});

	it('clears all old keys when new value is null', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', null, { color: 'red', '--a': '1' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--a', '');
	});

	it('does not touch keys whose value is unchanged', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		dom.style.setProperty.mockClear();
		setProperty(
			dom,
			'style',
			{ color: 'red', '--a': '1' },
			{ color: 'red', '--a': '1' }
		);
		expect(dom.style.setProperty).not.toHaveBeenCalled();
		expect(dom.style.color).toBe('red');
	});

	it('updates keys whose value changed', () => {
		const dom = makeDom();
		setProperty(
			dom,
			'style',
			{ color: 'blue', '--a': '2' },
			{ color: 'red', '--a': '1' }
		);
		expect(dom.style.color).toBe('blue');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--a', '2');
	});

	it('assigns falsy but non-null values (0 and empty string) as-is', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { opacity: 0, margin: '' }, null);
		expect(dom.style.opacity).toBe(0);
		expect(dom.style.margin).toBe('');
	});

	it('passes a falsy non-null value to setProperty for custom properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--n': 0 }, null);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--n', 0);
	});

	it('uses cssText when value is a string and does not call setStyle paths', () => {
		const dom = makeDom();
		setProperty(dom, 'style', 'color: red', null);
		expect(dom.style.cssText).toBe('color: red');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('resets cssText when old value was a string and new is an object', () => {
		const dom = makeDom();
		dom.style.cssText = 'color: red';
		setProperty(dom, 'style', { width: '1px' }, 'color: red');
		expect(dom.style.cssText).toBe('');
		expect(dom.style.width).toBe('1px');
	});
});
