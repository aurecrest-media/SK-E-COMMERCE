import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiCheck, FiX } from 'react-icons/fi';
import { Button } from '@/components/ui/Button';
import { Image } from '@/components/ui/Image';
import { Input } from '@/components/ui/Input';
import { Overlay } from '@/components/ui/Overlay';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { cn } from '@/lib/cn';
import { EASE_IN_SOFT, EASE_OUT_SOFT } from '@/lib/motion';
import { QUERY_KEYS, ROUTES, SPIN_WHEEL, STORAGE_KEYS } from '@/lib/constants';
import { email as validateEmail } from '@/lib/validators';
import { useCart } from '@/features/cart';
import { useT } from '@/features/i18n';
import { claimOffer, spinWheel } from '@/services/promoService';
import { ConfettiBurst } from './ConfettiBurst';
import { SpinWheel } from './SpinWheel';

const TITLE_ID = 'spin-wheel-title';
const LANDED_PAUSE_MS = 1100;
/** How long the party burst stays mounted after the wheel lands. */
const CONFETTI_MS = 2600;

/** Same entrance as Modal: rises on phones, scales in from centre above. */
const PANEL_MOTION = {
  initial: { opacity: 0, y: 28, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: EASE_OUT_SOFT } },
  exit: { opacity: 0, y: 16, scale: 0.98, transition: { duration: 0.24, ease: EASE_IN_SOFT } },
};

/** A slice showing this prize, picked at random when the prize has several. */
function slotFor(prize) {
  const slots = SPIN_WHEEL.SEGMENTS.flatMap((segment, index) =>
    segment.prize === prize ? [index] : [],
  );
  return slots[Math.floor(Math.random() * slots.length)] ?? 0;
}

/**
 * First-visit welcome offer, in a two-panel layout: the gift still life on
 * the left, the wheel and offer on the right. The shopper spins first, with
 * no email; the server draws the prize (mostly 10% off or free shipping, some
 * 15%, rarely 20% on $50+) and keeps it, so a refresh or a second spin lands
 * on the same prize. After the confetti the shopper enters an email to claim
 * it, and the server issues a code for that email only, first order only,
 * good for 72 hours, which goes into the bag. Shown once per browser, never
 * on checkout, and only after a short delay. Any link to `?offer=welcome`
 * opens it at once.
 *
 * Built on Overlay directly (like Modal and Drawer) because the image panel
 * needs the full height of the dialog, which Modal's header row would break.
 *
 * Step: 'spin' → 'spinning' → 'landed' (confetti, brief pause) → 'claim' (email)
 * → 'claimed'.
 */
