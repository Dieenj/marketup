import { ConfigService } from '@nestjs/config';
import { ShopService } from './shop.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { CloudinaryProvider } from '../upload/cloudinary.provider';

// Đổi/gỡ logo hoặc banner → ảnh cũ bị xoá khỏi Cloudinary
const base = 'https://res.cloudinary.com/c/image/upload/v1/marketup';
const OLD_BANNER = `${base}/banner-old.webp`;
const NEW_BANNER = `${base}/banner-new.webp`;
const LOGO = `${base}/logo.webp`;

function setup(bannerUrl = OLD_BANNER) {
  const shop = {
    id: 's1',
    ownerId: 'u1',
    bannerUrl,
    logoUrl: LOGO,
  };
  const prisma = {
    shop: {
      findUnique: jest.fn().mockResolvedValue(shop),
      update: jest.fn().mockResolvedValue(shop),
    },
  };
  const cloudinary = { deleteImages: jest.fn() };
  const service = new ShopService(
    prisma as unknown as PrismaService,
    new ConfigService({ CLOUDINARY_CLOUD_NAME: 'c' }),
    cloudinary as unknown as CloudinaryProvider,
  );
  return { service, cloudinary };
}

describe('shop images on Cloudinary', () => {
  it('deletes the old banner when it is replaced', async () => {
    const { service, cloudinary } = setup();
    await service.update('u1', 's1', { bannerUrl: NEW_BANNER, logoUrl: LOGO });
    expect(cloudinary.deleteImages).toHaveBeenCalledWith([OLD_BANNER]);
  });

  it('deletes the old banner when it is removed', async () => {
    const { service, cloudinary } = setup();
    await service.update('u1', 's1', { bannerUrl: '' });
    expect(cloudinary.deleteImages).toHaveBeenCalledWith([OLD_BANNER]);
  });

  it('keeps images that did not change', async () => {
    const { service, cloudinary } = setup();
    await service.update('u1', 's1', {
      name: 'New name',
      bannerUrl: OLD_BANNER,
    });
    expect(cloudinary.deleteImages).toHaveBeenCalledWith([]);
  });

  it('rejects a new banner that was not uploaded to MarketUp', async () => {
    const { service } = setup();
    await expect(
      service.update('u1', 's1', { bannerUrl: 'https://example.com/b.png' }),
    ).rejects.toThrow('bannerUrl must be an image uploaded to MarketUp');
  });

  it('accepts an unchanged banner from elsewhere (seeded demo shops)', async () => {
    const { service } = setup('https://images.unsplash.com/photo-1?w=1600');
    await expect(
      service.update('u1', 's1', {
        name: 'New name',
        bannerUrl: 'https://images.unsplash.com/photo-1?w=1600',
      }),
    ).resolves.toBeDefined();
  });
});
