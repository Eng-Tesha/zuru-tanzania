import { Link } from 'react-router-dom';
import { useLanguage } from '../lib/i18n.jsx';

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <div className="text-center py-28">
      <p className="font-display text-3xl font-bold mb-2">{t('common.not_found_title')}</p>
      <Link to="/" className="text-gp font-semibold hover:underline">{t('common.back_home_arrow')}</Link>
    </div>
  );
}