export function SpinWheelPopup() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { t, language } = useT();
  const { applyPromo } = useCart();
  const [hasSeen, setHasSeen] = useLocalStorage(STORAGE_KEYS.SPIN_WHEEL, false);
  const [spinId, setSpinId] = useLocalStorage(STORAGE_KEYS.SPIN_ATTEMPT, null);
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState('spin');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [prize, setPrize] = useState(null);
  const [promo, setPromo] = useState(null);
  const [winIndex, setWinIndex] = useState(0);
  const [confettiOrigin, setConfettiOrigin] = useState(null);
  const wheelRef = useRef(null);

  // Never over checkout, and not on the creator landing page, where the
  // package (a holiday set, which codes don't apply to) is the one offer.
  // Nor while someone is writing a review.
  const isCheckout =
    pathname.startsWith(ROUTES.CHECKOUT) ||
    pathname === '/argan' ||
    new URLSearchParams(search).has(QUERY_KEYS.REVIEW);
  const isWheelStep = step === 'spin' || step === 'spinning' || step === 'landed';
  const wonPrize = promo?.prize ?? prize;
  const prizeName = wonPrize ? t(`welcome.prizes.${wonPrize}`) : '';
  const expires = promo?.expiresAt
    ? new Intl.DateTimeFormat(language, {
        month: 'long',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(promo.expiresAt))
    : '';

  // Hold on the stopped wheel for a beat so the prize under the pointer lands.
  useEffect(() => {
    if (step !== 'landed') return undefined;
    const id = window.setTimeout(() => setStep('claim'), LANDED_PAUSE_MS);
    return () => window.clearTimeout(id);
  }, [step]);

  // Every prize is a win: celebrate with a burst from the wheel.
  const handleSpinEnd = () => {
    setStep('landed');
    const box = wheelRef.current?.getBoundingClientRect();
    if (box) setConfettiOrigin({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
  };

  useEffect(() => {
    if (!confettiOrigin) return undefined;
    const id = window.setTimeout(() => setConfettiOrigin(null), CONFETTI_MS);
    return () => window.clearTimeout(id);
  }, [confettiOrigin]);

  useEffect(() => {
    if (hasSeen || isCheckout) return undefined;
    const id = window.setTimeout(() => setIsOpen(true), SPIN_WHEEL.OPEN_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [hasSeen, isCheckout]);

  // Any link to ?offer=welcome shows it straight away; closing drops the flag.
  const params = new URLSearchParams(search);
  const isRequested = params.get('offer') === 'welcome';

  const close = () => {
    setIsOpen(false);
    setHasSeen(true);
    if (!isRequested) return;
    params.delete('offer');
    const rest = params.toString();
    navigate({ pathname, search: rest ? `?${rest}` : '' }, { replace: true });
  };

  // Spin first: the server draws the prize and keeps it for this browser.
  const handleSpin = async () => {
    if (step !== 'spin' || isSending) return;
    setIsSending(true);
    setError('');
    try {
      const spin = await spinWheel(spinId ?? undefined);
      setSpinId(spin.spinId);
      setPrize(spin.prize);
      setWinIndex(slotFor(spin.prize));
      setStep('spinning');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSending(false);
    }
  };

  // Then the email, to claim what the wheel landed on.
  const handleClaim = async (event) => {
    event.preventDefault();
    if (step !== 'claim' || isSending) return;
    if (validateEmail(email)) {
      setError(t('quiz.unlock.emailError'));
      return;
    }
    setIsSending(true);
    try {
      const won = await claimOffer(spinId, email.trim());
      setPromo(won);
      applyPromo(won);
      setHasSeen(true);
      setStep('claimed');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      {confettiOrigin && <ConfettiBurst origin={confettiOrigin} />}
      <Overlay
        isOpen={isOpen || isRequested}
        onClose={close}
        titleId={TITLE_ID}
        containerClassName="items-end justify-center sm:items-center sm:p-4"
        panelClassName="max-h-[92dvh] w-full overflow-hidden rounded-t-panel sm:max-w-4xl sm:rounded-panel"
        panelMotion={PANEL_MOTION}
      >
        <button
          type="button"
          onClick={close}
          aria-label={t('welcome.close')}
          className="rounded-field text-content-muted hover:bg-ink-100 hover:text-content absolute top-3 right-3 z-10 grid size-9 place-items-center bg-white/80 backdrop-blur transition-colors md:bg-transparent md:backdrop-blur-none"
        >
          <FiX className="size-5" />
        </button>

        <div className="grid min-h-0 md:grid-cols-2">
          {/* Gift still life. A short banner on phones (offer steps only, so the
            wheel keeps the room it needs), the full left panel from md up. */}
          <div
            className={cn('relative md:block', isWheelStep ? 'hidden' : 'h-44 sm:h-56 md:h-auto')}
          >
            <div className="absolute inset-0">
              <Image
                name="welcome-gift"
                alt={t('welcome.imageAlt')}
                sizes="(min-width: 768px) 28rem, 100vw"
                className="size-full"
                imgClassName="object-[50%_62%] md:object-center"
              />
            </div>
          </div>

          <div
            data-lenis-prevent
            className="flex min-h-0 flex-col items-center overflow-y-auto overscroll-contain px-6 pt-8 pb-6 text-center sm:px-10 md:min-h-[34rem] md:justify-center md:py-12"
          >
            <Image
              name="brand-mark"
              alt="SK Envision"
              sizes="5rem"
              ratio="aspect-[400/319]"
              fit="contain"
              isTransparent
              className="w-16"
            />

            {isWheelStep && (
              <div className="mt-5 flex w-full flex-col items-center">
                <p className="text-gold-600 text-[0.6875rem] font-semibold tracking-[0.2em] uppercase">
                  {t('welcome.eyebrow')}
                </p>
                <h2 id={TITLE_ID} className="font-display mt-2 text-3xl tracking-tight uppercase">
                  {t('welcome.spinTitle')}
                </h2>
                <p className="text-content-muted mt-2 max-w-xs text-sm">{t('welcome.spinBody')}</p>
                {/* A tap anywhere on the wheel spins it too (John, Dec 15). The
                    Spin button below stays the keyboard and screen reader way in,
                    and handleSpin still allows one spin only. */}
                <div
                  ref={wheelRef}
                  onClick={handleSpin}
                  className={cn('mt-6 w-full', step === 'spin' && !isSending && 'cursor-pointer')}
                >
                  <SpinWheel
                    isSpinning={step === 'spinning' || step === 'landed'}
                    winIndex={winIndex}
                    onSpinEnd={handleSpinEnd}
                  />
                </div>

                {step === 'spin' ? (
                  <div className="mt-7 w-full max-w-xs">
                    <Button
                      type="button"
                      size="lg"
                      isFullWidth
                      onClick={handleSpin}
                      disabled={isSending}
                    >
                      {isSending ? t('welcome.spinning') : t('welcome.spin')}
                    </Button>
                    <p aria-live="polite" className="text-danger-600 mt-2 min-h-4 text-xs">
                      {error}
                    </p>
                  </div>
                ) : (
                  <p
                    aria-live="polite"
                    className="font-display mt-7 min-h-8 text-xl tracking-tight uppercase"
                  >
                    {step === 'spinning'
                      ? t('welcome.spinning')
                      : t('welcome.landed', { prize: prizeName })}
                  </p>
                )}
              </div>
            )}

            {step === 'claim' && (
              <form
                onSubmit={handleClaim}
                noValidate
                className="mt-6 flex w-full max-w-xs flex-col items-center"
              >
                <p className="text-gold-600 text-[0.6875rem] font-semibold tracking-[0.2em] uppercase">
                  {t('welcome.eyebrow')}
                </p>
                <h2 id={TITLE_ID} className="font-display mt-2 text-3xl tracking-tight uppercase">
                  {t('welcome.landed', { prize: prizeName })}
                </h2>
                <p className="text-content-muted mt-2 text-sm">{t('welcome.claimBody')}</p>
                <div className="mt-6 w-full">
                  <label htmlFor="spin-email" className="sr-only">
                    {t('welcome.emailLabel')}
                  </label>
                  <Input
                    id="spin-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setError('');
                    }}
                    placeholder={t('welcome.emailPlaceholder')}
                    hasError={Boolean(error)}
                    aria-describedby="spin-email-feedback"
                    className="h-12"
                  />
                  <p
                    id="spin-email-feedback"
                    aria-live="polite"
                    className="text-danger-600 mt-1 min-h-4 text-left text-xs"
                  >
                    {error}
                  </p>
                  <Button type="submit" size="lg" isFullWidth className="mt-2" disabled={isSending}>
                    {isSending ? t('welcome.claiming') : t('welcome.claimButton')}
                  </Button>
                  {/* Consent and offer terms at the point of sign-up (CAN-SPAM, CCPA
                      notice at collection and financial-incentive notice). */}
                  <p className="text-content-muted mt-3 text-left text-[0.6875rem] leading-snug">
                    {t('welcome.legal')}{' '}
                    <Link to={ROUTES.TERMS} onClick={close} className="text-content underline">
                      {t('footer.terms')}
                    </Link>
                    {' · '}
                    <Link to={ROUTES.PRIVACY} onClick={close} className="text-content underline">
                      {t('footer.privacy')}
                    </Link>
                  </p>
                </div>
              </form>
            )}

            {step === 'claimed' && promo && (
              <div className="mt-6 w-full max-w-sm space-y-5">
                <h2 id={TITLE_ID} className="font-display text-3xl tracking-tight uppercase">
                  {t('welcome.claimedTitle', { prize: prizeName })}
                </h2>
                <p className="bg-success-50 text-success-600 rounded-field flex items-center justify-center gap-2 px-4 py-3 text-sm">
                  <FiCheck aria-hidden="true" className="size-4" />
                  {t('welcome.applied')}
                </p>
                <p className="text-content-muted text-sm">
                  {t('welcome.codeBefore')}{' '}
                  <span className="text-content font-semibold tracking-[0.12em]">{promo.code}</span>
                  . {t(`welcome.terms.${promo.prize}`, { date: expires })}
                </p>
                <Button isFullWidth size="lg" onClick={close}>
                  {t('welcome.startShopping')}
                </Button>
              </div>
            )}

            {step !== 'claimed' && (
              <button
                type="button"
                onClick={close}
                className="text-content-subtle hover:text-content mt-4 text-xs underline underline-offset-4"
              >
                {t('welcome.noThanks')}
              </button>
            )}
          </div>
        </div>
      </Overlay>
    </>
  );
}
