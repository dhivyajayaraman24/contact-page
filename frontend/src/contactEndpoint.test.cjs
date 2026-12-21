const { CONTACT_API_PATH } = require('./contactEndpoint.cjs');

test('uses the same-origin contact API path', () => {
  expect(CONTACT_API_PATH).toBe('/api/contact');
});
