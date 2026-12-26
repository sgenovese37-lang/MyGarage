import { useState } from 'react';
import { useGarage, useVehicleName } from '../store';
import type { DocumentItem } from '../types';
import { daysUntil, formatDate, uid } from '../utils';
import { saveFile } from '../platform';
import { PageHead } from '../components/PageHead';
import { ClipIcon, FileIcon, PlusIcon, UploadIcon } from '../components/Icons';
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
      <PageHead
        eyebrow={data.documents.length ? `${data.documents.length} ${data.documents.length === 1 ? 'salvato' : 'salvati'}` : undefined}
        title="Documenti"
        actions={data.vehicles.length > 0 && (
          <button type="button" className="icon-btn accent" onClick={() => setEditing({ id: uid(), vehicleId: data.vehicles[0].id, title: '' })} aria-label="Nuovo documento" title="Nuovo documento"><PlusIcon /></button>
        )}
      />

      {data.vehicles.length === 0 ? <NeedVehicle /> : data.documents.length === 0 && (
        <Empty>Salva qui libretto, polizza, patente e ricevute.</Empty>
      )}

      {data.documents.map((doc) => {
        const days = doc.expiry ? daysUntil(doc.expiry) : null;
        return (
          <button key={doc.id} type="button" className="card next-row" onClick={() => setEditing(doc)}>
            <span className="next-ico doc-ico">{doc.fileData?.startsWith('data:image') ? <img src={doc.fileData} alt="" /> : <FileIcon />}</span>
            <span className="next-txt">
              <b>{doc.title}</b>
              <span>
                {vehicleName(doc.vehicleId)}
                {doc.expiry && <> · <span className={days! < 0 ? 'tone-overdue' : ''}>{days! < 0 ? 'Scaduto' : 'Scade'} {formatDate(doc.expiry)}</span></>}
              </span>
            </span>
            {doc.fileData && <span className="doc-clip" aria-label="Con allegato"><ClipIcon size={18} /></span>}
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
            <label className="btn file-pick">
              <UploadIcon size={19} /> {editing.fileData ? 'Sostituisci allegato' : 'Scegli foto o PDF'}
              <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => attach(e.target.files?.[0])} />
            </label>
          </Field>
          {editing.fileData && (
            <div className="attachment">
              <button
                type="button"
                className="link"
                onClick={() => void saveFile(editing.fileName ?? 'allegato', editing.fileData!.slice(5, editing.fileData!.indexOf(';')), editing.fileData!)}
              >
                <ClipIcon size={16} /> {editing.fileName}
              </button>
              <button type="button" className="btn ghost" onClick={() => setEditing({ ...editing, fileData: undefined, fileName: undefined })}>Rimuovi</button>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
