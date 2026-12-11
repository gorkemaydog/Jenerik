// Film şeridi görünümlü SVG harf çarkı.

const NS = 'http://www.w3.org/2000/svg';
const SIZE = 600;
const C = SIZE / 2;
const R = 248;

function el(name, attrs) {
  const node = document.createElementNS(NS, name);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  return node;
}

export function createWheel(container, letters) {
  const svg = el('svg', { viewBox: `0 0 ${SIZE} ${SIZE}`, class: 'wheel', role: 'img', 'aria-label': 'Harf çarkı' });

  // Film şeridi halkası
  svg.appendChild(el('circle', { cx: C, cy: C, r: R, class: 'strip' }));

  // Makara delikleri (iç ve dış)
  const holes = 72;
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * Math.PI * 2;
    [R + 39, R - 39].forEach((rr) => {
      const x = C + rr * Math.sin(a);
      const y = C - rr * Math.cos(a);
      const deg = (a * 180) / Math.PI;
      svg.appendChild(el('rect', {
        x: x - 4, y: y - 3, width: 8, height: 6, rx: 1.5,
        class: 'sprocket', transform: `rotate(${deg} ${x} ${y})`,
      }));
    });
  }

  // Harf kareleri
  const cells = letters.map((letter, i) => {
    const a = (i / letters.length) * Math.PI * 2;
    const x = C + R * Math.sin(a);
    const y = C - R * Math.cos(a);
    const g = el('g', { class: 'cell pending', transform: `translate(${x} ${y})` });
    g.appendChild(el('rect', { x: -23, y: -23, width: 46, height: 46, rx: 8 }));
    const t = el('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', y: 1 });
    t.textContent = letter;
    g.appendChild(t);
    svg.appendChild(g);
    return g;
  });

  container.prepend(svg);

  return {
    update(statuses, current, finished) {
      cells.forEach((cell, i) => {
        const isCurrent = !finished && i === current;
        cell.setAttribute('class', `cell ${statuses[i]}${isCurrent ? ' current' : ''}`);
      });
    },
  };
}
