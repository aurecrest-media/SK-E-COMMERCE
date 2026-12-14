/**
 * Subscribes an email to SK Envision's Klaviyo list and sets profile
 * properties, from the server with the private key. Used by /api/subscribe
 * and the spin wheel (which stores the shopper's welcome code on the profile
 * so the welcome email can show it).
 *
 * Needs KLAVIYO_PRIVATE_API_KEY and KLAVIYO_LIST_ID. Addresses at the
 * reserved example.com domain are never sent, so tests stay out of Klaviyo.
 */

const KLAVIYO_API = 'https://a.klaviyo.com/api';
const KLAVIYO_REVISION = '2025-01-15';

/** Reserved for documentation and tests (RFC 2606): never a real shopper. */
export const isTestEmail = (email) => /@(.+\.)?example\.com$/i.test(String(email ?? ''));

/**
 * @param {{email: string, firstName?: string, source: string, properties?: object}} input
 * @returns {Promise<'ok'|'skipped'|'unconfigured'|'failed'>}
 */
export async function subscribeProfile({ email, firstName, source, properties }) {
  if (isTestEmail(email)) return 'skipped';
  const apiKey = process.env.KLAVIYO_PRIVATE_API_KEY;
  const listId = process.env.KLAVIYO_LIST_ID;
  if (!apiKey || !listId) return 'unconfigured';

  const headers = {
    Authorization: `Klaviyo-API-Key ${apiKey}`,
    revision: KLAVIYO_REVISION,
    accept: 'application/vnd.api+json',
    'content-type': 'application/vnd.api+json',
  };

  // Subscribe with explicit email marketing consent and add to the list.
  const subscribe = await fetch(`${KLAVIYO_API}/profile-subscription-bulk-create-jobs`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      data: {
        type: 'profile-subscription-bulk-create-job',
        attributes: {
          custom_source: `SK Envision site: ${source}`,
          profiles: {
            data: [
              {
                type: 'profile',
                attributes: {
                  email,
                  subscriptions: { email: { marketing: { consent: 'SUBSCRIBED' } } },
                },
              },
            ],
          },
        },
        relationships: { list: { data: { type: 'list', id: listId } } },
      },
    }),
  });
  if (!subscribe.ok) {
    console.error('Klaviyo subscribe failed', subscribe.status, await subscribe.text());
    return 'failed';
  }

  // The subscribe job only takes email and consent; name and properties go separately.
  if (firstName || properties) {
    const profile = await fetch(`${KLAVIYO_API}/profile-import`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        data: {
          type: 'profile',
          attributes: {
            email,
            ...(firstName ? { first_name: firstName } : {}),
            properties: { signup_source: source, ...properties },
          },
        },
      }),
    });
    if (!profile.ok) console.error('Klaviyo profile update failed', profile.status);
  }
  return 'ok';
}
