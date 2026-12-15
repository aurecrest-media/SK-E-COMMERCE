import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiMinus, FiPhone, FiPlus } from 'react-icons/fi';
import { SiFacebook, SiInstagram, SiPinterest, SiTiktok, SiYoutube } from 'react-icons/si';
import {
  collectionPath,
  COLLECTIONS,
  CONTACT,
  ROUTES,
  SHOW_STORE_FINDER,
  SOCIAL_LINKS,
} from '@/lib/constants';
import { cn } from '@/lib/cn';
import { Image } from '@/components/ui/Image';
import { LanguageSelect, useT } from '@/features/i18n';
import { Container } from './Container';
import { PaymentMethods } from './PaymentMethods';
import { SignUpBand } from './SignUpBand';

/** Labels are translation keys. */
const HELP_LINKS = [
  { to: ROUTES.CONTACT, label: 'footer.contact' },
  { to: ROUTES.SHIPPING, label: 'footer.shipping' },
  { to: ROUTES.RETURNS, label: 'footer.returns' },
  { to: ROUTES.ORDERS, label: 'footer.orders' },
  { to: ROUTES.CART, label: 'footer.bag' },
];

/** Shown in the Company column on desktop, and always visible at the bottom on phones. */
const LEGAL_LINKS = [
  { to: ROUTES.PRIVACY, label: 'footer.privacy', isLegal: true },
  { to: ROUTES.TERMS, label: 'footer.terms', isLegal: true },
  { to: ROUTES.ACCESSIBILITY, label: 'footer.accessibility', isLegal: true },
  // Required by California law while the ad tags count as sharing.
  { to: `${ROUTES.PRIVACY}#choices`, label: 'footer.privacyChoices', isLegal: true },
];

const COMPANY_LINKS = [
  { to: ROUTES.ABOUT, label: 'footer.story' },
  ...(SHOW_STORE_FINDER ? [{ to: ROUTES.STORES, label: 'nav.findStore' }] : []),
  { to: ROUTES.WISHLIST, label: 'footer.wishlist' },
  { to: ROUTES.SIGN_IN, label: 'footer.signIn' },
  ...LEGAL_LINKS,
];

const SOCIAL_ICONS = {
  facebook: SiFacebook,
  instagram: SiInstagram,
  tiktok: SiTiktok,
  pinterest: SiPinterest,
  youtube: SiYoutube,
};

const COLUMN_HEADING =
  'mb-5 text-[0.6875rem] font-semibold tracking-[0.16em] text-content-inverse uppercase';
const COLUMN_LINK = 'text-sm text-content-inverse/65 transition-colors hover:text-content-inverse';

/**
 * One link column. Desktop shows the heading and list as before; phones and
 * tablets get a tap-to-open row so the footer stays short.
 */
function FooterColumn({ title, children }) {
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();
  const headingId = `${id}-heading`;
  const panelId = `${id}-panel`;

  return (
    <nav aria-labelledby={headingId} className="border-content-inverse/15 border-b lg:border-0">
      <h2 id={headingId} className={cn(COLUMN_HEADING, 'hidden lg:block')}>
        {title}
      </h2>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((open) => !open)}
        className="text-content-inverse flex w-full items-center justify-between py-4 text-left text-[0.6875rem] font-semibold tracking-[0.16em] uppercase lg:hidden"
      >
        {title}
        {isOpen ? (
          <FiMinus aria-hidden="true" className="size-4" />
        ) : (
          <FiPlus aria-hidden="true" className="size-4" />
        )}
      </button>
      <div id={panelId} className={cn('pb-6 lg:block lg:pb-0', !isOpen && 'hidden')}>
        {children}
      </div>
    </nav>
  );
}

