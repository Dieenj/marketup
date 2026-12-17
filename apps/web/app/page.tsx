import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, Store } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import DownloadAppButton from '@/components/download-app-button';
import { cn } from '@/lib/utils';
// Ảnh chụp thật từ hai shop demo trong seed (DB local đã seed, web chạy bản production, chụp ở 2x/3x rồi
// chuyển sang webp). Chụp lại khi giao diện storefront hoặc dashboard đổi nhiều.
// Chỉ là ảnh minh hoạ, không dẫn vào shop demo: khách vào đó vẫn đặt hàng được.
import lumiereHome from './_landing/lumiere-home.webp';
import voltTechHome from './_landing/volttech-home.webp';
import lumiereProduct from './_landing/lumiere-product.webp';
import voltTechOrdered from './_landing/volttech-ordered.webp';
import lumiereDesktop from './_landing/lumiere-desktop.webp';
import voltTechDesktop from './_landing/volttech-desktop.webp';
import brandShot from './_landing/brand.webp';
import ordersShot from './_landing/orders.webp';
import buyerOrderShot from './_landing/buyer-order.webp';
import reviewsShot from './_landing/reviews.webp';

// Đầu trang: ảnh đúng với thiết bị đang xem. Máy tính: hai trang shop cạnh nhau;
// điện thoại: hành trình mua hàng, xen kẽ hai shop để thấy mỗi shop một màu
const DESKTOP_SCREENS = [
  {
    image: lumiereDesktop,
    alt: 'The Lumière storefront: a brown header with the shop details, a banner photo and products',
  },
  {
    image: voltTechDesktop,
    alt: 'The Volt Tech storefront: a blue header with the shop details, a banner photo and products',
  },
];

const PHONE_SCREENS = [
  { image: lumiereHome, alt: 'The home page of Lumière, a clothing shop in brown' },
  { image: voltTechHome, alt: 'The home page of Volt Tech, a tech accessories shop in blue' },
  { image: lumiereProduct, alt: 'A Lumière product page with photo, rating and price' },
  { image: voltTechOrdered, alt: 'The order confirmation page of Volt Tech' },
];

// Chỉ nói những gì MarketUp làm được (xem docs/product-spec.md)
const STEPS = [
  {
    title: 'Create your shop',
    text: 'Pick a name, a brand colour and a banner. Your storefront is ready right away.',
  },
  {
    title: 'Add your products',
    text: 'Photos, prices, sizes and colours, with stock tracked for every option.',
  },
  {
    title: 'Share your link',
    text: 'Post it on Facebook, Instagram or Zalo. Customers order straight from your page.',
  },
];

