export const quotationLayouts = [
  {
    id: 'designon',
    name: 'Design On original',
    description:
      'Your original letter layout, company logo, red headings, recipient row and selected platform fee.',
  },
  {
    id: 'studio',
    name: 'Studio',
    description: 'A signature purple palette with a soft cover panel and clear fee cards.',
  },
  {
    id: 'executive',
    name: 'Executive',
    description: 'A bold navy cover with warm gold details for a formal proposal.',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Generous white space, charcoal type and refined green details.',
  },
] as const;
export type QuotationLayoutId = (typeof quotationLayouts)[number]['id'];
export const quotationLayout = (id?: string) =>
  quotationLayouts.find((layout) => layout.id === id) ||
  quotationLayouts.find((layout) => layout.id === 'studio')!;
