const hasOpenOverlay = (doc: Document) =>
  doc.querySelector('[role="menu"], [role="dialog"], [role="alertdialog"]') !== null

export default hasOpenOverlay
