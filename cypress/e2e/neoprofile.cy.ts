describe('neoprofile', () => {
  it('misafire giriş ister', () => {
    cy.visitGuest('/neoprofile');
    cy.contains('h1', 'neoprofile').should('be.visible');
    cy.contains('button', 'giriş yap').should('be.visible');
  });

  it('/neobook adresini /neoprofile’a yönlendirir', () => {
    cy.visitGuest('/neobook');
    cy.url().should('include', '/neoprofile');
  });

  it('girişli kullanıcı kişi listesini görür', () => {
    cy.visitAuthed('/neoprofile');
    cy.contains('.nbk-side-head', 'kişiler').should('be.visible');
    cy.contains('.nbk-person', '@tyler_dreams_on').should('be.visible');
    cy.contains('.nbk-person', '@thewspy').should('be.visible');
  });

  it('kişi sayfasında künye ve yorumlar görünür', () => {
    cy.visitAuthed('/neoprofile/tyler_dreams_on');
    cy.contains('Tayler Durden').should('be.visible');
    cy.contains('yorumlar').should('be.visible');
    cy.contains('sağlam adamdır').should('be.visible');
  });
});
