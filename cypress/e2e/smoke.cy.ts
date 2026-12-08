describe('smoke', () => {
  beforeEach(() => {
    cy.visitGuest('/');
  });

  it('ana sayfa ve strip yüklenir', () => {
    cy.contains('button', 'neobaraka').should('be.visible');
    cy.contains('button', 'neochat').should('be.visible');
    cy.contains('button', 'neoprofile').should('be.visible');
    cy.get('.nb-strip-count').should('contain', '23').and('contain', '73');
  });

  it('başlık listesi görünür', () => {
    cy.contains('memento').should('be.visible');
    cy.contains('neobaraka').should('be.visible');
  });
});