const FEATURES: {
  title: string;
  text: string;
  points: string[];
  image: StaticImageData;
  alt: string;
  phone?: boolean;
}[] = [
  {
    title: 'Your shop, in your colours',
    text: 'Choose a brand colour and a banner and watch the preview change as you go. Buttons, the cart and order pages all follow your colour.',
    points: [
      'Your own page at /shop/your-name',
      'No marketplace, no other sellers next to your products',
    ],
    image: brandShot,
    alt: 'Shop settings with a colour wheel, a banner image and a live preview of the Lumière storefront',
  },
  {
    title: 'Every order in one list',
    text: 'Confirm, pack, ship and mark delivered. Your customer gets an email at every step.',
    points: [
      'Filter by status, search by name, email or phone',
      'Stock goes back by itself when an order is cancelled',
    ],
    image: ordersShot,
    alt: 'The orders page of the seller dashboard with order numbers, customers, totals and statuses',
  },
  {
    title: 'No account needed to buy',
    text: 'Customers pay cash on delivery and follow their order from the link in their email.',
    points: [
      'They can cancel on their own while the order is pending',
      'All their orders on any device, with a code sent to their email',
    ],
    image: buyerOrderShot,
    alt: 'An order page on a phone showing the order is on its way, with steps from placed to delivered',
    phone: true,
  },
  {
    title: 'Reviews from real buyers',
    text: 'Only customers whose order was delivered can leave a review, and you can reply to each one.',
    points: [
      'Reviewer names are partly hidden',
      'Your shop rating is the average of your product reviews',
    ],
    image: reviewsShot,
    alt: 'Customer reviews on the Lumière storefront with star ratings and replies from the shop',
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b">
        <div className="container mx-auto flex h-16 items-center gap-4 px-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Store className="size-4" aria-hidden />
            </span>
            <span className="text-lg font-bold tracking-tight">MarketUp</span>
          </Link>
          <nav className="ml-auto flex items-center gap-2">
            <Link href="/login" className={buttonVariants({ variant: 'ghost' })}>
              Log in
            </Link>
            <Link href="/register" className={buttonVariants()}>
              Create a shop
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="container mx-auto px-4 pt-16 pb-20 sm:pt-20">
          <div className="max-w-2xl">
            <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">
              An online shop for your small business
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
              MarketUp gives you a storefront in your own colours, a link to share with your
              customers, and a simple place to handle their orders. No website builder, no coding.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className={buttonVariants({ size: 'xl' })}>
                Create your shop
                <ArrowRight data-icon="inline-end" aria-hidden />
              </Link>
              <DownloadAppButton />
            </div>
          </div>

          <ul className="mt-14 hidden grid-cols-2 gap-6 md:grid lg:gap-8">
            {DESKTOP_SCREENS.map(({ image, alt }) => (
              <li key={alt}>
                <Image
                  src={image}
                  alt={alt}
                  sizes="50vw"
                  placeholder="blur"
                  className="h-auto w-full rounded-xl border bg-card shadow-sm"
                />
              </li>
            ))}
          </ul>

          {/* Vuốt ngang */}
          <ul className="-mx-4 mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:hidden">
            {PHONE_SCREENS.map(({ image, alt }) => (
              <li key={alt} className="w-[62%] max-w-64 shrink-0 snap-center">
                <Image
                  src={image}
                  alt={alt}
                  sizes="62vw"
                  placeholder="blur"
                  className="h-auto w-full rounded-[1.5rem] border bg-card shadow-sm"
                />
              </li>
            ))}
          </ul>
        </section>

        <section className="border-y bg-card">
          <div className="container mx-auto px-4 py-14">
            <h2 className="text-2xl font-bold tracking-tight">How it works</h2>
            <ol className="mt-8 grid gap-8 sm:grid-cols-3">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                    {i + 1}
                  </span>
                  <div className="space-y-1.5">
                    <h3 className="pt-1 font-semibold">{step.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="container mx-auto space-y-20 px-4 py-20 sm:space-y-28 sm:py-24">
          {FEATURES.map((feature, i) => (
            <section
              key={feature.title}
              className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16"
            >
              <div className={cn('max-w-lg', i % 2 === 1 && 'lg:order-last lg:justify-self-end')}>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{feature.title}</h2>
                <p className="mt-4 leading-relaxed text-muted-foreground">{feature.text}</p>
                <ul className="mt-6 space-y-3">
                  {feature.points.map((point) => (
                    <li key={point} className="flex gap-3 text-sm">
                      <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
              <div
                className={cn(
                  'overflow-hidden rounded-2xl bg-muted',
                  feature.phone ? 'flex justify-center px-6 pt-8 sm:pt-10' : 'p-2.5 sm:p-8',
                )}
              >
                <Image
                  src={feature.image}
                  alt={feature.alt}
                  sizes={feature.phone ? '288px' : '(min-width: 1024px) 45vw, 90vw'}
                  placeholder="blur"
                  className={cn(
                    'h-auto border bg-card shadow-sm',
                    // Ảnh điện thoại cắt ngang ở đáy khung, như màn hình đang cuộn
                    feature.phone ? 'w-72 rounded-t-[1.5rem] border-b-0' : 'w-full rounded-lg',
                  )}
                />
              </div>
            </section>
          ))}
        </div>

        <section className="container mx-auto px-4 pb-20">
          <div className="flex flex-col items-start gap-6 rounded-2xl bg-primary p-8 text-primary-foreground sm:flex-row sm:items-center sm:justify-between sm:p-12">
            <div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready to sell?</h2>
              <p className="mt-2 opacity-75">
                Set up your shop now and share the link with your customers today.
              </p>
            </div>
            <Link
              href="/register"
              className={cn(buttonVariants({ size: 'xl', variant: 'secondary' }), 'shrink-0')}
            >
              Create your shop
              <ArrowRight data-icon="inline-end" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <p className="container mx-auto px-4 py-6 text-xs text-muted-foreground">
          © {new Date().getFullYear()} MarketUp
        </p>
      </footer>
    </div>
  );
}
