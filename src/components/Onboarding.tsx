import { useState } from 'react';
import { CarArt } from './CarArt';
import { scanSupported } from '../scan';
import { notificationPermissionLabel } from './onboardingText';
import { BellIcon, CalendarIcon, CameraIcon, CarIcon, CheckCircleIcon, CoinsIcon, FuelIcon, GearIcon, LockIcon, PenIcon, PlusIcon } from './Icons';

export type OnboardingStep = 'welcome' | 'vehicle' | 'notify' | 'done';

interface Props {
  step: Exclude<OnboardingStep, 'vehicle'>;
  accent: string;
  vehicleName?: string;
  onNext: () => void;
  onAddVehicle: (scan: boolean) => void;
  onSample: () => void;
  onEnableNotifications: () => Promise<boolean>;
  onSkip: () => void;
  onFinish: () => void;
}

const STEPS: Exclude<OnboardingStep, 'vehicle'>[] = ['welcome', 'notify', 'done'];

/** Benvenuto guidato al primo avvio: presentazione, primo veicolo, promemoria */
export function Onboarding(p: Props) {
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notifyMsg, setNotifyMsg] = useState('');
  const idx = p.step === 'welcome' && choosing ? 1 : STEPS.indexOf(p.step) + (p.step === 'welcome' ? 0 : 1);

  return (
    <div className="onb" role="dialog" aria-modal="true" aria-label="Benvenuto in MyGarage">
      {p.step !== 'done' && (
        <button type="button" className="onb-skip" onClick={p.onSkip}>Salta</button>
      )}

      {p.step === 'welcome' && !choosing && (
        <div className="onb-body" key="welcome">
          <div className="onb-art"><CarArt body="suv" color={p.accent} spin /></div>
          <h1>Benvenuto in <span>My</span>Garage</h1>
          <p className="onb-lead">Il libretto digitale dei tuoi veicoli.</p>
          <ul className="onb-points">
            <li><b><CalendarIcon /></b><span><strong>Mai più scadenze dimenticate</strong>Assicurazione, bollo, revisione e gomme, con i promemoria.</span></li>
            <li><b><CoinsIcon /></b><span><strong>Spese sotto controllo</strong>Rifornimenti, manutenzione e i distributori più economici.</span></li>
            <li><b><LockIcon /></b><span><strong>I tuoi dati restano tuoi</strong>Niente account: tutto resta sul telefono.</span></li>
          </ul>
          <button type="button" className="btn primary onb-cta" onClick={() => setChoosing(true)}>Iniziamo</button>
        </div>
      )}

      {p.step === 'welcome' && choosing && (
        <div className="onb-body" key="vehicle">
          <div className="onb-icon"><CarIcon size={44} /></div>
          <h1>Aggiungi il tuo veicolo</h1>
          <p className="onb-lead">
            {scanSupported()
              ? 'Il modo più veloce: fotografa il libretto e l’app compila targa, modello, dati tecnici e scadenze.'
              : 'Inserisci nome, targa e le date che trovi sul libretto: l’app calcola le scadenze.'}
          </p>
          <div className="onb-actions">
            {scanSupported() && (
              <button type="button" className="btn primary onb-cta" onClick={() => p.onAddVehicle(true)}><CameraIcon size={20} /> Fotografa il libretto</button>
            )}
            <button type="button" className={`btn onb-cta${scanSupported() ? '' : ' primary'}`} onClick={() => p.onAddVehicle(false)}><PenIcon size={19} /> Inserisci a mano</button>
            <button type="button" className="btn ghost" onClick={p.onSample}>Prima voglio provare con dati di esempio</button>
          </div>
        </div>
      )}

      {p.step === 'notify' && (
        <div className="onb-body" key="notify">
          <div className="onb-icon bell"><BellIcon size={42} /></div>
          <h1>Ti avviso io</h1>
          <p className="onb-lead">
            Attiva le notifiche: ti avviso una settimana prima di ogni scadenza e il giorno stesso. Puoi cambiare il preavviso quando vuoi.
          </p>
          {notifyMsg && <p className="hint">{notifyMsg}</p>}
          <div className="onb-actions">
            <button
              type="button"
              className="btn primary onb-cta"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const ok = await p.onEnableNotifications();
                setBusy(false);
                if (ok) p.onNext();
                else setNotifyMsg(notificationPermissionLabel());
              }}
            >
              {busy ? 'Attendi…' : 'Attiva i promemoria'}
            </button>
            <button type="button" className="btn ghost" onClick={p.onNext}>Più tardi</button>
          </div>
        </div>
      )}

      {p.step === 'done' && (
        <div className="onb-body" key="done">
          <div className="onb-icon good"><CheckCircleIcon size={46} /></div>
          <h1>Tutto pronto!</h1>
          <p className="onb-lead">
            {p.vehicleName ? `${p.vehicleName} è nel tuo garage.` : 'Il tuo garage è pronto.'} Qualche suggerimento per iniziare:
          </p>
          <ul className="onb-points small">
            <li><b><PlusIcon /></b><span>Registra le spese dalla scheda <strong>Spese</strong>, anche i rifornimenti.</span></li>
            <li><b><FuelIcon /></b><span>Trova i <strong>distributori più economici</strong> dal Garage.</span></li>
            <li><b><GearIcon /></b><span>Nelle <strong>impostazioni</strong> (l’ingranaggio in alto) trovi tema, blocco con PIN, widget e backup.</span></li>
          </ul>
          <button type="button" className="btn primary onb-cta" onClick={p.onFinish}>Vai al garage</button>
        </div>
      )}

      <div className="onb-dots" aria-hidden>
        {[0, 1, 2, 3].map((i) => <i key={i} className={i === idx ? 'on' : i < idx ? 'past' : ''} />)}
      </div>
    </div>
  );
}
