import { describe, expect, it } from 'vitest'
import { sanitizeSentryEvent } from './sentryPrivacy.js'

describe('sanitizeSentryEvent', () => {
  it('removes public-link tokens, request bodies and authentication material', () => {
    const event = sanitizeSentryEvent({
      request: {
        url: 'https://otabill.test/p/a-private-token',
        query_string: 'token=a-private-token',
        data: { iban: 'CH0000000000000000000' },
        cookies: { otabill_session: 'secret' },
        headers: { Authorization: 'Bearer secret', cookie: 'secret', Accept: 'application/json' },
      },
    })

    expect(event.request).toEqual({ headers: { Accept: 'application/json' } })
  })
})
