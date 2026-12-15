import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiX } from 'react-icons/fi';
import { Button } from '@/components/ui/Button';
import { Image } from '@/components/ui/Image';
import { Overlay } from '@/components/ui/Overlay';
import { ROUTES } from '@/lib/constants';
import { EASE_IN_SOFT, EASE_OUT_SOFT } from '@/lib/motion';
import { useT } from '@/features/i18n';
import { resendConfirmation } from '@/services/authService';

const TITLE_ID = 'check-email-title';

/** Same entrance as Modal: rises on phones, scales in from centre above. */
const PANEL_MOTION = {
  initial: { opacity: 0, y: 28, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: EASE_OUT_SOFT } },
  exit: { opacity: 0, y: 16, scale: 0.98, transition: { duration: 0.24, ease: EASE_IN_SOFT } },
};

/**
 * Shown after sign-up when the account waits on its confirmation email: a
 * calm "check your email" card in the brand's cream and amber, with the
 * address it went to and a way to send it again.
 *
 * @param {object} props
 * @param {string} props.email open while set
 * @param {boolean} [props.isPreview] resend does nothing (design preview)
 * @param {() => void} props.onClose
 */
export function CheckEmailDialog({ email, isPreview = false, onClose }) {
  const { t } = useT();
  const [resend, setResend] = useState('idle');

  const close = () => {
    setResend('idle');
    onClose();
  };

  const handleResend = async () => {
    if (resend === 'sending') return;
    setResend('sending');
    try {
      if (!isPreview) await resendConfirmation(email);
      setResend('sent');
    } catch {
      setResend('failed');
    }
  };

  return (
    <Overlay
      isOpen={Boolean(email)}
      onClose={close}
      titleId={TITLE_ID}
      containerClassName="items-end justify-center sm:items-center sm:p-4"
      panelClassName="max-h-[92dvh] w-full overflow-y-auto rounded-t-panel sm:max-w-md sm:rounded-panel"
      panelMotion={PANEL_MOTION}
    >
      <button
        type="button"
        onClick={close}
        aria-label={t('checkEmail.close')}
        className="rounded-field text-content-muted hover:bg-ink-100 hover:text-content absolute top-3 right-3 z-10 grid size-9 place-items-center transition-colors"
      >
        <FiX className="size-5" />
      </button>

      <div className="flex flex-col items-center px-6 pt-10 pb-8 text-center sm:px-10">
        <Image
          name="brand-mark"
          alt="SK Envision"
          sizes="5rem"
          ratio="aspect-[400/319]"
          fit="contain"
          isTransparent
          className="w-14"
        />

        <span
          aria-hidden="true"
          className="bg-gold-100 text-gold-700 ring-gold-50 mt-6 grid size-16 place-items-center rounded-full ring-8"
        >
          <FiMail className="size-7" />
        </span>

        <p className="text-gold-600 mt-6 text-[0.6875rem] font-semibold tracking-[0.2em] uppercase">
          {t('checkEmail.eyebrow')}
        </p>
        <h2 id={TITLE_ID} className="font-display mt-2 text-3xl tracking-tight uppercase">
          {t('checkEmail.title')}
        </h2>
        <p className="text-content-muted mt-3 text-sm">{t('checkEmail.sentTo')}</p>
        <p className="text-content mt-1 text-base font-semibold break-all">{email}</p>
        <p className="text-content-muted mt-3 max-w-xs text-sm">{t('checkEmail.body')}</p>

        <Button size="lg" isFullWidth className="mt-7" onClick={close}>
          {t('checkEmail.done')}
        </Button>

        <p aria-live="polite" className="text-content-muted mt-5 text-xs">
          {resend === 'sent' ? (
            t('checkEmail.resent')
          ) : resend === 'failed' ? (
            t('checkEmail.resendError')
          ) : (
            <>
              {t('checkEmail.spam')}{' '}
              <button
                type="button"
                onClick={handleResend}
                disabled={resend === 'sending'}
                className="text-content font-medium underline underline-offset-4 disabled:opacity-60"
              >
                {resend === 'sending' ? t('checkEmail.resending') : t('checkEmail.resend')}
              </button>
            </>
          )}
        </p>
        <Link
          to={ROUTES.SIGN_IN}
          onClick={close}
          className="text-content-subtle hover:text-content mt-3 text-xs underline underline-offset-4"
        >
          {t('checkEmail.signIn')}
        </Link>
      </div>
    </Overlay>
  );
}
