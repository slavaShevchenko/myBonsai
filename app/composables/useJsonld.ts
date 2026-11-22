export function useJsonld(jsonld: () => Record<string, unknown>) {
  useHead({
    script: [
      {
        type: 'application/ld+json',
        textContent: () => JSON.stringify(jsonld()),
      },
    ],
  })
}