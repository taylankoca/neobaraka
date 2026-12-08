import './commands';

beforeEach(() => {
  // SPA always talks to /api/v1 through the Express proxy.
  cy.interceptApi();
});
