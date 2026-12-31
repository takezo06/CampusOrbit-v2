import { DRIVER_PHOTO_MAX_BYTES } from '@shared/rules';
import { expect, it, vi } from 'vitest';
import { cropSquare, encodePhoto, shrinkPhoto } from './shrinkPhoto';

it.each([
  ['a wide photo', 4000, 3000, { x: 500, y: 0, side: 3000, size: 640 }],
  ['a tall photo', 3000, 4000, { x: 0, y: 500, side: 3000, size: 640 }],
  ['a small picture, which is not enlarged', 301, 200, { x: 50, y: 0, side: 200, size: 200 }],
])('cuts the middle square out of %s', (_, width, height, square) => {
  expect(cropSquare(width, height)).toEqual(square);
});

/** A canvas that can make some types. sizeOf(quality) is how many bytes it then makes. */
const fakeCanvas = (types, sizeOf = () => 1000) => ({
  toBlob: vi.fn((done, type, quality) => {
    const made = types.includes(type) ? type : 'image/png';
    done({ type: made, size: sizeOf(quality) });
  }),
});

it('makes WebP, and JPEG where the browser cannot', async () => {
  expect((await encodePhoto(fakeCanvas(['image/webp', 'image/jpeg']))).type).toBe('image/webp');
  expect((await encodePhoto(fakeCanvas(['image/jpeg']))).type).toBe('image/jpeg');
});

it('lowers the quality only until the file is small enough', async () => {
  const canvas = fakeCanvas(['image/webp'], (quality) => DRIVER_PHOTO_MAX_BYTES * (quality > 0.7 ? 2 : 1));
  expect((await encodePhoto(canvas)).size).toBe(DRIVER_PHOTO_MAX_BYTES);
  expect(canvas.toBlob).toHaveBeenCalledTimes(3);
});

it('never answers with a file that is too big', async () => {
  const canvas = fakeCanvas(['image/webp'], () => DRIVER_PHOTO_MAX_BYTES + 1);
  await expect(encodePhoto(canvas)).rejects.toThrow('could not be made small enough');
});

/** Stands in for the canvas of a browser and lists what is painted on it. */
function stubCanvas() {
  const painted = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillRect: (...area) => painted.push(['white', ...area]),
    drawImage: (picture, ...area) => painted.push([picture, ...area]),
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) => done(new Blob(['photo'], { type })));
  return painted;
}

const file = new File(['x'], 'ben.jpg', { type: 'image/jpeg' });

it('paints white behind the square, and gives base64 with and without the data: part', async () => {
  const painted = stubCanvas();
  const bitmap = { width: 1000, height: 800, close: vi.fn() };
  vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap));
  expect(await shrinkPhoto(file)).toEqual({ base64: btoa('photo'), preview: `data:image/webp;base64,${btoa('photo')}` });
  expect(painted).toEqual([['white', 0, 0, 640, 640], [bitmap, 100, 0, 800, 800, 0, 0, 640, 640]]);
  expect(bitmap.close).toHaveBeenCalled();
});

it.each([
  ['is missing', undefined],
  ['fails', () => Promise.reject(new Error('no'))],
])('reads the picture through a data: address when createImageBitmap %s', async (_, createImageBitmap) => {
  const painted = stubCanvas();
  vi.stubGlobal('createImageBitmap', createImageBitmap);
  class FakeImage {
    naturalWidth = 300;
    naturalHeight = 300;
    decode = async () => {};
  }
  vi.stubGlobal('Image', FakeImage);
  await shrinkPhoto(file);
  expect(painted[1][0].src).toBe(`data:image/jpeg;base64,${btoa('x')}`);
});

it('says what to do about a file that is not a picture', async () => {
  vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('no')));
  vi.stubGlobal('Image', class {
    decode = () => Promise.reject(new Error('no'));
  });
  await expect(shrinkPhoto(file)).rejects.toThrow('This picture could not be read. Try a JPEG or PNG photo.');
});
