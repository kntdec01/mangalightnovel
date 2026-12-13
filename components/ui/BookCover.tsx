type Props = {
  title: string;
  coverUrl?: string | null;
  kicker?: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  children?: React.ReactNode;
};

function paletteIndex(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash % 6;
}

export default function BookCover({
  title,
  coverUrl,
  kicker = 'LOXADA',
  subtitle,
  size = 'md',
  className = '',
  children,
}: Props) {
  const sizeClass = size === 'sm' ? 'book-cover-sm' : size === 'lg' ? 'book-cover-lg' : '';
  const paletteClass = `book-cover-p${paletteIndex(title)}`;

  return (
    <div className={`book-cover ${sizeClass} ${className}`.trim()}>
      {coverUrl ? (
        <img src={coverUrl} alt={title} loading="lazy" />
      ) : (
        <div className={`book-cover-art ${paletteClass}`}>
          <span className="book-cover-kicker">{kicker}</span>
          <strong className="book-cover-title">{title}</strong>
          <span className="book-cover-foot">{subtitle || 'Loxada Books'}</span>
        </div>
      )}
      {children}
    </div>
  );
}
