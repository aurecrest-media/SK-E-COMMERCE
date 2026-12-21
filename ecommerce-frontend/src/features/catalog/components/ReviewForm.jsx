import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiCheckCircle } from 'react-icons/fi';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { StarInput } from '@/components/ui/StarInput';
import { useForm } from '@/hooks/useForm';
import { useT } from '@/features/i18n';
import { CONTACT, REVIEW_LIMITS, ROUTES } from '@/lib/constants';
import { REVIEW_TEST_MODE } from '@/lib/reviewTestMode';
import { email as validateEmail } from '@/lib/validators';
import { submitReview } from '@/services/reviewService';

const LINK = /https?:\/\/|www\.|<a\s|\[url/i;

/**
 * Stars, name, email and the review itself. Nothing shows on the site until
 * it is approved in /admin > Reviews.
 *
 * @param {{ productId: string, onDone: () => void }} props
 */
export function ReviewForm({ productId, onDone }) {
  const { t, language } = useT();
  const [isSent, setIsSent] = useState(false);
  const [sendError, setSendError] = useState('');
  const [website, setWebsite] = useState('');
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = Date.now();
  }, []);

  const form = useForm({
    initialValues: { reviewRating: 0, reviewText: '', reviewName: '', reviewEmail: '' },
    schema: {
      reviewRating: (value) => (value ? null : t('product.reviewForm.errorStars')),
      reviewText: (value) => {
        const text = String(value).trim();
        if (text.length < REVIEW_LIMITS.TEXT_MIN) return t('product.reviewForm.errorText');
        return LINK.test(text) ? t('product.reviewForm.errorLink') : null;
      },
      reviewName: (value) => {
        if (!String(value).trim()) return t('product.reviewForm.errorName');
        return LINK.test(value) ? t('product.reviewForm.errorLink') : null;
      },
      reviewEmail: (value) => (validateEmail(value) ? t('product.reviewForm.errorEmail') : null),
    },
    onSubmit: async (values) => {
      setSendError('');
      try {
        await submitReview({
          productId,
          rating: values.reviewRating,
          name: values.reviewName.trim(),
          email: values.reviewEmail.trim(),
          text: values.reviewText.trim(),
          language,
          elapsedMs: Date.now() - openedAt.current,
          website,
        });
        setIsSent(true);
      } catch (error) {
        setSendError(
          t(error.status === 429 ? 'product.reviewForm.tooMany' : 'product.reviewForm.failed', {
            email: CONTACT.EMAIL,
          }),
        );
      }
    },
  });

  if (isSent) {
    return (
      <div role="status">
        <span className="bg-success-50 text-success-600 grid size-12 place-items-center rounded-full">
          <FiCheckCircle aria-hidden="true" className="size-6" />
        </span>
        <p className="font-display mt-4 text-xl">{t('product.reviewForm.sentTitle')}</p>
        <p className="text-content-muted mt-2 text-sm leading-relaxed">
          {t('product.reviewForm.sentBody')}
        </p>
        {REVIEW_TEST_MODE && (
          <p className="bg-gold-50 rounded-card mt-4 p-3 text-sm">
            Test link only: your review is waiting on the{' '}
            <Link to={ROUTES.ADMIN_REVIEWS_TEST} className="font-semibold underline">
              approval page
            </Link>
            .
          </p>
        )}
        <Button className="mt-6" onClick={onDone}>
          {t('product.reviewForm.done')}
        </Button>
      </div>
    );
  }

  const { errors, values } = form;
  return (
    <form onSubmit={form.handleSubmit} noValidate className="relative flex flex-col gap-4">
      <StarInput
        id="reviewRating"
        legend={t('product.reviewForm.stars')}
        optionLabel={(stars) => t('product.reviewsRated', { rating: stars })}
        value={values.reviewRating}
        onChange={(stars) => form.setValue('reviewRating', stars)}
        error={errors.reviewRating}
      />

      <FormField
        id="reviewText"
        label={t('product.reviewForm.text')}
        hint={t('product.reviewForm.textHint')}
        error={errors.reviewText}
      >
        <textarea
          rows={4}
          maxLength={REVIEW_LIMITS.TEXT}
          aria-invalid={Boolean(errors.reviewText) || undefined}
          className={`rounded-card bg-surface-raised w-full border px-3.5 py-3 text-base ${
            errors.reviewText
              ? 'border-danger-500'
              : 'border-border hover:border-border-strong focus:border-brand-600'
          }`}
          {...form.getFieldProps('reviewText')}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="reviewName"
          label={t('product.reviewForm.name')}
          hint={t('product.reviewForm.nameHint')}
          error={errors.reviewName}
        >
          <Input
            autoComplete="given-name"
            maxLength={REVIEW_LIMITS.NAME}
            hasError={Boolean(errors.reviewName)}
            className="text-base"
            {...form.getFieldProps('reviewName')}
          />
        </FormField>

        <FormField
          id="reviewEmail"
          label={t('product.reviewForm.email')}
          hint={t('product.reviewForm.emailHint')}
          error={errors.reviewEmail}
        >
          <Input
            type="email"
            autoComplete="email"
            maxLength={REVIEW_LIMITS.EMAIL}
            hasError={Boolean(errors.reviewEmail)}
            className="text-base"
            {...form.getFieldProps('reviewEmail')}
          />
        </FormField>
      </div>

      {/* Left empty by people; bots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="reviewWebsite">Website</label>
        <input
          id="reviewWebsite"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
        />
      </div>

      <p className="text-content-subtle text-xs leading-relaxed">
        {t('product.reviewForm.note')}{' '}
        <Link to={ROUTES.TERMS} className="underline underline-offset-2">
          {t('product.reviewForm.terms')}
        </Link>
      </p>

      {sendError && (
        <p role="alert" className="text-danger-600 text-sm">
          {sendError}
        </p>
      )}

      <Button type="submit" size="lg" isFullWidth isLoading={form.isSubmitting}>
        {t('product.reviewForm.submit')}
      </Button>
    </form>
  );
}
