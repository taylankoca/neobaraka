describe('neochat', () => {
  it('misafire giriş ister', () => {
    cy.visitGuest('/neochat');
    cy.contains('neochat için').should('be.visible');
    cy.contains('button', 'giriş yap').should('be.visible');
    cy.contains('.nb-mirc-chan', '#zurna').should('be.visible');
  });

  it('girişli kullanıcı kanal ve aramayı görür', () => {
    cy.visitAuthed('/neochat');
    cy.contains('.nbk-side-head', 'kanallar').should('be.visible');
    cy.get('input[aria-label="kanal veya kişi ara"]').should('be.visible');
    cy.contains('.nb-mirc-chan', '#zurna').should('be.visible');
    cy.contains('cypress buradan geçti').should('be.visible');
  });

  it('kişiyi arayıp özel sohbet açar', () => {
    cy.intercept('GET', '**/api/v1/messages/thewspy*', {
      statusCode: 200,
      body: { items: [] },
    }).as('getDm');
    cy.visitAuthed('/neochat');
    cy.get('input[aria-label="kanal veya kişi ara"]').type('thew');
    cy.contains('.nbk-person', '@thewspy').click();
    cy.wait('@getDm');
    cy.get('.nb-topic strong').should('contain', '@thewspy');
  });
});
