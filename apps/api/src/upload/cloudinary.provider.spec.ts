import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryProvider } from './cloudinary.provider';

jest.mock('cloudinary', () => ({
  v2: { config: jest.fn(), uploader: { destroy: jest.fn() } },
}));

const destroy = cloudinary.uploader.destroy as jest.Mock;
const base = 'https://res.cloudinary.com/shop-cloud/image/upload';

describe('CloudinaryProvider.deleteImages', () => {
  const provider = new CloudinaryProvider(
    new ConfigService({
      CLOUDINARY_CLOUD_NAME: 'shop-cloud',
      CLOUDINARY_FOLDER: 'marketup-dev',
    }),
  );

  beforeEach(() => destroy.mockReset().mockResolvedValue({ result: 'ok' }));

  it('deletes each image of this environment once', () => {
    provider.deleteImages([
      `${base}/v1/marketup-dev/a.webp`,
      `${base}/v2/marketup-dev/a.webp`,
      `${base}/v1/marketup-dev/b.jpg`,
      null,
      undefined,
      '',
    ]);
    expect(destroy.mock.calls).toEqual([
      ['marketup-dev/a', { invalidate: true }],
      ['marketup-dev/b', { invalidate: true }],
    ]);
  });

  it('never deletes images outside its folder or cloud', () => {
    provider.deleteImages([
      `${base}/v1/marketup/prod-image.webp`,
      'https://res.cloudinary.com/other/image/upload/v1/marketup-dev/x.webp',
      'https://images.unsplash.com/photo-1',
    ]);
    expect(destroy).not.toHaveBeenCalled();
  });

  it('a failed delete is only logged', async () => {
    destroy.mockRejectedValue(new Error('rate limited'));
    expect(() =>
      provider.deleteImages([`${base}/v1/marketup-dev/a.webp`]),
    ).not.toThrow();
    await new Promise((resolve) => setImmediate(resolve));
  });
});
