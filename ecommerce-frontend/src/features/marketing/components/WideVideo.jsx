import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

const PHONE_QUERY = '(max-width: 639px)';

/**
 * One brand video. Wide (16:9) on computers. On phones it either runs the
 * full screen width, so faces, products and on-screen words stay whole, or,
 * when a `phone` version is given, swaps to that taller crop. Only the
 * version the device needs is ever downloaded, and nothing loads until the
 * video nears the screen; then it plays muted on a loop while in view and
 * pauses when it leaves. Controls let a shopper turn the sound on.
 *
 * @param {object} props
 * @param {string} props.src wide MP4 in public/videos
 * @param {string} props.poster still shown before it plays
 * @param {{src: string, poster: string, ratio: string}} [props.phone] taller phone crop
 * @param {string} [props.label] what the video shows, for screen readers
 * @param {string} [props.note] small line under the video (e.g. a disclosure)
 * @param {boolean} [props.decorative] silent brand loop: no controls, hidden from screen readers
 * @param {string} [props.className]
 */
export function WideVideo({ src, poster, phone, label, note, decorative = false, className }) {
  const ref = useRef(null);
  // Chosen after mount, so the prerendered page never fetches the wrong file.
  const [source, setSource] = useState(null);

  const phoneSrc = phone?.src;
  const phonePoster = phone?.poster;
  const phoneRatio = phone?.ratio;
  useEffect(() => {
    const isPhone = Boolean(phoneSrc) && window.matchMedia(PHONE_QUERY).matches;
    setSource(
      isPhone
        ? { src: phoneSrc, poster: phonePoster, ratio: phoneRatio }
        : { src, poster, ratio: 'aspect-video' },
    );
  }, [src, poster, phoneSrc, phonePoster, phoneRatio]);

  useEffect(() => {
    const video = ref.current;
    if (!video || !source || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [source]);

  return (
    <figure className={cn('mx-auto w-full max-w-4xl', className)}>
      {/* Edge to edge on phones, a rounded panel from sm up. */}
      <div className="bg-surface-raised sm:rounded-panel sm:shadow-lifted -mx-4 overflow-hidden sm:mx-0">
        <video
          ref={ref}
          key={source?.src ?? 'pending'}
          src={source?.src}
          poster={source?.poster ?? poster}
          aria-label={decorative ? undefined : label}
          aria-hidden={decorative || undefined}
          className={cn('w-full object-cover', source?.ratio ?? 'aspect-video')}
          muted
          loop
          playsInline
          controls={!decorative}
          preload="none"
        />
      </div>
      {note && (
        <figcaption className="text-content-muted mt-3 px-1 text-center text-sm">{note}</figcaption>
      )}
    </figure>
  );
}
