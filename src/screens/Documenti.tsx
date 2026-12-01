import { useState } from 'react';
import { useGarage, useVehicleName } from '../store';
import type { DocumentItem } from '../types';
import { daysUntil, formatDate, uid } from '../utils';
import { saveFile } from '../platform';
import { Field, Sheet } from '../components/Sheet';
import { VehicleSelect } from '../components/VehicleSelect';
import { Empty, NeedVehicle } from '../components/Empty';

const MAX_FILE_BYTES = 1.5 * 1024 * 1024;

export function Documenti() {
  const { data, update } = useGarage();
  const vehicleName = useVehicleName();
  const [editing, setEditing] = useState<DocumentItem | null>(null);
  const isNew = editing ? !data.documents.some((d) => d.id === editing.id) : false;

  const attach = (file: File | undefined) => {
    if (!file || !editing) return;
    if (file.size > MAX_FILE_BYTES) return alert('File troppo grande (max 1,5 MB). Prova con una foto compressa o un PDF più leggero.');
    const reader = new FileReader();
    reader.onload = () => setEditing((d) => d && { ...d, fileName: file.name, fileData: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const save = () => {
    if (!editing) return;
    const doc = { ...editing, title: editing.title.trim() };
    update((d) => ({
      ...d,
      documents: d.documents.some((x) => x.id === doc.id) ? d.documents.map((x) => (x.id === doc.id ? doc : x)) : [...d.documents, doc],
    }));
    setEditing(null);
  };

  return (
    <>
      <div className="page-head">
        <h1>Documenti</h1>
        {data.vehicles.length > 0 && (
          <button className="btn primary" onClick={() => setEditing({ id: uid(), vehicleId: data.vehicles[0].id, title: '' })}>+ Documento</button>
        )}
      </div>

      {data.vehicles.length === 0 ? <NeedVehicle /> : data.documents.length === 0 && (
        <Empty>Salva qui libretto, polizza, patente e ricevute.</Empty>
      )}

      {data.documents.map((doc) => {
        const expired = doc.expiry && daysUntil(doc.expiry) < 0;
        return (
          <button key={doc.id} className="card row" onClick={() => setEditing(doc)}>
            <div>
              <div className="title">{doc.title}</div>
              <div className="sub">
                {vehicleName(doc.vehicleId)}
                {doc.expiry && <> · <span className={expired ? 'tone-overdue' : ''}>{expired ? 'Scaduto' : 'Scade'} {formatDate(doc.expiry)}</span></>}
              </div>
            </div>
            <div className="status">{doc.fileData ? '📎' : ''}</div>
          </button>
        );
      })}

      {editing && (
        <Sheet
          title={isNew ? 'Nuovo documento' : 'Documento'}
          onClose={() => setEditing(null)}
          onSubmit={save}
          onDelete={isNew ? undefined : () => { update((d) => ({ ...d, documents: d.documents.filter((x) => x.id !== editing.id) })); setEditing(null); }}
        >
          <Field label="Titolo">
            <input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="Es. Libretto di circolazione" required autoFocus />
          </Field>
          <VehicleSelect value={editing.vehicleId} onChange={(vehicleId) => setEditing({ ...editing, vehicleId })} />
          <Field label="Scadenza (facoltativa)">
            <input type="date" value={editing.expiry ?? ''} onChange={(e) => setEditing({ ...editing, expiry: e.target.value || undefined })} />
          </Field>
          <Field label="Allegato (foto o PDF)">
            <input type="file" accept="image/*,application/pdf" onChange={(e) => attach(e.target.files?.[0])} />
          </Field>
          {editing.fileData && (
            <div className="attachment">
              <button
                type="button"
                className="link"
                onClick={() => void saveFile(editing.fileName ?? 'allegato', editing.fileData!.slice(5, editing.fileData!.indexOf(';')), editing.fileData!)}
              >
                📎 {editing.fileName}
              </button>
              <button type="button" className="btn ghost" onClick={() => setEditing({ ...editing, fileData: undefined, fileName: undefined })}>Rimuovi</button>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
