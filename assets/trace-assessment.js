import {paintSingleLineGuide} from './trace-guide-points.js?v=1';
// Compare the drawing against the expected shape on this round.
const width = 300;
const height = 160;
const size = width * height;

function alphaMask(context, w, h) {
  const data = context.getImageData(0, 0, w, h).data;
  return Uint8Array.from({length: w * h}, (_, i) => Number(data[i * 4 + 3] > 72));
}

function maskOf(canvas, source, destination) {
  const reduced = document.createElement('canvas');
  reduced.width = width;
  reduced.height = height;
  const context = reduced.getContext('2d', {willReadFrequently: true});
  if (source) {
    context.drawImage(canvas, source.x * 2, source.y * 2, source.w * 2, source.h * 2,
      destination.x, destination.y, destination.w, destination.h);
  } else {
    context.drawImage(canvas, 0, 0, width, height);
  }
  return alphaMask(context, width, height);
}

function bounds(mask, w, h) {
  let left = w, top = h, right = -1, bottom = -1;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const x = i % w;
    const y = Math.floor(i / w);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  if (right < 0) return null;
  return {x: left, y: top, w: right - left + 1, h: bottom - top + 1};
}

function distance(mask) {
  const d = Float32Array.from(mask, pixel => pixel ? 0 : 10000);
  const diagonal = Math.SQRT2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (x) d[i] = Math.min(d[i], d[i - 1] + 1);
      if (y) {
        d[i] = Math.min(d[i], d[i - width] + 1);
        if (x) d[i] = Math.min(d[i], d[i - width - 1] + diagonal);
        if (x < width - 1) d[i] = Math.min(d[i], d[i - width + 1] + diagonal);
      }
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      if (x < width - 1) d[i] = Math.min(d[i], d[i + 1] + 1);
      if (y < height - 1) {
        d[i] = Math.min(d[i], d[i + width] + 1);
        if (x < width - 1) d[i] = Math.min(d[i], d[i + width + 1] + diagonal);
        if (x) d[i] = Math.min(d[i], d[i + width - 1] + diagonal);
      }
    }
  }
  return d;
}

function components(mask) {
  const pending = mask.slice();
  const parts = [];
  for (let i = 0; i < size; i++) {
    if (!pending[i]) continue;
    const part = [i];
    pending[i] = 0;
    for (let at = 0; at < part.length; at++) {
      const pixel = part[at];
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const neighbor = pixel + dy * width + dx;
          if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height || !pending[neighbor]) continue;
          pending[neighbor] = 0;
          part.push(neighbor);
        }
      }
    }
    if (part.length >= 2) parts.push(part);
  }
  return parts;
}

function alignWord(canvas, ink, target) {
  const source = bounds(ink, width, height);
  if (!source) return ink;

  // Do not magnify a tap or a single letter part into a full-sized word.
  // Real handwriting should span a meaningful portion of both dimensions.
  if (source.w < target.w * 0.12 || source.h < target.h * 0.12) return ink;

  // Match position and overall size while keeping the proportions of the handwriting.
  const scale = Math.min(target.w / source.w, target.h / source.h);
  const w = Math.min(target.w, source.w * scale * 1.25);
  const h = Math.min(target.h, source.h * scale * 1.25);
  const x = target.x + (target.w - w) / 2;
  const y = target.y + (target.h - h) / 2;
  return maskOf(canvas, source, {x, y, w, h});
}

export function traceGrade(coverage, precision) {
  const percent = Math.round(Math.min(coverage, precision) * 1000) / 10;
  // Handwriting naturally varies in width and placement. This is a forgiving
  // shape check, not a pixel-perfect path test.
  return {percent, pass: coverage >= 0.58 && precision >= 0.45};
}

export function evaluateTrace(guide, inkCanvas) {
  const raw = maskOf(inkCanvas);
  const ink = guide.word ? alignWord(inkCanvas, raw, guide.box) : raw;
  const inkDistance = distance(ink);
  const coverRadius = guide.word ? 10 : 9;
  const precisionRadius = guide.word ? 13 : 12;
  let covered = 0, inside = 0, inkTotal = 0;
  const missed = [];
  for (let i = 0; i < size; i++) {
    if (guide.mask[i]) {
      if (inkDistance[i] <= coverRadius) covered++;
      else missed.push(i);
    }
    if (ink[i]) {
      inkTotal++;
      if (guide.distance[i] <= precisionRadius) inside++;
    }
  }

  let coverage = covered / guide.total;
  const partCoverage = guide.word ? guide.parts.map(part =>
    part.filter(i => inkDistance[i] <= coverRadius).length / part.length) : [];
  const missingPart = partCoverage.some(value => value < 0.25);
  if (guide.word) {
    // Give detached letter shapes and dots a share of the score even when they are small.
    const meanPart = partCoverage.reduce((total, value) => total + value, 0) / partCoverage.length;
    coverage = coverage * 0.3 + meanPart * 0.7;
    // A strong main stroke must not compensate for omitting a whole letter part or dot.
    if (missingPart) coverage = Math.min(coverage, 0.579);
  }
  const precision = inkTotal ? inside / inkTotal : 0;
  return {coverage, precision, missed, missingPart, ...traceGrade(coverage, precision)};
}


export function drawGuide(image, canvas, word = false, imagePath = '') {
  // All alphabet and number guides are precomputed from solid glyph centre-lines.
  // Do NOT skeletonize or dilate the legacy dotted assets: this creates fake loops.
  if (!word && paintSingleLineGuide(canvas, imagePath)) {
    const mask = maskOf(canvas);
    return {mask, word: false, parts: [], box: bounds(mask, width, height),
      distance: distance(mask), total: mask.reduce((total, value) => total + value, 0)};
  }
  const original = document.createElement('canvas');
  original.width = image.naturalWidth;
  original.height = image.naturalHeight;
  const context = original.getContext('2d', {willReadFrequently: true});
  context.drawImage(image, 0, 0);
  const source = bounds(alphaMask(context, original.width, original.height), original.width, original.height);
  if (!source) throw new Error('Empty writing guide');

  const scale = Math.min(516 / source.w, 244 / source.h);
  const w = source.w * scale;
  const h = source.h * scale;
  const out = canvas.getContext('2d');
  out.drawImage(image, source.x, source.y, source.w, source.h,
    (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);

  const mask = maskOf(canvas);
  return {mask, word, parts: word ? components(mask) : [], box: bounds(mask, width, height),
    distance: distance(mask), total: mask.reduce((total, value) => total + value, 0)};
}
