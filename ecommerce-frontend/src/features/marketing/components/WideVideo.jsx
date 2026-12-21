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
 * @param {string} [props.soundLabel] when given, try to play with sound once in view
 *   (John, Dec 21). Browsers allow that only after the shopper has clicked or
 *   tapped on the page; otherwise it plays muted and shows this button.
 * @param {string} [props.className]
 */
export function WideVideo({
  src,
  poster,
  phone,
  label,
  note,
  decorative = false,
  soundLabel,
  className,
}) {
  const ref = useRef(null);
  const [needsTap, setNeedsTap] = useState(false);
  // Sound is tried once per visit; after that the shopper's own choice stands.
  const triedSound = useRef(false);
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
          if (soundLabel && !triedSound.current) {
            triedSound.current = true;
            video.muted = false;
            video.play().catch(() => {
              // Blocked until the shopper interacts: play muted, offer sound.
              video.muted = true;
              setNeedsTap(true);
              video.play().catch(() => {});
            });
          } else {
            video.play().catch(() => {});
          }
        } else {
          video.pause();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(video);
    // Sound turned on from the player's own controls hides the button.
    const onVolume = () => {
      if (!video.muted) setNeedsTap(false);
    };
    video.addEventListener('volumechange', onVolume);
    return () => {
      observer.disconnect();
      video.removeEventListener('volumechange', onVolume);
    };
  }, [source, soundLabel]);

  const turnOnSound = () => {
    const video = ref.current;
    if (!video) return;
    video.muted = false;
    video.play().catch(() => {});
    setNeedsTap(false);
  };

  return (
    <figure className={cn('mx-auto w-full max-w-4xl', className)}>
      {/* Edge to edge on phones, a rounded panel from sm up. */}
      <div className="bg-surface-raised sm:rounded-panel sm:shadow-lifted relative -mx-4 overflow-hidden sm:mx-0">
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
        {needsTap && soundLabel && (
          <button
            type="button"
            onClick={turnOnSound}
            className="bg-surface-raised/95 text-content absolute top-3 right-3 rounded-full px-4 py-2 text-xs font-semibold tracking-[0.12em] uppercase shadow"
          >
            {soundLabel}
          </button>
        )}
      </div>
      {note && (
        <figcaption className="text-content-muted mt-3 px-1 text-center text-sm">{note}</figcaption>
      )}
    </figure>
  );
}
