import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

const EMPTY = { url: '', title: '', code: '' };

function validate({ url, code }) {
  const errors = {};
  if (!/^https?:\/\/\S+$/i.test(url.trim())) errors.url = 'URL phải bắt đầu bằng http:// hoặc https://';
  if (code.trim() && !/^[A-Za-z0-9_-]{3,32}$/.test(code.trim())) errors.code = 'Mã 3-32 ký tự: chữ, số, _ hoặc -';
  return errors;
}

export default function App() {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setLinks(await api('/links'));
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const reset = () => { setForm(EMPTY); setEditing(null); setErrors({}); setMessage(''); };

  async function submit(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    setMessage('');
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await api(editing ? `/links/${editing}` : '/links', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(form),
      });
      reset();
      await load();
    } catch (err) {
      setErrors(err.fields || {});
      if (!err.fields) setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(link) {
    if (!window.confirm(`Xóa link /r/${link.code}?`)) return;
    try {
      await api(`/links/${link.id}`, { method: 'DELETE' });
      if (editing === link.id) reset();
      if (detail?.id === link.id) setDetail(null);
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function showDetail(id) {
    try {
      setDetail(await api(`/links/${id}`));
    } catch (err) {
      setMessage(err.message);
    }
  }

  const field = (name, label, placeholder) => (
    <label>
      {label}
      <input value={form[name]} placeholder={placeholder}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
      {errors[name] && <small className="error">{errors[name]}</small>}
    </label>
  );

  return (
    <main>
      <h1>LinkApp</h1>
      <form onSubmit={submit} noValidate>
        {field('url', 'URL gốc', 'https://...')}
        {field('title', 'Tiêu đề', 'Không bắt buộc')}
        {field('code', 'Mã tùy chọn', 'Để trống để tự sinh')}
        <div>
          <button disabled={saving}>{saving ? 'Đang lưu…' : editing ? 'Cập nhật' : 'Rút gọn'}</button>
          {editing && <button type="button" onClick={reset}>Hủy</button>}
        </div>
      </form>
      {message && <p className="error">{message}</p>}

      {loading && <p>Đang tải…</p>}
      {loadError && <p className="error">{loadError} <button onClick={load}>Thử lại</button></p>}
      {!loading && !loadError && !links.length && <p>Chưa có link nào.</p>}

      <ul>
        {links.map((l) => (
          <li key={l.id}>
            <div>
              <strong>{l.title || l.code}</strong>
              <a href={`/r/${l.code}`} target="_blank" rel="noreferrer">/r/{l.code}</a>
              <span className="url">{l.url}</span>
            </div>
            <span>{l.clicks} click</span>
            <button onClick={() => showDetail(l.id)}>Chi tiết</button>
            <button onClick={() => {
              setEditing(l.id); setErrors({}); setMessage('');
              setForm({ url: l.url, title: l.title, code: l.code });
            }}>Sửa</button>
            <button onClick={() => remove(l)}>Xóa</button>
          </li>
        ))}
      </ul>

      {detail && (
        <section>
          <h2>Click theo ngày: /r/{detail.code}</h2>
          {detail.daily.length
            ? detail.daily.map((d) => <p key={d.day}>{d.day}: {d.clicks}</p>)
            : <p>Chưa có lượt click.</p>}
          <button onClick={() => setDetail(null)}>Đóng</button>
        </section>
      )}
    </main>
  );
}
