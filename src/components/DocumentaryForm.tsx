import { FormEvent, useState } from 'react';
import type { Documentary, DocumentaryInput } from '../types';

const emptyForm: DocumentaryInput = {
  title: '',
  coverUrl: '',
  watchUrl: '',
  sourcePlatform: '',
  category: '自然',
  ageRange: '8-15岁',
  description: ''
};

interface Props {
  documentary?: Documentary;
  onCancel: () => void;
  onSave: (documentary: DocumentaryInput) => Promise<void>;
}

export function DocumentaryForm({ documentary, onCancel, onSave }: Props) {
  const [form, setForm] = useState<DocumentaryInput>(documentary ?? emptyForm);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    await onSave(form);
    setSaving(false);
  }

  function updateField(field: keyof DocumentaryInput, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  return (
    <section className="panel form-panel">
      <div>
        <p className="eyebrow">资料管理</p>
        <h2>{documentary ? '编辑纪录片' : '添加纪录片'}</h2>
      </div>

      <form onSubmit={handleSubmit}>
        <label>
          名称
          <input required value={form.title} onChange={(event) => updateField('title', event.target.value)} />
        </label>
        <label>
          封面地址
          <input required type="url" value={form.coverUrl} onChange={(event) => updateField('coverUrl', event.target.value)} />
        </label>
        <label>
          观看地址
          <input required type="url" value={form.watchUrl} onChange={(event) => updateField('watchUrl', event.target.value)} />
        </label>
        <div className="form-row">
          <label>
            平台
            <input required value={form.sourcePlatform} onChange={(event) => updateField('sourcePlatform', event.target.value)} />
          </label>
          <label>
            分类
            <input required value={form.category} onChange={(event) => updateField('category', event.target.value)} />
          </label>
          <label>
            年龄段
            <input required value={form.ageRange} onChange={(event) => updateField('ageRange', event.target.value)} />
          </label>
        </div>
        <label>
          简介
          <textarea required rows={4} value={form.description} onChange={(event) => updateField('description', event.target.value)} />
        </label>
        <div className="actions">
          <button type="button" className="ghost-button" onClick={onCancel}>取消</button>
          <button className="primary-button" disabled={saving}>{saving ? '保存中...' : '保存'}</button>
        </div>
      </form>
    </section>
  );
}
