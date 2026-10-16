import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { Button, Input, Select, Textarea, Card, Badge, Alert, PageLoader, EmptyState } from '../components/ui.jsx';
import planImg from '../assets/plan.svg?url';

const planBanner = {
  src: planImg,
  alt: 'AI trip planner day-by-day itinerary',
  label: 'AI trip planner',
  caption: 'Describe what you want and the assistant builds a day-by-day plan for your trip.',
};

const DESTINATIONS = [
  '',
  'Serengeti National Park',
  'Ngorongoro Crater',
  'Mount Kilimanjaro',
  'Zanzibar (Stone Town)',
  'Tarangire National Park',
  'Selous / Nyerere National Park',
  'Anywhere in Tanzania',
];

const STYLES = ['budget', 'family', 'couple', 'solo', 'adventure', 'relaxing', 'culture'];
const TIERS = ['budget', 'mid', 'premium', 'full'];

export default function PlannerPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('new');
  const [form, setForm] = useState({
    destination: '',
    startDate: '',
    endDate: '',
    travellers: '1',
    budgetBrief: '',
    notes: '',
    style: '',
    tier: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [saved, setSaved] = useState(false);

  return (
    <div>
      <section className="px-6 md:px-14 pt-14 pb-10">
        <div className="max-w-4xl mx-auto">
          <h1 className="font-display font-bold text-3xl md:text-4xl leading-tight mb-2">AI trip planner</h1>
          <div className="relative rounded-2xl overflow-hidden bg-[#0f172a] shadow-sm">
            <img src={planBanner.src} alt={planBanner.alt} className="w-full h-[280px] object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-[#0f172a]/70 to-transparent" />
            <div className="absolute inset-0 px-6 md:px-14 pt-16 pb-8 text-white">
              <h1 className="font-display font-bold text-3xl md:text-4xl leading-tight mb-3">{planBanner.label}</h1>
              <p className="text-sm text-muted mb-8 max-w-2xl">{planBanner.caption}</p>
            </div>
          </div>

          <div className="flex gap-2 mb-8">
            <Button variant={activeTab === 'new' ? 'primary' : 'outline'} onClick={() => { setActiveTab('new'); setResult(''); setSaved(false); }}>New plan</Button>
            <Button variant={activeTab === 'history' ? 'primary' : 'outline'} onClick={() => { setActiveTab('history'); setResult(''); setSaved(false); }}>Saved plans</Button>
          </div>

          {activeTab === 'new' ? (
            <Card>
              <form onSubmit={handleSubmit} className="space-y-4">
                <Input label="Destination" placeholder="e.g. Serengeti, Zanzibar, Kilimanjaro" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Start date" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                  <Input label="End date" type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
                </div>
                <Select label="Travellers" value={form.travellers} onChange={(e) => setForm({ ...form, travellers: e.target.value })}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n} traveller{n > 1 ? 's' : ''}</option>)}
                </Select>
                <Input label="Budget brief" placeholder="e.g. TZS 1,500,000 for 4 days" value={form.budgetBrief} onChange={(e) => setForm({ ...form, budgetBrief: e.target.value })} />
                <Textarea
                  label="Extra notes"
                  rows={4}
                  placeholder="Style, interests, must-sees, transport preferences…"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
                {error && <Alert tone="error">{error}</Alert>}
                {saved && <Alert tone="success">Plan generated and saved.</Alert>}
                <Button type="submit" disabled={busy} className="w-full justify-center">{busy ? 'Generating…' : 'Generate plan'}</Button>
              </form>
            </Card>
          ) : plans && plans.length ? (
            <Card>
              <div className="space-y-3">
                {plans.map((p) => (
                  <div key={p.id} className="border border-line rounded-xl p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{p.destination || 'Unspecified'}</div>
                        <div className="text-xs text-muted">
                          {p.startDate} → {p.endDate} · {p.travellers} traveller{p.travellers > 1 ? 's' : ''} · {new Date(p.updated_at).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <Button variant="ghost" size="sm" onClick={clearResult}>Edit</Button>
                        <Button variant="ghost" size="sm">Open</Button>
                      </div>
                    </div>
                    <p className="text-xs text-muted mt-2 line-clamp-2">{p.plan_text}</p>
                  </div>
                ))}
              </div>
            </Card>
          ) : (
            <EmptyState title="No saved plans yet" hint="Create a new plan to see it here." />
          )}

          {result && (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-line bg-white p-6 shadow-sm">
                <h2 className="font-display font-semibold text-2xl mb-2">Your plan</h2>
                <pre className="whitespace-pre-wrap font-sans text-sm text-ink leading-relaxed">{result}</pre>
              </div>
              <div className="flex gap-2">
                <Button onClick={clearResult} variant="outline">Change destination</Button>
                <Button as={Link} to="/" variant="ghost">Back home</Button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
