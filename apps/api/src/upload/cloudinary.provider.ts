import { v2 as cloudinary } from 'cloudinary';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ownCloudinaryPublicId } from '../common/cloudinary-url';

@Injectable()
export class CloudinaryProvider {
  private readonly logger = new Logger(CloudinaryProvider.name);
  // Tách thư mục theo môi trường (vd. marketup-dev) để ảnh thử nghiệm không lẫn với ảnh thật
  private readonly folder: string;
  private readonly cloudName: string | undefined;

  constructor(configService: ConfigService) {
    this.cloudName = configService.get<string>('CLOUDINARY_CLOUD_NAME');
    this.folder = configService.get<string>('CLOUDINARY_FOLDER') || 'marketup';
    cloudinary.config({
      cloud_name: this.cloudName,
      api_key: configService.get('CLOUDINARY_API_KEY'),
      api_secret: configService.get('CLOUDINARY_API_SECRET'),
    });
  }

  async uploadImage(file: Express.Multer.File): Promise<string> {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder: this.folder },
        (error, result) => {
          if (error) return reject(new Error(error.message));
          resolve(result!.secure_url);
        },
      );
      uploadStream.end(file.buffer);
    });
  }

  // Xoá ảnh không còn dùng (ảnh bị thay, sản phẩm bị xoá, hoặc vừa upload mà lưu thất bại) để
  // không tốn dung lượng Cloudinary. Chạy nền và không bao giờ throw: thao tác của người dùng đã xong,
  // xoá hụt chỉ để lại một ảnh thừa. Ảnh ngoài thư mục của MarketUp bị bỏ qua.
  deleteImages(urls: (string | null | undefined)[]) {
    const publicIds = [
      ...new Set(
        urls
          .map(
            (url) =>
              url && ownCloudinaryPublicId(url, this.cloudName, this.folder),
          )
          .filter((id): id is string => !!id),
      ),
    ];
    if (publicIds.length === 0) return;

    void Promise.allSettled(
      publicIds.map((id) =>
        cloudinary.uploader.destroy(id, { invalidate: true }),
      ),
    ).then((results) => {
      results.forEach((result, i) => {
        if (result.status === 'rejected') {
          this.logger.warn(
            `Could not delete image ${publicIds[i]}: ${String(result.reason)}`,
          );
        }
      });
    });
  }
}
