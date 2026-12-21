import { useState } from 'react';
import { FiChevronDown, FiChevronUp, FiPlay } from 'react-icons/fi';
import { Image } from '@/components/ui/Image';
import { cn } from '@/lib/cn';
import { useT } from '@/features/i18n';

/** Thumbnails shown at once in the desktop rail before it scrolls. */
const RAIL_STEP = 1;

/**
 * Product images: a vertical thumbnail rail on the left and one large frame,
 * the way Olaplex lays it out. On phones the rail moves under the image and
 * scrolls sideways. The rail is a tablist, so arrow keys move between views.
 *
 * Selection is local state with no reset logic: the caller keys this
 * component by product, so switching products remounts it.
 *
 * @param {object} props
 * @param {string[]} props.images manifest names
 * @param {string} props.title used to build per-thumbnail accessible names
 * @param {{ name: string } | null} [props.focus] when this changes, show that
 *   image (a shade's swatch when the shade is picked); a new object each time
 * @param {{src: string, poster: string, label: string, note?: string}[]} [props.videos]
 *   product videos, after the photos. A video downloads only once its
 *   thumbnail is picked, then plays muted with controls for sound.
 */
export function Gallery({ images, title, focus = null, videos = [] }) {
  const { t } = useT();
  const [activeIndex, setActiveIndex] = useState(0);
  const [seenFocus, setSeenFocus] = useState(focus);
  if (focus !== seenFocus) {
    setSeenFocus(focus);
    const index = focus ? images.indexOf(focus.name) : -1;
    if (index >= 0) setActiveIndex(index);
  }

  const total = images.length + videos.length;

  if (total === 0) {
    return <Image name={undefined} alt={title} ratio="aspect-square" className="rounded-panel" />;
  }

  const safeIndex = Math.min(activeIndex, total - 1);
  const go = (delta) => setActiveIndex((index) => (index + delta + total) % total);
  const activeVideo = safeIndex >= images.length ? videos[safeIndex - images.length] : null;

  return (
    <div className="flex min-w-0 flex-col-reverse gap-2 lg:flex-row lg:gap-3">
      {total > 1 && (
        <div className="flex min-w-0 shrink-0 flex-col items-center gap-2 lg:w-20">
          <button
            type="button"
            onClick={() => go(-RAIL_STEP)}
            aria-label={t('product.previousImage')}
            className="text-content-muted hover:text-content hidden lg:block"
          >
            <FiChevronUp aria-hidden="true" className="size-5" />
          </button>
          <div
            role="tablist"
            aria-label={t('product.images', { title })}
            data-lenis-prevent
            className="flex w-full [scrollbar-width:none] gap-2 overflow-x-auto lg:max-h-[34rem] lg:flex-col lg:overflow-y-auto [&::-webkit-scrollbar]:hidden"
          >
            {images.map((name, index) => (
              <button
                key={`${name}-${index}`}
                role="tab"
                type="button"
                aria-selected={index === safeIndex}
                aria-label={t('product.showImage', { index: index + 1, total })}
                onClick={() => setActiveIndex(index)}
                className={cn(
                  'rounded-card w-16 shrink-0 overflow-hidden border transition-colors lg:w-full',
                  index === safeIndex
                    ? 'border-brand-700'
                    : 'border-transparent opacity-70 hover:opacity-100',
                )}
              >
                <Image
                  name={name}
                  alt=""
                  sizes="5rem"
                  ratio="aspect-square"
                  fit="contain"
                  className="bg-white!"
                />
              </button>
            ))}
            {videos.map((video, offset) => {
              const index = images.length + offset;
              return (
                <button
                  key={video.src}
                  role="tab"
                  type="button"
                  aria-selected={index === safeIndex}
                  aria-label={video.label}
                  onClick={() => setActiveIndex(index)}
                  className={cn(
                    'rounded-card relative w-16 shrink-0 overflow-hidden border bg-black transition-colors lg:w-full',
                    index === safeIndex
                      ? 'border-brand-700'
                      : 'border-transparent opacity-70 hover:opacity-100',
                  )}
                >
                  <img
                    src={video.poster}
                    alt=""
                    loading="lazy"
                    className="aspect-square w-full object-cover"
                  />
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="grid size-7 place-items-center rounded-full bg-white/90 text-black">
                      <FiPlay aria-hidden="true" className="ml-0.5 size-3.5" />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => go(RAIL_STEP)}
            aria-label={t('product.nextImage')}
            className="text-content-muted hover:text-content hidden lg:block"
          >
            <FiChevronDown aria-hidden="true" className="size-5" />
          </button>
        </div>
      )}

      {activeVideo ? (
        <figure className="flex-1">
          <video
            key={activeVideo.src}
            src={activeVideo.src}
            poster={activeVideo.poster}
            aria-label={activeVideo.label}
            className="rounded-panel aspect-square w-full bg-black object-contain"
            autoPlay
            muted
            loop
            playsInline
            controls
            preload="metadata"
          />
          {activeVideo.note && (
            <figcaption className="text-content-muted mt-2 text-center text-sm">
              {activeVideo.note}
            </figcaption>
          )}
        </figure>
      ) : (
      <Image
        name={images[safeIndex]}
        alt={t('product.imageAlt', { title, index: safeIndex + 1, total })}
        sizes="(min-width: 1024px) 50vw, 100vw"
        ratio="aspect-square"
        // Whole photo, never cropped: wide shots sit on white instead of being cut at the sides.
        fit="contain"
        priority
        className="rounded-panel flex-1 bg-white!"
      />
      )}
    </div>
  );
}
