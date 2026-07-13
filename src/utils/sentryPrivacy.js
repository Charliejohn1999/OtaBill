const PRIVATE_HEADER_NAMES = new Set(['authorization', 'cookie', 'set-cookie'])

export function sanitizeSentryEvent(event) {
  if (!event?.request) return event

  // URLs de documents publics et queries peuvent contenir un token signé.
  delete event.request.url
  delete event.request.query_string
  delete event.request.data
  delete event.request.cookies

  if (event.request.headers) {
    for (const name of Object.keys(event.request.headers)) {
      if (PRIVATE_HEADER_NAMES.has(name.toLowerCase())) delete event.request.headers[name]
    }
  }

  return event
}
