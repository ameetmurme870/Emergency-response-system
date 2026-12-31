import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Pencil, Plus, Trash2, UserCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSafety } from '../context/SafetyContext';
import { apiRequest } from '../lib/api';
import { Contact } from '../types';

export const ContactsPage: React.FC = () => {
  const { user } = useAuth();
  const { contacts, refreshContacts } = useSafety();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState('Family');
  const [whatsapp, setWhatsapp] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRel, setEditRel] = useState('');

  if (!user) {
    return (
      <div className="glass-card p-6 rounded-2xl text-center text-sm space-y-3">
        <p>Please sign in to manage your emergency contacts.</p>
        <Link
          to="/auth"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl btn-primary text-sm font-bold"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedRel = relationship.trim() || 'Family';

    if (!trimmedName) {
      setError('Please enter a contact name.');
      return;
    }
    if (trimmedPhone.length < 5) {
      setError('Please enter a valid phone number (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/api/contacts', {
        method: 'POST',
        body: JSON.stringify({
          name: trimmedName,
          phone: trimmedPhone,
          relationship: trimmedRel,
          whatsapp_opt_in: whatsapp,
          priority: Math.min(contacts.length + 1, 5),
        }),
      });
      setName('');
      setPhone('');
      setRelationship('Family');
      await refreshContacts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add contact');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (c: Contact) => {
    setEditingId(c.id);
    setEditName(c.name);
    setEditPhone(c.phone);
    setEditRel(c.relationship);
  };

  const saveEdit = async (id: number) => {
    setError('');
    try {
      await apiRequest(`/api/contacts/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editName.trim(),
          phone: editPhone.trim(),
          relationship: editRel.trim() || 'Family',
        }),
      });
      setEditingId(null);
      await refreshContacts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update contact');
    }
  };

  const handleDelete = async (id: number) => {
    setError('');
    try {
      await apiRequest(`/api/contacts/${id}`, { method: 'DELETE' });
      await refreshContacts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete contact');
    }
  };

  const toggleWhatsapp = async (id: number, current: boolean) => {
    setError('');
    try {
      await apiRequest(`/api/contacts/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ whatsapp_opt_in: !current }),
      });
      await refreshContacts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update WhatsApp preference');
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-card p-5 sm:p-6 rounded-2xl">
        <h1 className="text-xl font-black mb-1">Emergency Contacts</h1>
        <p className="text-xs text-slate-500 mb-4">
          These contacts receive SMS, WhatsApp, and live <code>/track</code> links during emergencies and Battery Guard alerts.
        </p>

        {error && <p className="text-xs text-rose-600 font-semibold mb-2">{error}</p>}

        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            required
            placeholder="Contact Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
          />
          <input
            required
            placeholder="Phone (+91...)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
          />
          <input
            placeholder="Relationship"
            value={relationship}
            onChange={(e) => setRelationship(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
          />
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={whatsapp}
                onChange={(e) => setWhatsapp(e.target.checked)}
              />
              WhatsApp
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 px-3 rounded-xl btn-primary text-sm flex items-center justify-center gap-1 disabled:opacity-60"
            >
              <Plus className="w-4 h-4" /> {submitting ? 'Adding...' : 'Add'}
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {contacts.map((c) => (
          <div
            key={c.id}
            className="glass-card p-4 rounded-2xl flex flex-col justify-between gap-3"
          >
            {editingId === c.id ? (
              <div className="space-y-2">
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                />
                <input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                />
                <input
                  value={editRel}
                  onChange={(e) => setEditRel(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                />
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => saveEdit(c.id)}
                    className="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Save
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-bold flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" /> Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-base flex items-center gap-1.5 truncate">
                      <UserCheck className="w-4 h-4 text-rose-600 shrink-0" />
                      {c.name}
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 shrink-0">
                      {c.relationship}
                    </span>
                  </div>
                  <p className="text-sm font-mono text-slate-600 dark:text-slate-300 mt-1">{c.phone}</p>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => toggleWhatsapp(c.id, c.whatsapp_opt_in)}
                    className={`text-xs font-bold px-2.5 py-1 rounded-lg transition ${
                      c.whatsapp_opt_in
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                    }`}
                  >
                    WhatsApp: {c.whatsapp_opt_in ? 'ON' : 'OFF'}
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => startEdit(c)}
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label="Edit contact"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(c.id)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      aria-label="Delete contact"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
