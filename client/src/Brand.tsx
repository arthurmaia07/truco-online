export function Brand({ hero = false }: { hero?: boolean }) {
  const Tag = hero ? 'h1' : 'span';
  return <Tag className={hero ? 'hero-brand' : 'brand'}>
    <img src="/besties.svg" alt="" />
    <span>Truco Besties <small>3.0 Pro Max</small></span>
  </Tag>;
}
