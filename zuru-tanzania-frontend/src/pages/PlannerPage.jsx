import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { useConfig } from '../context/ConfigContext.jsx';
import { Button, Input, Select, Textarea, Card, Alert, PageLoader, EmptyState } from '../components/ui.jsx';
import planImg from '../assets/plan.svg?url';

const planBanner = {
  src: planImg,
  alt: 'AI trip planner day-by-day itinerary',
  label: 'AI trip planner',
  caption: 'Describe what you want and the assistant builds a day-by-day plan for your trip.',
};

const toDateInput = (v) => (v ? String(v).slice(0, 10) : '');

export default function PlannerPage() {
  const { config } = useConfig();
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
  const [plans, setPlans] = useState(null);
  const [plansError, setPlansError] = useState('');

  const loadPlans = useCallback(() => {
    api
      .get('/ai/plans')
      .then((r) => {
        setPlans(r.data?.data || []);
        setPlansError('');
      })
      .catch((err) => {
        setPlans([]);
        setPlansError(apiErrorMessage(err, 'Could not load saved plans'));
      });
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const clearResult = () => {
    setResult('');
    setSaved(false);
    setError('');
  };

  const switchTab = (tab) => {
    setActiveTab(tab);
    clearResult();
    if (tab === 'history') loadPlans();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const payload = {
        destination: form.destination.trim() || undefined,
        startDate: form.startDate || undefined,
        endDate: form.endDate || undefined,
        travellers: form.travellers || '1',
        budgetBrief: form.budgetBrief.trim() || undefined,
        notes: form.notes.trim() || undefined,
      };
      const { data } = await api.post('/ai/plan', payload);
      setResult(data?.data?.plan || '');
      setSaved(true);
      loadPlans();
    } catch (err) {
      setResult('');
      setError(apiErrorMessage(err, 'Could not generate your plan'));
    } finally {
      setBusy(false);
    }
  };

  const editPlan = (p) => {
    setForm({
      destination: p.destination || '',
      startDate: toDateInput(p.start_date),
      endDate: toDateInput(p.end_date),
      travellers: String(p.travellers || '1'),
      budgetBrief: p.budget_brief || '',
      notes: p.notes || '',
      style: '',
      tier: '',
    });
    clearResult();
    setActiveTab('new');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openPlan = (p) => {
    setActiveTab('new');
    setError('');
    setSaved(false);
    setResult(p.plan_text || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const aiConfigured = config?.ai?.configured;
  const travellerOptions = [...new Set([1, 2, 3, 4, 5, 6, 7, 8, Number(form.travellers) || 1])].sort((a, b) => a - b);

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
            <Button variant={activeTab === 'new' ? 'primary' : 'outline'} onClick={() => switchTab('new')}>New plan</Button>
            <Button variant={activeTab === 'history' ? 'primary' : 'outline'} onClick={() => switchTab('history')}>Saved plans</Button>
          </div>

          {activeTab === 'new' ? (
            <Card>
              {aiConfigured === false && (
                <div className="mb-4">
                  <Alert tone="info">
                    The AI planner is not configured on this server yet. Generating a plan will still
                    return a basic fallback itinerary.
                  </Alert>
                </div>
              )}
              <form onSubmit={handleSubmit} className="space-y-4">
                <Input label="Destination" placeholder="e.g. Serengeti, Zanzibar, Kilimanjaro" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Start date" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                  <Input label="End date" type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
                </div>
                <Select label="Travellers" value={form.travellers} onChange={(e) => setForm({ ...form, travellers: e.target.value })}>
                  {travellerOptions.map((n) => <option key={n} value={n}>{n} traveller{n > 1 ? 's' : ''}</option>)}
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
          ) : plansError ? (
            <Alert tone="error">{plansError}</Alert>
          ) : plans === null ? (
            <PageLoader />
          ) : plans.length ? (
            <Card>
              <div className="space-y-3">
                {plans.map((p) => (
                  <div key={p.id} className="border border-line rounded-xl p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">{p.destination || 'Unspecified'}</div>
                        <div className="text-xs text-muted">
                          {toDateInput(p.start_date) || 'Any'} → {toDateInput(p.end_date) || 'Any'} · {Number(p.travellers) || 1} traveller{Number(p.travellers) > 1 ? 's' : ''} · {new Date(p.updated_at).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <Button variant="ghost" size="sm" onClick={() => editPlan(p)}>Edit</Button>
                        <Button variant="ghost" size="sm" onClick={() => openPlan(p)}>Open</Button>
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
