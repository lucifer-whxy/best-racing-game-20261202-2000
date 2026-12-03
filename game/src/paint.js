import { FONT } from './config.js';

// Small canvas primitives shared by the painted scenery and timing board.
export function tools(ctx) {
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function shape(outline, color) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(outline));
  }
  function oval(x, y, rx, ry, color, angle = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  function stroke(path, color, width = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path instanceof Path2D ? path : new Path2D(path));
  }
  function label(value, x, y, size, color, options = {}) {
    const { weight = 'bold', family = FONT, align = 'left' } = options;
    ctx.font = weight + ' ' + size + 'px ' + family;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(String(value), x, y);
  }
  return { rect, shape, oval, stroke, label };
}

export function gradient(ctx, x, y, endX, endY, colors) {
  const paint = ctx.createLinearGradient(x, y, endX, endY);
  colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
  return paint;
}
