import { ProductService } from './product.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { CloudinaryProvider } from '../upload/cloudinary.provider';

// Dọn ảnh Cloudinary khi sửa/xoá sản phẩm — Prisma và Cloudinary được giả lập
const OLD_COVER =
  'https://res.cloudinary.com/c/image/upload/v1/marketup/old-cover.webp';
const OLD_SECOND =
  'https://res.cloudinary.com/c/image/upload/v1/marketup/old-second.webp';
const NEW_IMAGE =
  'https://res.cloudinary.com/c/image/upload/v2/marketup/new.webp';
const file = { buffer: Buffer.from('x') } as Express.Multer.File;

function setup({
  imagesInOrders = [] as string[],
  orderCount = 0,
  saveFails = false,
} = {}) {
  const product = {
    id: 'p1',
    shopId: 's1',
    imageUrl: OLD_COVER,
    images: [OLD_COVER, OLD_SECOND],
    shop: { ownerId: 'u1' },
    variants: [],
  };
  const tx = {
    product: {
      update: jest.fn().mockResolvedValue({ ...product, variants: [] }),
    },
  };
  const prisma = {
    product: {
      findUnique: jest.fn().mockResolvedValue(product),
      delete: jest.fn().mockResolvedValue(product),
      update: jest.fn(),
    },
    orderItem: {
      count: jest.fn().mockResolvedValue(orderCount),
      findMany: jest
        .fn()
        .mockResolvedValue(
          imagesInOrders.map((productImage) => ({ productImage })),
        ),
    },
    $transaction: jest.fn((run: (t: typeof tx) => unknown) =>
      saveFails ? Promise.reject(new Error('db down')) : run(tx),
    ),
  };
  const cloudinary = {
    uploadImage: jest.fn().mockResolvedValue(NEW_IMAGE),
    deleteImages: jest.fn(),
  };
  const service = new ProductService(
    prisma as unknown as PrismaService,
    cloudinary as unknown as CloudinaryProvider,
  );
  return { service, prisma, cloudinary };
}

describe('product images on Cloudinary', () => {
  it('deletes the replaced images', async () => {
    const { service, cloudinary } = setup();
    await service.update('u1', 'p1', {}, [file]);
    expect(cloudinary.deleteImages).toHaveBeenCalledWith([
      OLD_COVER,
      OLD_SECOND,
    ]);
  });

  it('keeps a replaced image that an order still shows', async () => {
    const { service, cloudinary } = setup({ imagesInOrders: [OLD_COVER] });
    await service.update('u1', 'p1', {}, [file]);
    expect(cloudinary.deleteImages).toHaveBeenCalledWith([OLD_SECOND]);
  });

  it('touches nothing when no new images are sent', async () => {
    const { service, cloudinary, prisma } = setup();
    await service.update('u1', 'p1', { name: 'Renamed' });
    expect(cloudinary.deleteImages).not.toHaveBeenCalled();
    expect(prisma.orderItem.findMany).not.toHaveBeenCalled();
  });

  it('removes the just-uploaded images when saving fails', async () => {
    const { service, cloudinary } = setup({ saveFails: true });
    await expect(service.update('u1', 'p1', {}, [file])).rejects.toThrow(
      'db down',
    );
    expect(cloudinary.deleteImages).toHaveBeenCalledTimes(1);
    expect(cloudinary.deleteImages).toHaveBeenCalledWith([NEW_IMAGE]);
  });

  it('deletes the images of a product removed for good', async () => {
    const { service, cloudinary } = setup();
    await service.remove('u1', 'p1');
    expect(cloudinary.deleteImages).toHaveBeenCalledWith([
      OLD_COVER,
      OLD_COVER,
      OLD_SECOND,
    ]);
  });

  it('keeps the images of a product that is only hidden (it has orders)', async () => {
    const { service, cloudinary, prisma } = setup({ orderCount: 2 });
    await service.remove('u1', 'p1');
    expect(prisma.product.update).toHaveBeenCalled();
    expect(cloudinary.deleteImages).not.toHaveBeenCalled();
  });
});
