// Purpose: Provides shared React helpers, UI widgets, and dashboard utilities used across student and faculty pages.
// Shared helpers + components (React via CDN, icons from lucide-react only)
const { useState, useEffect, useCallback, useRef } = React;
const I = LucideReact;

const token = sessionStorage.getItem('token');
const role = window.sessionRole();
const userEmail = sessionStorage.getItem('userEmail');
const authHeaders = json => ({ ...(json ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}` });
function handleLogout() {
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('role');
  sessionStorage.removeItem('userEmail');
  window.location.href = './';
}

const SLOTS = [
  { value: '08:00 - 09:00', label: '08:00 AM - 09:00 AM' },
  { value: '09:00 - 10:00', label: '09:00 AM - 10:00 AM' },
  { value: '10:00 - 11:00', label: '10:00 AM - 11:00 AM' },
  { value: '11:00 - 12:00', label: '11:00 AM - 12:00 PM' },
  { value: '12:00 - 13:00', label: '12:00 PM - 01:00 PM' },
  { value: '13:00 - 14:00', label: '01:00 PM - 02:00 PM' },
  { value: '14:00 - 15:00', label: '02:00 PM - 03:00 PM' },
  { value: '15:00 - 16:00', label: '03:00 PM - 04:00 PM' },
  { value: '16:00 - 17:00', label: '04:00 PM - 05:00 PM' },
  { value: '17:00 - 18:00', label: '05:00 PM - 06:00 PM' }
];
const CAMPUS_LOCATIONS = [
  { building: 'Heritage Block', facility: 'Human Resources', location: 'Room 101' },
  { building: 'Heritage Block', facility: 'Placement office', location: 'Room 103' },
  { building: 'Heritage Block', facility: 'Examination office', location: 'Room 1' },
  { building: 'Business Block – 13', facility: 'First-year block', location: 'Building number 13' },
  { building: 'Business Block – 13', facility: 'MCA event venue', location: 'Room 507' },
  { building: 'Electronics Block – 17', facility: 'Electronics / ECE / ETE', location: 'ECE/TC on the 5th floor' },
  { building: 'Automobile Block – 03', facility: 'Automobile Engineering', location: 'Exact classroom numbers not verified' },
  { building: 'New Engineering Block – 04', facility: 'Aeronautical Engineering', location: 'Exact classroom numbers not verified' },
  { building: 'IT-ML Block – 22', facility: 'IT / ML building', location: 'Near Nelson Mandela Hostel' }
];
const isMorning = slot => parseInt(slot.value.split(':')[0], 10) < 13;   // locked by default
const isSlotLockExempt = (resource, date) => {
  if (['Block 1 - Heritage Block', 'Block 2'].includes(resource?.building)) return true;
  if (resource?.type?.toLowerCase().includes('auditorium')) return true;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [year, month, day] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday === 0 || weekday === 6;
};
const slotRange = (date, value) => { const [s, e] = value.split(' - '); return [new Date(`${date}T${s}:00+05:30`), new Date(`${date}T${e}:00+05:30`)]; };
const dateOf = v => new Date(v).toLocaleDateString();
const timeOf = v => new Date(v).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef();
  const show = useCallback((message, type = 'error') => {
    setToast({ message, type });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);
  return [toast, show];
}

function Toast({ toast }) {
  if (!toast) return null;
  const Icon = toast.type === 'success' ? I.CheckCircle2 : I.AlertCircle;
  return <div className={`toast toast--${toast.type}`} role="status"><Icon size={18} strokeWidth={1.5} />{toast.message}</div>;
}

function CampusDirectory() {
  return (
    <details className="panel campus-directory">
      <summary>Campus locations</summary>
      <p className="muted campus-directory-note">Building and floor references are informational; only entries with a specific room are available in booking.</p>
      <table className="tbl">
        <thead><tr><th>Building</th><th>Department or facility</th><th>Room / location</th></tr></thead>
        <tbody>{CAMPUS_LOCATIONS.map((item, index) => (
          <tr key={`${item.building}-${item.facility}-${index}`}>
            <td data-label="Building">{item.building}</td>
            <td data-label="Department or facility">{item.facility}</td>
            <td data-label="Room / location">{item.location}</td>
          </tr>
        ))}</tbody>
      </table>
    </details>
  );
}

function NotificationCenter() {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const unreadCount = notifications.filter(notification => !notification.readAt).length;

  const loadNotifications = useCallback(async () => {
    try {
      const response = await fetch(window.apiUrl('/api/notifications'), { headers: authHeaders() });
      if (!response.ok) throw new Error('Could not load notifications.');
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Notification response was invalid.');
      setNotifications(data);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 15000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') loadNotifications();
    };
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [loadNotifications]);

  const markRead = async notification => {
    if (notification.readAt) return;
    try {
      const response = await fetch(window.apiUrl(`/api/notifications/${notification._id}/read`), {
        method: 'PATCH',
        headers: authHeaders()
      });
      if (!response.ok) throw new Error('Could not mark notification as read.');
      const updated = await response.json();
      setNotifications(current => current.map(item => item._id === updated._id ? updated : item));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const markAllRead = async () => {
    try {
      const response = await fetch(window.apiUrl('/api/notifications/read-all'), {
        method: 'PATCH',
        headers: authHeaders()
      });
      if (!response.ok) throw new Error('Could not mark notifications as read.');
      await loadNotifications();
    } catch (err) {
      console.error('Failed to mark notifications as read:', err);
    }
  };

  return (
    <div className="notification-center">
      <button
        className="btn btn-quiet notification-toggle"
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        <I.Bell size={17} strokeWidth={1.5} />
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && (
        <section className="notification-popover" aria-label="Notifications">
          <div className="notification-head">
            <strong>Notifications</strong>
            <button type="button" className="notification-mark-all" disabled={!unreadCount} onClick={markAllRead}>Mark all read</button>
          </div>
          <div className="notification-list">
            {notifications.length === 0
              ? <p className="notification-empty">You&apos;re all caught up.</p>
              : notifications.map(notification => (
                <button
                  type="button"
                  key={notification._id}
                  className={`notification-item${notification.readAt ? '' : ' notification-item--unread'}`}
                  onClick={() => markRead(notification)}
                >
                  <strong>{notification.title}</strong>
                  <span>{notification.message}</span>
                  <small>{new Date(notification.createdAt).toLocaleString()}</small>
                </button>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Shell({ portal, tag, toast, notify, children }) {
  return (
    <>
      <header className="topbar"><div className="topbar-in">
        <div className="brand"><I.Leaf size={22} strokeWidth={1.5} /><span className="brand-name">Smart Campus RMS</span><span className="brand-portal">{portal}</span></div>
        <div className="topbar-right">
          <span className="user">{userEmail}</span>{tag}
          <NotificationCenter />
          <button className="btn btn-quiet" onClick={handleLogout} aria-label="Logout"><I.LogOut size={16} strokeWidth={1.5} /><span className="hide-sm">Logout</span></button>
        </div>
      </div></header>
      <main className="container">
        <AccountSettings notify={notify} />
        <CampusDirectory />
        {children}
      </main>
      <Toast toast={toast} />
    </>
  );
}

function Field({ label, className = '', children }) {
  return <label className={`field ${className}`}><span className="field-label">{label}</span>{children}</label>;
}

function AccountSettings({ notify }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [busy, setBusy] = useState(false);

  const changePassword = async event => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      notify('New password and confirmation do not match.');
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(window.apiUrl('/api/auth/change-password'), {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await response.json();
      notify(data.message || (response.ok ? 'Password changed.' : 'Could not change password.'), response.ok ? 'success' : 'error');
      if (response.ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (err) {
      console.error('Password change request failed:', err);
      notify('Could not contact the server. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const deleteAccount = async event => {
    event.preventDefault();
    if (!window.confirm('Delete your account and all bookings and events associated with it? This cannot be undone.')) return;

    setBusy(true);
    try {
      const response = await fetch(window.apiUrl('/api/auth/delete-account'), {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({ currentPassword: deletePassword })
      });
      const data = await response.json();
      if (!response.ok) {
        notify(data.message || 'Could not delete the account.');
        return;
      }

      notify(data.message || 'Account deleted.', 'success');
      setTimeout(handleLogout, 1200);
    } catch (err) {
      console.error('Account deletion request failed:', err);
      notify('Could not contact the server. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="panel account-settings">
      <summary>Account settings</summary>
      <div className="account-settings-content">
        <form className="account-action" onSubmit={changePassword}>
          <h2>Change password</h2>
          <Field label="Current password"><input className="input" type="password" autoComplete="current-password" required value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} /></Field>
          <Field label="New password"><input className="input" type="password" autoComplete="new-password" minLength="8" maxLength="128" required value={newPassword} onChange={event => setNewPassword(event.target.value)} /></Field>
          <Field label="Confirm new password"><input className="input" type="password" autoComplete="new-password" minLength="8" maxLength="128" required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} /></Field>
          <button type="submit" className="btn btn-primary" disabled={busy}>Update password</button>
        </form>
        <form className="account-action account-action--danger" onSubmit={deleteAccount}>
          <h2>Delete account</h2>
          <p>This permanently deletes your account, bookings, and events you organized.</p>
          <Field label="Current password"><input className="input" type="password" autoComplete="current-password" required value={deletePassword} onChange={event => setDeletePassword(event.target.value)} /></Field>
          <button type="submit" className="btn btn-no" disabled={busy}>Delete my account</button>
        </form>
      </div>
    </details>
  );
}

function StatusBadge({ status }) {
  const s = String(status || '');
  const k = s === 'APPROVED' ? 'ok' : s === 'REJECTED' ? 'no' : 'wait';
  const Icon = { ok: I.CheckCircle2, no: I.XCircle, wait: I.Hourglass }[k];
  return <span className={`badge badge--${k}`}><Icon size={14} strokeWidth={1.75} />{s.toUpperCase().replace(/_/g, ' ')}</span>;
}

function When({ b }) { return <>{dateOf(b.start_time)}<small className="sub">{timeOf(b.start_time)} - {timeOf(b.end_time)}</small></>; }

function SlotGrid({ items, onPick }) {
  return (
    <div className="slots" role="group" aria-label="Time slots">
      {items.map(s => { const Icon = I[s.icon]; return (
        <button key={s.value} type="button" className={`slot slot--${s.state}`} disabled={s.disabled} aria-pressed={s.state === 'picked'} onClick={() => onPick(s)}>
          <Icon size={18} strokeWidth={1.5} /><span className="slot-time">{s.label}</span><span className="slot-text">{s.text}</span>
        </button>); })}
    </div>
  );
}

function Legend({ items }) {
  return <div className="legend">{items.map(([k, t]) => <span key={k}><i className={`dot dot--${k}`} />{t}</span>)}</div>;
}

function Empty({ icon, children }) { const Icon = I[icon]; return <div className="empty"><Icon size={28} strokeWidth={1.25} /><span>{children}</span></div>; }