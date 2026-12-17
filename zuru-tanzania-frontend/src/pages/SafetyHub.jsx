import { Link } from 'react-router-dom';
import { Button, Card } from '../components/ui.jsx';
import safetyImg from '../assets/safety.svg?url';
import { useLanguage } from '../lib/i18n.jsx';

const safetyBanner = {
  src: safetyImg,
  alt: 'Tanzania emergency contacts and safety guidance',
  label: 'Safety hub',
  caption: 'Emergency contacts, scam alerts, health advice and local laws for Tanzania and Zanzibar.',
};

const EMERGENCY = [
  { label: 'Ambulance', number: '119', note: 'Emergency medical response' },
  { label: 'Police (general)', number: '119', note: 'Security and law enforcement' },
  { label: 'Fire & rescue', number: '119', note: 'Fire, flood and structural emergencies' },
  { label: 'Marine police', number: '118', note: 'Zanzibar waters, beaches and coastal zones' },
  { label: 'Airport ambulance', number: '119', note: 'In-Zanzibar emergency medical response' },
];

const SCAMS = [
  { title: 'Phone scams', body: 'Unknown callers asking for passwords, OTP codes or urgent payment. Zuru Tanzania will never ask for a verification code by phone.' },
  { title: 'Avoid', body: 'Never share two-factor codes, bank details or passwords with anyone, even if they claim to be support. Verify only through official channels.' },
];

const HEALTH = [
  { title: 'Before you go', body: 'Check malaria prophylaxis and yellow-fever requirements with a travel clinic. Carry a basic medical kit and drink bottled or boiled water where tap water is not safe.' },
  { title: 'Food and water', body: 'Eat food that is thoroughly cooked and served hot. Avoid raw salads, unpeeled fruit and ice unless it is made from purified water.' },
  { title: 'Guides and transport', body: 'Use registered guides for safaris and treks. Confirm driver and vehicle details before departure, and agree a price in advance.' },
  { title: 'Alcohol and night safety', body: 'Drink responsibly and never leave your drink unattended. Avoid walking alone at night in unfamiliar neighbourhoods.' },
];

const LAWS = [
  { title: 'Pictures and filming', body: 'Ask permission before photographing or filming people, local communities, military or government sites. Photography of airports and ports without permission is prohibited.' },
  { title: 'Money and goods', body: 'Selling crafts, gems or antiques without a licence can get you fined. Wildlife products (ivory, horn, turtle shells) are illegal to buy, sell or import.' },
  { title: 'Guide and transport', body: 'Use registered guides for safaris and treks. Confirm driver and vehicle details before departure, and agree a price in advance.' },
  { title: 'Night safety', body: 'Avoid walking alone at night in unfamiliar neighbourhoods, especially around tourist areas where distraction and theft scams are common.' },
];

export default function SafetyHub() {
  const { t } = useLanguage();
  return (
    <div>
      <section className="px-6 md:px-14 pt-14 pb-10">
        <div className="max-w-4xl mx-auto">
          <div className="relative rounded-2xl overflow-hidden bg-[#0f172a] shadow-sm">
            <img src={safetyBanner.src} alt={safetyBanner.alt} className="w-full h-[280px] object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-[#0f172a]/70 to-transparent" />
            <div className="absolute inset-0 px-6 md:px-14 pt-16 pb-8 text-white">
              <h1 className="font-display font-bold text-3xl md:text-4xl leading-tight mb-3">{t('safety.title')}</h1>
              <p className="text-sm text-muted mb-8 max-w-2xl">{t('safety.subtitle')}</p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <h2 className="font-display font-semibold text-xl mb-4">{t('safety.emergency_title')}</h2>
              <div className="space-y-3 text-sm">
                {EMERGENCY.map((c) => (
                  <div key={c.label} className="flex items-center justify-between border border-line rounded-xl px-4 py-3">
                    <div>
                      <div className="font-semibold">{c.label}</div>
                      <div className="text-xs text-muted">{c.note}</div>
                    </div>
                    <span className="text-lg font-bold">{c.number}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="font-display font-semibold text-xl mb-4">{t('safety.scam_title')}</h2>
              <div className="space-y-4">
                {SCAMS.map((s) => (
                  <div key={s.title} className="border border-line rounded-xl p-4">
                    <h3 className="font-semibold mb-1">{s.title}</h3>
                    <p className="text-sm text-muted">{s.body}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid gap-6 md:grid-cols-2 mt-6">
            <Card>
              <h2 className="font-display font-semibold text-xl mb-4">{t('safety.health_title')}</h2>
              <div className="space-y-4">
                {HEALTH.map((h) => (
                  <div key={h.title} className="border border-line rounded-xl p-4">
                    <h3 className="font-semibold mb-1">{h.title}</h3>
                    <p className="text-sm text-muted">{h.body}</p>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="font-display font-semibold text-xl mb-4">{t('safety.laws_title')}</h2>
              <div className="space-y-4">
                {LAWS.map((l) => (
                  <div key={l.title} className="border border-line rounded-xl p-4">
                    <h3 className="font-semibold mb-1">{l.title}</h3>
                    <p className="text-sm text-muted">{l.body}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="mt-8 flex flex-wrap gap-3 justify-center">
            <Button as={Link} to="/plan">
              {t('safety.plan_btn')}
            </Button>
            <Button as={Link} to="/offline" variant="outline">
              {t('safety.offline_btn')}
            </Button>
            <Button as={Link} to="/language" variant="outline">
              {t('safety.language_btn')}
            </Button>
            <Button as={Link} to="/translations" variant="outline">
              {t('safety.translations_btn')}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
