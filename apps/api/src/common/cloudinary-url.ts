// Ảnh shop (banner/logo) chỉ nhận link do chính API upload lên Cloudinary của MarketUp:
// link ngoài có thể chết, bị đổi nội dung, hoặc dùng để theo dõi người xem storefront.
export function isOwnCloudinaryImage(
  url: string,
  cloudName: string | undefined,
): boolean {
  if (!cloudName) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  return (
    parsed.protocol === 'https:' &&
    parsed.hostname === 'res.cloudinary.com' &&
    parsed.pathname.startsWith(`/${cloudName}/image/upload/`) &&
    !parsed.username &&
    !parsed.password
  );
}

// public_id của ảnh do MarketUp upload, để xoá khi ảnh bị thay hoặc sản phẩm bị xoá.
// Chỉ nhận ảnh nằm trong thư mục của môi trường này (CLOUDINARY_FOLDER) → không bao giờ xoá nhầm ảnh
// của môi trường khác dùng chung tài khoản Cloudinary, hay ảnh ngoài (Unsplash trong seed).
// VD: https://res.cloudinary.com/<cloud>/image/upload/v1712/marketup/abc.webp → marketup/abc
export function ownCloudinaryPublicId(
  url: string,
  cloudName: string | undefined,
  folder: string,
): string | null {
  if (!isOwnCloudinaryImage(url, cloudName)) return null;
  const path = decodeURIComponent(new URL(url).pathname).slice(
    `/${cloudName}/image/upload/`.length,
  );
  const publicId = path.replace(/^v\d+\//, '').replace(/\.[a-z0-9]+$/i, '');
  return publicId.startsWith(`${folder}/`) ? publicId : null;
}
