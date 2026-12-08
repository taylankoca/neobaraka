describe('navigasyon', () => {
  beforeEach(() => {
    cy.visitGuest('/');
  });

  it('strip ile neochat’e gider', () => {
    cy.contains('.nb-strip button', 'neochat').click();
    cy.url().should('include', '/neochat');
  });

  it('strip ile neoprofile’a gider', () => {
    cy.contains('.nb-strip button', 'neoprofile').click();
    cy.url().should('include', '/neoprofile');
  });

  it('sözleşmeye gider', () => {
    cy.visitGuest('/giris');
    cy.contains('button', 'kullanıcı sözleşmesi').click();
    cy.url().should('include', '/sozlesme');
  });
});
