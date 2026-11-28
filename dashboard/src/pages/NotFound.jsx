import { TriangleAlert } from 'lucide-react';

export default function NotFound({ onNavigate }) {
  return <div className="empty-panel"><span className="empty-icon"><TriangleAlert size={21} /></span><h3>Page not found</h3><p>This dashboard route does not exist. No page data or server configuration was changed.</p><button className="outline-button" onClick={() => onNavigate('overview')}>Return to overview</button></div>;
}
