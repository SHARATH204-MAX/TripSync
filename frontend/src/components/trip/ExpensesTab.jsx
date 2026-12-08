import React, { useCallback, useEffect, useState } from 'react';
import { expensesApi } from '../../api/endpoints';
import { Alert } from '../Alert';

const CATEGORIES = [
  'ACCOMMODATION',
  'TRANSPORT',
  'FOOD',
  'ACTIVITIES',
  'SHOPPING',
  'OTHER',
];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function ExpensesTab({ tripId, members }) {
  const [balances, setBalances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');

  // Add Expense form
  const [expTitle, setExpTitle] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expCategory, setExpCategory] = useState('FOOD');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(todayIso());
  const [splits, setSplits] = useState({});
  const [submittingExp, setSubmittingExp] = useState(false);

  // Record Settlement form
  const [payeeId, setPayeeId] = useState('');
  const [settleAmount, setSettleAmount] = useState('');
  const [settleNote, setSettleNote] = useState('');
  const [submittingSettle, setSubmittingSettle] = useState(false);

  const loadBalances = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await expensesApi.getBalances(tripId);
      setBalances(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    loadBalances();
  }, [loadBalances]);

  useEffect(() => {
    if (members.length > 0 && !payeeId) {
      setPayeeId(String(members[0].userId));
    }
    setSplits((prev) => {
      const next = { ...prev };
      members.forEach((m) => {
        if (next[m.userId] === undefined) {
          next[m.userId] = '';
        }
      });
      return next;
    });
  }, [members, payeeId]);

  const handleSplitEqually = () => {
    const total = Number(expAmount);
    if (!total || total <= 0 || members.length === 0) return;
    const totalCents = Math.round(total * 100);
    const count = members.length;
    const baseCents = Math.floor(totalCents / count);
    const remainder = totalCents - baseCents * count;
    const next = {};
    members.forEach((m, idx) => {
      const cents = baseCents + (idx < remainder ? 1 : 0);
      next[m.userId] = (cents / 100).toFixed(2);
    });
    setSplits(next);
  };

  const splitTotal = members.reduce(
    (sum, m) => sum + (Number(splits[m.userId]) || 0),
    0
  );

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess('');

    const total = Number(expAmount);
    const splitItems = members
      .map((m) => ({
        userId: m.userId,
        shareAmount: Number(splits[m.userId] || 0),
      }))
      .filter((s) => s.shareAmount > 0);

    if (splitItems.length === 0) {
      setError('Enter share amounts for at least one member (or click Split Equally).');
      return;
    }

    if (Math.abs(splitTotal - total) > 0.01) {
      setError(
        `Split total (${splitTotal.toFixed(2)}) must equal the expense amount (${total.toFixed(2)}).`
      );
      return;
    }

    setSubmittingExp(true);
    try {
      await expensesApi.create(tripId, {
        title: expTitle.trim(),
        description: expDesc.trim() || null,
        category: expCategory,
        amount: total,
        expenseDate: expDate,
        splits: splitItems,
      });
      setExpTitle('');
      setExpDesc('');
      setExpAmount('');
      const reset = {};
      members.forEach((m) => {
        reset[m.userId] = '';
      });
      setSplits(reset);
      setSuccess('Expense recorded and balances updated.');
      await loadBalances();
    } catch (err) {
      setError(err);
    } finally {
      setSubmittingExp(false);
    }
  };

  const handleCreateSettlement = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess('');
    setSubmittingSettle(true);
    try {
      await expensesApi.createSettlement(tripId, {
        payeeId: Number(payeeId),
        amount: Number(settleAmount),
        note: settleNote.trim() || null,
      });
      setSettleAmount('');
      setSettleNote('');
      setSuccess('Settlement recorded.');
      await loadBalances();
    } catch (err) {
      setError(err);
    } finally {
      setSubmittingSettle(false);
    }
  };

  return (
    <div className="stack-lg">
      <Alert error={error} success={success} onDismiss={() => { setError(null); setSuccess(''); }} />

      <section className="card">
        <div className="section-header">
          <h2 className="card-title">Member Balances</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={loadBalances}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="muted">Loading balances...</p>
        ) : balances.length === 0 ? (
          <p className="muted">No balance records yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Paid</th>
                  <th>Share</th>
                  <th>Sent</th>
                  <th>Received</th>
                  <th>Net Balance</th>
                </tr>
              </thead>
              <tbody>
                {balances.map((b) => {
                  const net = Number(b.netBalance || 0);
                  const cls = net > 0 ? 'text-pos' : net < 0 ? 'text-neg' : '';
                  return (
                    <tr key={b.userId}>
                      <td>
                        <strong>{b.fullName}</strong>
                      </td>
                      <td>{Number(b.totalPaid || 0).toFixed(2)}</td>
                      <td>{Number(b.totalShare || 0).toFixed(2)}</td>
                      <td>{Number(b.settlementsSent || 0).toFixed(2)}</td>
                      <td>{Number(b.settlementsReceived || 0).toFixed(2)}</td>
                      <td className={cls}>
                        <strong>
                          {net > 0 ? `+${net.toFixed(2)}` : net.toFixed(2)}
                        </strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="two-col">
        <section className="card">
          <h2 className="card-title">Add Expense</h2>
          <form onSubmit={handleCreateExpense} className="stack-md">
            <div className="form-grid">
              <div className="field">
                <label htmlFor="exp-title">Title *</label>
                <input
                  id="exp-title"
                  type="text"
                  required
                  maxLength={150}
                  placeholder="Group dinner"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="exp-cat">Category *</label>
                <select
                  id="exp-cat"
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="exp-amt">Amount *</label>
                <input
                  id="exp-amt"
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  placeholder="120.00"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="exp-date">Date *</label>
                <input
                  id="exp-date"
                  type="date"
                  required
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                />
              </div>
              <div className="field field-full">
                <label htmlFor="exp-desc">Description</label>
                <input
                  id="exp-desc"
                  type="text"
                  maxLength={500}
                  placeholder="Optional notes"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                />
              </div>
            </div>

            <div className="split-box">
              <div className="section-header">
                <span className="muted-sm">
                  Splits (Sum: {splitTotal.toFixed(2)} /{' '}
                  {expAmount ? Number(expAmount).toFixed(2) : '0.00'})
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleSplitEqually}
                  disabled={!expAmount || members.length === 0}
                >
                  Split Equally
                </button>
              </div>
              <div className="stack-sm">
                {members.map((m) => (
                  <div key={m.userId} className="split-row">
                    <span>
                      {m.fullName} <span className="muted-sm">({m.role})</span>
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={splits[m.userId] ?? ''}
                      onChange={(e) =>
                        setSplits({ ...splits, [m.userId]: e.target.value })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={submittingExp}>
              {submittingExp ? 'Saving...' : 'Record Expense'}
            </button>
          </form>
        </section>

        <section className="card">
          <h2 className="card-title">Record Settlement</h2>
          <p className="muted-sm">
            Record a payment you sent to another trip member to settle balances.
          </p>
          <form onSubmit={handleCreateSettlement} className="stack-md">
            <div className="field">
              <label htmlFor="settle-payee">Payee (Recipient) *</label>
              <select
                id="settle-payee"
                required
                value={payeeId}
                onChange={(e) => setPayeeId(e.target.value)}
              >
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.fullName} ({m.email})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="settle-amount">Amount *</label>
              <input
                id="settle-amount"
                type="number"
                required
                min="0.01"
                step="0.01"
                placeholder="50.00"
                value={settleAmount}
                onChange={(e) => setSettleAmount(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="settle-note">Note</label>
              <input
                id="settle-note"
                type="text"
                maxLength={500}
                placeholder="UPI / bank transfer reference"
                value={settleNote}
                onChange={(e) => setSettleNote(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submittingSettle || members.length === 0}
            >
              {submittingSettle ? 'Recording...' : 'Record Settlement'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
