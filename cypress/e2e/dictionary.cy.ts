describe('sözlük', () => {
  beforeEach(() => {
    cy.clearSession();
  });

  it('başlık açılır ve entry’ler görünür', () => {
    cy.visitGuest('/');
    cy.contains('.nb-side button', 'memento').click();
    cy.url().should('include', '/baslik/');
    cy.contains('nolan').should('be.visible');
    cy.contains('tersine anlatım').should('be.visible');
  });

  it('misafir entry giremez', () => {
    cy.visitGuest('/baslik/memento');
    cy.contains('entry girmek için').should('be.visible');
    cy.contains('button', 'giriş yapmalısın').should('be.visible');
  });

  it('girişli kullanıcı entry yollar', () => {
    cy.visitAuthed('/baslik/memento');
    cy.get('textarea').first().type('cypress ile deneme entry');
    cy.contains('button[type="submit"]', 'yolla').click();
    cy.wait('@postEntry');
  });
});
