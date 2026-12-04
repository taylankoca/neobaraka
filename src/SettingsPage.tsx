import { FormEvent, useState } from 'react';
import { api } from './api';

type Tab = 'password' | 'account';

const TABS: { id: Tab; label: string }[] = [
  { id: 'password', label: 'şifre' },
  { id: 'account', label: 'hesap' },
];

export default function SettingsPage({ onFlash }: { onFlash: (msg: string) => void }) {
  const [tab, setTab] = useState<Tab>('password');
  const [currentPassword, setCurrentPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [againPassword, setAgainPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (nextPassword.length < 8) {
      onFlash('yeni şifre en az 8 karakter olmalı');
      return;
    }
    if (nextPassword !== againPassword) {
      onFlash('yeni şifreler aynı değil');
      return;
    }
    setSaving(true);
    try {
      await api.changePassword(currentPassword, nextPassword);
      setCurrentPassword('');
      setNextPassword('');
      setAgainPassword('');
      onFlash('şifre güncellendi');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      onFlash(message || 'şifre güncellenemedi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="nb-page">
      <h1 className="text-2xl mb-5">ayarlar</h1>
      <div className="nb-tabs" role="tablist">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? 'is-on' : ''}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === 'password' ? (
        <form onSubmit={savePassword} className="max-w-md space-y-4">
          <label className="block text-sm">
            <span className="text-metu-gray">mevcut şifre</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="nb-input mt-1"
            />
          </label>
          <label className="block text-sm">
            <span className="text-metu-gray">yeni şifre</span>
            <input
              type="password"
              value={nextPassword}
              onChange={(e) => setNextPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className="nb-input mt-1"
            />
          </label>
          <label className="block text-sm">
            <span className="text-metu-gray">yeni şifre, tekrar</span>
            <input
              type="password"
              value={againPassword}
              onChange={(e) => setAgainPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className="nb-input mt-1"
            />
          </label>
          <button type="submit" disabled={saving} className="nb-btn">
            {saving ? 'kaydediliyor…' : 'şifreyi güncelle'}
          </button>
        </form>
      ) : (
        <p className="text-sm text-metu-gray max-w-md">
          hesap dondurma ve kapatma bu sekmeye eklenecek.
        </p>
      )}
    </div>
  );
}
