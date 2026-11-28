export default function PageHeader({ title, subtitle, eyebrow = 'KIRTI CONTROL CENTER' }) {
  return <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="page-subtitle">{subtitle}</p></div></div>;
}
