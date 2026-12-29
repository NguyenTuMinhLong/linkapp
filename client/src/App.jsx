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
  const [more, setMore] = useState(false);
  const [copied, setCopied] = useState(null);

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

  const reset = () => { setForm(EMPTY); setEditing(null); setErrors({}); setMessage(''); setMore(false); };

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

  async function toggleDetail(id) {
    if (detail?.id === id) return setDetail(null);
    try {
      setDetail(await api(`/links/${id}`));
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function copy(link) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/r/${link.code}`);
      setCopied(link.id);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      setMessage('Trình duyệt không cho chép. Hãy chép link thủ công.');
    }
  }

  function edit(link) {
    setEditing(link.id); setErrors({}); setMessage('');
    setForm({ url: link.url, title: link.title, code: link.code });
    window.scrollTo({ top: 0 });
  }

  const field = (name, label, placeholder) => (
    <div className={`field field-${name}`}>
      <label htmlFor={name} className="sr-only">{label}</label>
      <input id={name} value={form[name]} placeholder={placeholder} autoComplete="off" spellCheck="false"
        inputMode={name === 'url' ? 'url' : undefined} aria-invalid={Boolean(errors[name])}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
      {errors[name] && <small className="error">{errors[name]}</small>}
    </div>
  );

  const showMore = more || editing || errors.title || errors.code;

  return (
    <main>
      <h1>linkapp</h1>

      <form onSubmit={submit} noValidate>
        <div className="bar">
          {field('url', 'URL gốc', 'Dán link dài vào đây')}
          <button className="primary" disabled={saving}>
            {saving ? 'Đang lưu…' : editing ? 'Cập nhật' : 'Rút gọn'}
          </button>
        </div>
        {showMore && (
          <div className="extra">
            {field('title', 'Tiêu đề', 'Tiêu đề (không bắt buộc)')}
            {field('code', 'Mã tùy chọn', 'Mã riêng (để trống để tự sinh)')}
          </div>
        )}
        {editing
          ? <button type="button" className="quiet" onClick={reset}>Hủy sửa</button>
          : !showMore && <button type="button" className="quiet" onClick={() => setMore(true)}>Thêm tiêu đề, mã riêng</button>}
      </form>
      {message && <p className="error" role="alert">{message}</p>}

      {loading && <p className="note">Đang tải…</p>}
      {loadError && <p className="error">{loadError} <button className="quiet" onClick={load}>Thử lại</button></p>}
      {!loading && !loadError && !links.length && <p className="note">Chưa có link nào. Dán link đầu tiên ở trên.</p>}

      <ul>
        {links.map((l) => (
          <li key={l.id}>
            <div className="head">
              <a className="short" href={`/r/${l.code}`} target="_blank" rel="noreferrer">/r/{l.code}</a>
              <button className="quiet count" aria-expanded={detail?.id === l.id} onClick={() => toggleDetail(l.id)}>
                {l.clicks} lượt bấm
              </button>
            </div>
            <p className="target">{l.title && <span>{l.title}</span>}{l.url}</p>
            <div className="actions">
              <button className="quiet" onClick={() => copy(l)}>{copied === l.id ? 'Đã chép' : 'Chép'}</button>
              <button className="quiet" onClick={() => edit(l)}>Sửa</button>
              <button className="quiet danger" onClick={() => remove(l)}>Xóa</button>
            </div>
            {detail?.id === l.id && (
              detail.daily.length ? (
                <dl className="daily">
                  {detail.daily.map((d) => (
                    <div key={d.day}>
                      <dt>{d.day}</dt>
                      <dd><i style={{ width: `${(d.clicks / Math.max(...detail.daily.map((x) => x.clicks))) * 100}%` }} /></dd>
                      <dd className="n">{d.clicks}</dd>
                    </div>
                  ))}
                </dl>
              ) : <p className="note">Chưa có lượt bấm.</p>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
