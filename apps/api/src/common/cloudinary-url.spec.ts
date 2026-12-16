import { isOwnCloudinaryImage, ownCloudinaryPublicId } from './cloudinary-url';

describe('isOwnCloudinaryImage', () => {
  const cloud = 'marketup-prod';

  it('accepts images uploaded to our cloud', () => {
    expect(
      isOwnCloudinaryImage(
        'https://res.cloudinary.com/marketup-prod/image/upload/v1712/marketup/banner.webp',
        cloud,
      ),
    ).toBe(true);
  });

  it.each([
    [
      'another cloud',
      'https://res.cloudinary.com/someone-else/image/upload/x.png',
    ],
    [
      'plain http',
      'http://res.cloudinary.com/marketup-prod/image/upload/x.png',
    ],
    [
      'lookalike host',
      'https://res.cloudinary.com.evil.test/marketup-prod/image/upload/x.png',
    ],
    [
      'credentials trick',
      'https://res.cloudinary.com@evil.test/marketup-prod/image/upload/x.png',
    ],
    [
      'cloud name prefix',
      'https://res.cloudinary.com/marketup-prod-2/image/upload/x.png',
    ],
    [
      'video upload',
      'https://res.cloudinary.com/marketup-prod/video/upload/x.mp4',
    ],
    ['external host', 'https://images.unsplash.com/photo-1'],
    ['not a URL', 'banner.png'],
  ])('rejects %s', (_, url) => {
    expect(isOwnCloudinaryImage(url, cloud)).toBe(false);
  });

  it('rejects everything when Cloudinary is not configured', () => {
    expect(
      isOwnCloudinaryImage(
        'https://res.cloudinary.com/marketup-prod/image/upload/x.png',
        undefined,
      ),
    ).toBe(false);
  });
});

describe('ownCloudinaryPublicId', () => {
  const cloud = 'marketup-prod';
  const base = `https://res.cloudinary.com/${cloud}/image/upload`;

  it('turns an uploaded image URL into its public id', () => {
    expect(
      ownCloudinaryPublicId(
        `${base}/v1712/marketup/abc123.webp`,
        cloud,
        'marketup',
      ),
    ).toBe('marketup/abc123');
    expect(
      ownCloudinaryPublicId(`${base}/marketup/sub/abc.jpg`, cloud, 'marketup'),
    ).toBe('marketup/sub/abc');
  });

  it.each([
    ['another folder', `${base}/v1/marketup-dev/abc.webp`],
    ['folder name prefix', `${base}/v1/marketupx/abc.webp`],
    ['no folder', `${base}/v1/abc.webp`],
    [
      'another cloud',
      'https://res.cloudinary.com/other/image/upload/v1/marketup/a.png',
    ],
    ['external image', 'https://images.unsplash.com/photo-1'],
  ])('ignores %s', (_, url) => {
    expect(ownCloudinaryPublicId(url, cloud, 'marketup')).toBeNull();
  });
});
