/// <reference types="cypress" />

type SessionUser = {
  id: number;
  username: string;
  email?: string;
  emailVerified?: boolean;
  avatar?: string | null;
  fullName?: string | null;
  dept?: string | null;
  entryCount?: number;
  followerCount?: number;
  photoCount?: number;
};

declare global {
  namespace Cypress {
    interface Chainable {
      interceptApi(): Chainable<void>;
      visitGuest(path?: string): Chainable<void>;
      visitAuthed(path?: string, user?: Partial<SessionUser>): Chainable<void>;
      loginViaUi(email?: string, password?: string): Chainable<void>;
      clearSession(): Chainable<void>;
    }
  }
}

const defaultUser: SessionUser = {
  id: 3,
  username: 'tyler_dreams_on',
  email: 'tyler@metu.edu.tr',
  emailVerified: true,
  avatar: null,
  fullName: 'Tayler Durden',
  dept: 'Makine Mühendisliği',
  entryCount: 12,
  followerCount: 3,
  photoCount: 2,
};

Cypress.Commands.add('clearSession', () => {
  Cypress.env('seedUser', null);
});

Cypress.Commands.add('visitGuest', (path = '/') => {
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.removeItem('nb_token');
      win.localStorage.removeItem('nb_user');
    },
  });
});

Cypress.Commands.add('visitAuthed', (path = '/', user = {}) => {
  const me = { ...defaultUser, ...user };
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.setItem('nb_token', 'cypress-mock-token');
      win.localStorage.setItem('nb_user', JSON.stringify(me));
    },
  });
});

Cypress.Commands.add('interceptApi', () => {
  cy.fixture('titles').as('fxTitles');
  cy.fixture('title-detail').as('fxTitle');
  cy.fixture('stats').as('fxStats');
  cy.fixture('me').as('fxMe');
  cy.fixture('neobook-people').as('fxPeople');
  cy.fixture('neobook-page').as('fxPage');
  cy.fixture('channel').as('fxChannel');

  cy.get('@fxTitles').then((titles) => {
    cy.intercept('GET', '**/api/v1/titles', { statusCode: 200, body: titles }).as('getTitles');
    cy.intercept('GET', '**/api/v1/titles?*', { statusCode: 200, body: titles }).as('getTitlesQuery');
  });
  cy.get('@fxTitle').then((detail) => {
    cy.intercept('GET', '**/api/v1/titles/*', { statusCode: 200, body: detail }).as('getTitle');
  });
  cy.get('@fxStats').then((stats) => {
    cy.intercept('GET', '**/api/v1/stats', { statusCode: 200, body: stats }).as('getStats');
  });
  cy.get('@fxMe').then((me) => {
    cy.intercept('GET', '**/api/v1/me', { statusCode: 200, body: me }).as('getMe');
    cy.intercept('POST', '**/api/v1/auth/login', (req) => {
      const email = String(req.body?.email || '');
      const password = String(req.body?.password || '');
      if (email === 'bad@metu.edu.tr' || password === 'wrong') {
        req.reply({
          statusCode: 401,
          body: { error: 'Geçersiz kimlik bilgileri.', code: 'invalid_credentials' },
        });
        return;
      }
      req.reply({ statusCode: 200, body: { token: 'cypress-mock-token', user: me } });
    }).as('postLogin');
    cy.intercept('POST', '**/api/v1/auth/logout', { statusCode: 200, body: {} }).as('postLogout');
    cy.intercept('GET', '**/api/v1/users/*', {
      statusCode: 200,
      body: { ...(me as object), entries: [], favoredEntries: [] },
    }).as('getUser');
  });
  cy.get('@fxPeople').then((people) => {
    cy.intercept('GET', '**/api/v1/neobook', { statusCode: 200, body: people }).as('getNeobook');
  });
  cy.get('@fxPage').then((page) => {
    cy.intercept('GET', '**/api/v1/neobook/*', { statusCode: 200, body: page }).as('getNeobookPage');
  });
  cy.get('@fxChannel').then((channel) => {
    cy.intercept('GET', '**/api/v1/chat/zurna*', { statusCode: 200, body: channel }).as('getChannel');
  });

  cy.intercept('GET', '**/api/v1/me/favorites*', { statusCode: 200, body: { items: [] } }).as('getFavorites');
  cy.intercept('GET', '**/api/v1/entries/badi*', { statusCode: 200, body: { items: [] } }).as('getBadi');
  cy.intercept('GET', '**/api/v1/notifications*', { statusCode: 200, body: { items: [], unread: 0 } }).as('getNotifications');
  cy.intercept('GET', '**/api/v1/messages*', { statusCode: 200, body: { items: [], unread: 0 } }).as('getMessages');
  cy.intercept('GET', '**/api/v1/users/*/photos', { statusCode: 200, body: { items: [] } }).as('getPhotos');
  cy.intercept('POST', '**/api/v1/titles/*/entries', (req) => {
    req.reply({
      statusCode: 200,
      body: {
        id: 999,
        titleId: 5,
        title: 'memento',
        content: req.body?.content || 'deneme',
        author: 'tyler_dreams_on',
        date: new Date().toISOString(),
        votes: 0,
        attachments: [],
      },
    });
  }).as('postEntry');
});

Cypress.Commands.add('loginViaUi', (email = 'tyler@metu.edu.tr', password = 'secret123') => {
  cy.visit('/giris', {
    onBeforeLoad(win) {
      win.localStorage.removeItem('nb_token');
      win.localStorage.removeItem('nb_user');
    },
  });
  cy.get('input[type="email"]').clear().type(email);
  cy.get('input[type="password"]').clear().type(password, { log: false });
  cy.contains('button[type="submit"]', 'giriş yap').click();
  cy.wait('@postLogin');
});

export {};
