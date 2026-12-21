import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn';

/**
 * One wide (16:9) brand video. Nothing is downloaded until it nears the
 * screen; then it plays muted on a loop while in view and pauses when it
 * leaves. Controls are shown so a shopper can turn the sound on.
 *
 * @param {object} props
 * @param {string} props.src MP4 in public/videos
 * @param {string} props.poster still shown before it plays
 * @param {string} props.label what the video shows, for screen readers
 * @param {string} [props.note] small line under the video (e.g. a disclosure)
 * @param {string} [props.className]
 */
export function WideVideo({ src, poster, label, note, className }) {
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || typeof IntersectionObserver === 'undefined') return undefined;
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
  }, []);

  return (
    <figure className={cn('mx-auto w-full max-w-4xl', className)}>
      <div className="rounded-panel bg-surface-raised shadow-lifted overflow-hidden">
        <video
          ref={ref}
          src={src}
          poster={poster}
          aria-label={label}
          className="aspect-video w-full object-cover"
          muted
          loop
          playsInline
          controls
          preload="none"
        />
      </div>
      {note && (
        <figcaption className="text-content-muted mt-3 text-center text-xs">{note}</figcaption>
      )}
    </figure>
  );
}
