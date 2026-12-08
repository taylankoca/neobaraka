describe('auth', () => {
  beforeEach(() => {
    cy.clearSession();
  });

  it('giriş formu açılır', () => {
    cy.visitGuest('/giris');
    cy.contains('h1', 'neobaraka').should('be.visible');
    cy.get('input[type="email"]').should('be.visible');
    cy.get('input[type="password"]').should('be.visible');
    cy.contains('button[type="submit"]', 'giriş yap').should('be.visible');
  });

  it('yanlış şifrede hata gösterir', () => {
    cy.visitGuest('/giris');
    cy.get('input[type="email"]').type('bad@metu.edu.tr');
    cy.get('input[type="password"]').type('wrong', { log: false });
    cy.contains('button[type="submit"]', 'giriş yap').click();
    cy.wait('@postLogin');
    cy.contains('Geçersiz kimlik bilgileri').should('be.visible');
  });

  it('başarılı giriş sonrası ana sayfaya döner', () => {
    cy.loginViaUi();
    cy.url().should('eq', `${Cypress.config('baseUrl')}/`);
    cy.contains('memento').should('be.visible');
    cy.get('button[aria-label*="hesap menüsü"]').should('be.visible');
  });

  it('çıkış yapılır', () => {
    cy.visitAuthed('/');
    cy.get('button[aria-label*="hesap menüsü"]').click();
    cy.contains('[role="menuitem"]', 'çıkış').click();
    cy.get('button[aria-label="giriş ve kayıt menüsü"]').should('be.visible');
  });
});