export function Footer() {
  const { t } = useT();

  return (
    <footer className="bg-surface-inverse text-content-inverse mt-24">
      <Container width="wide" className="py-12 sm:py-16 lg:py-20">
        <SignUpBand />

        <div className="mt-10 grid lg:mt-14 lg:grid-cols-[1.3fr_1fr_1fr_1fr] lg:gap-16">
          <div className="border-content-inverse/15 flex items-center justify-between gap-4 border-b pb-8 lg:block lg:max-w-sm lg:space-y-6 lg:border-0 lg:pb-0">
            <Link
              to={ROUTES.HOME}
              aria-label="SK Envision home"
              className="grid size-20 shrink-0 place-items-center rounded-full bg-white transition-opacity hover:opacity-90 sm:size-24 lg:size-40"
            >
              <Image
                name="brand-mark"
                alt=""
                sizes="8rem"
                ratio="aspect-[400/319]"
                fit="contain"
                isTransparent
                className="w-12 sm:w-14 lg:w-24"
              />
            </Link>

            <ul aria-label={t('footer.social')} className="flex gap-2 lg:pt-2">
              {SOCIAL_LINKS.map((social) => {
                const Icon = SOCIAL_ICONS[social.id];
                return (
                  <li key={social.id}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t('footer.socialLink', { network: social.label })}
                      className="border-content-inverse/25 text-content-inverse/80 hover:border-gold-400 hover:text-gold-300 grid size-10 place-items-center rounded-full border transition-colors"
                    >
                      <Icon aria-hidden="true" className="size-4" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          <FooterColumn title={t('footer.shop')}>
            <ul className="space-y-3">
              <li>
                <Link to={ROUTES.SHOP} className={COLUMN_LINK}>
                  {t('footer.shopAll')}
                </Link>
              </li>
              {Object.entries(COLLECTIONS).map(([slug, collection]) => (
                <li key={slug}>
                  <Link to={collectionPath(slug)} className={COLUMN_LINK}>
                    {t(collection.title)}
                  </Link>
                </li>
              ))}
            </ul>
          </FooterColumn>

          <FooterColumn title={t('footer.help')}>
            <ul className="space-y-3">
              {HELP_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className={COLUMN_LINK}>
                    {t(link.label)}
                  </Link>
                </li>
              ))}
            </ul>

            <address className="mt-6 space-y-3 not-italic lg:mt-8">
              <a href={CONTACT.PHONE_HREF} className={`${COLUMN_LINK} flex items-center gap-2.5`}>
                <FiPhone aria-hidden="true" className="size-4 shrink-0" />
                {CONTACT.PHONE}
              </a>
              <a
                href={`mailto:${CONTACT.EMAIL}`}
                className={`${COLUMN_LINK} flex items-center gap-2.5 break-all`}
              >
                <FiMail aria-hidden="true" className="size-4 shrink-0" />
                {CONTACT.EMAIL}
              </a>
            </address>
          </FooterColumn>

          <FooterColumn title={t('footer.company')}>
            <ul className="space-y-3">
              {COMPANY_LINKS.map((link) => (
                // Legal links sit in the always-visible row below on phones.
                <li key={link.to} className={cn(link.isLegal && 'hidden lg:block')}>
                  <Link to={link.to} className={COLUMN_LINK}>
                    {t(link.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </FooterColumn>
        </div>

        {/* Phones and tablets: the legal links stay visible, never tucked away. */}
        <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 lg:hidden">
          {LEGAL_LINKS.map((link) => (
            <li key={link.to}>
              <Link
                to={link.to}
                className="text-content-inverse/65 hover:text-content-inverse text-xs underline-offset-4 transition-colors hover:underline"
              >
                {t(link.label)}
              </Link>
            </li>
          ))}
        </ul>

        <div className="border-content-inverse/15 mt-8 grid gap-6 border-t pt-8 lg:mt-16 lg:grid-cols-[1fr_auto] lg:items-center lg:gap-12">
          <PaymentMethods />
          <div className="text-content-inverse/50 space-y-3 text-xs lg:text-right">
            <LanguageSelect tone="inverse" />
            <p>{t('footer.rights', { year: new Date().getFullYear() })}</p>
          </div>
        </div>
      </Container>
    </footer>
  );
}
