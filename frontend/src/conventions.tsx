import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, apiUrl } from './api'
import type { Page, Profile } from './api'
import { Feedback, Field, Paged, TableScroll, useAction, useData } from './ui'
import { FinalReport } from './defenses'
import { SignaturePad } from './SignaturePad'

const labels = {
  BROUILLON: 'Brouillon', A_VALIDER: 'À valider', VALIDEE: 'Validée', SIGNEE: 'Signée',
  REFUSEE: 'Refusée', ANNULEE: 'Annulée', APPROUVEE: 'Approuvée',
}
type Status = keyof typeof labels
type Details = {
  sujet: string | null; missions: string | null; dateDebut: string; dateFin: string;
  gratificationPrevue: boolean; montantMensuel: number | null;
}
type Tutor = { id: number; nom: string; email: string; fonction: string }
export type Convention = {
  id: number; numero: string | null; statut: Status; etudiant: string; filiere: string; anneeUniversitaire: string;
  entreprise: string; typeOffre: string; dossier: Details; tuteur: Tutor | null; encadrantId: number | null; encadrant: string | null;
  motifDecision: string | null; pdfDisponible: boolean; documentSigneDisponible: boolean; anneeArchivee: boolean;
  signeeLe: string | null;
}
type Teacher = { id: number; nom: string; departement: string | null; charge: number; plafond: number }
type Amendment = { id: number; numero: number; objet: string; motif: string; statut: Status; motifRefus: string | null; modifications: Details }
type Comment = { id: number; auteur: string; role: string; contenu: string; date: string }
type Report = { id: number; titre: string; resume: string | null; fichier: string; deposeLe: string; commentaires: Comment[] }
type Criterion = { id: number; libelle: string }
type Evaluation = { moyenne: number; appreciation: string; noteFinale: number | null; admis: boolean | null; mention: string | null;
  notes: { critereId: number; libelle: string; note: number }[] }
type Followup = { prochaineEcheance: string | null; depotPossibleJusquAu: string; retard: boolean; rapports: Report[]; evaluation: Evaluation | null }

const dates = new Intl.DateTimeFormat('fr-MA', {dateStyle: 'medium', timeZone: 'Africa/Casablanca'})
const timestamps = new Intl.DateTimeFormat('fr-MA', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Casablanca'})
const date = (value: string) => dates.format(new Date(`${value}T12:00:00Z`))
const time = (value: string) => timestamps.format(new Date(value))
const moroccoToday = () => new Intl.DateTimeFormat('sv-SE', {timeZone: 'Africa/Casablanca'}).format()
const values = (event: FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(event.currentTarget))

function Badge({ status }: { status: Status }) {
  const tone = ['VALIDEE','SIGNEE','APPROUVEE'].includes(status) ? 'validee' : status === 'REFUSEE' ? 'refusee'
    : status === 'A_VALIDER' ? 'en_attente' : ''
  return <span className={`badge ${tone}`}>{labels[status]}</span>
}

function DetailFields({ initial }: { initial: Details }) {
  const [paid, setPaid] = useState(initial.gratificationPrevue)
  return <>
    <Field name="sujet" label="Sujet du stage" value={initial.sujet} maxLength={255} required />
    <label>Missions<textarea name="missions" defaultValue={initial.missions ?? ''} maxLength={8000} required /></label>
    <div className="fields"><Field name="dateDebut" label="Début du stage" type="date" value={initial.dateDebut} required />
      <Field name="dateFin" label="Fin du stage" type="date" value={initial.dateFin} required /></div>
    <label className="actions"><input name="gratificationPrevue" type="checkbox" checked={paid}
      onChange={event => setPaid(event.currentTarget.checked)} /> Gratification prévue</label>
    {paid && <label>Montant mensuel (MAD)<input name="montantMensuel" type="number" min="0.01" step="0.01" required
      defaultValue={initial.montantMensuel ?? ''} /></label>}
  </>
}

function details(form: Record<string, FormDataEntryValue>): Details {
  return {sujet: String(form.sujet), missions: String(form.missions), dateDebut: String(form.dateDebut),
    dateFin: String(form.dateFin), gratificationPrevue: form.gratificationPrevue === 'on',
    montantMensuel: form.montantMensuel ? Number(form.montantMensuel) : null}
}

function TutorForm({ onSaved }: { onSaved: () => void }) {
  const action = useAction()
  return <form className="inline-form" onSubmit={event => {
    event.preventDefault()
    const form = event.currentTarget
    const body = values(event)
    void action.run(async () => {await api('/tutors', 'POST', body); form.reset(); onSaved()}, 'Tuteur ajouté.')
  }}>
    <div className="fields">
      <Field name="nom" label="Nom du tuteur" maxLength={80} required />
      <Field name="prenom" label="Prénom du tuteur" maxLength={80} required />
      <Field name="email" label="E-mail professionnel" type="email" maxLength={190} required />
      <Field name="fonction" label="Fonction du tuteur" maxLength={100} required />
    </div>
    {action.feedback}<button disabled={action.busy}>Ajouter le tuteur</button>
  </form>
}

function ConventionForm({ convention, onSaved }: { convention: Convention; onSaved: () => void }) {
  const [revision, setRevision] = useState(0)
  const tutors = useData<Tutor[]>('/tutors', revision)
  const action = useAction()
  return <section className="card">
    <h2>Compléter la convention</h2>
    <Feedback error={tutors?.error} />
    <form onSubmit={event => {
      event.preventDefault()
      const data = values(event)
      void action.run(async () => {
        await api(`/conventions/${convention.id}`, 'PUT', { tuteurId: Number(data.tuteurId), dossier: details(data) })
        onSaved()
      }, 'Dossier enregistré.')
    }}>
      <label>Tuteur professionnel<select name="tuteurId" required defaultValue={convention.tuteur?.id ?? ''}>
        <option value="">Sélectionner</option>
        {tutors?.data?.map(t => <option key={t.id} value={t.id}>{t.nom} · {t.fonction}</option>)}
      </select></label>
      <DetailFields initial={convention.dossier} />
      {action.feedback}<button disabled={action.busy || !tutors?.data?.length}>Enregistrer le dossier</button>
    </form>
    <details className="inline-form"><summary>Ajouter un tuteur</summary><TutorForm onSaved={() => setRevision(n => n + 1)} /></details>
  </section>
}

function Assign({ convention, onSaved }: { convention: Convention; onSaved: () => void }) {
  const teachers = useData<Teacher[]>(`/internships/${convention.id}/supervisors`)
  const action = useAction()
  return <form className="inline-form" onSubmit={event => {
    event.preventDefault()
    const selected = Number(values(event).enseignantId)
    void action.run(async () => {
      await api(`/internships/${convention.id}/supervisor`, 'POST', { enseignantId: selected })
      onSaved()
    })
  }}><label>Encadrant pédagogique<select name="enseignantId" defaultValue={convention.encadrantId ?? ''} required>
    <option value="">Sélectionner</option>{teachers?.data?.map(t =>
      <option value={t.id} key={t.id}>{t.nom} · {t.departement || 'Enseignement'} · {t.charge}/{t.plafond}</option>)}</select></label>
    <Feedback error={teachers?.error} />{action.feedback}<button disabled={action.busy}>Affecter l’encadrant</button>
  </form>
}

function Amendments({ convention, profile, changed }: { convention: Convention; profile: Profile; changed: () => void }) {
  const [revision, setRevision] = useState(0)
  const [newAmendment, setNewAmendment] = useState(false)
  const [reject, setReject] = useState<number>()
  const path = `/conventions/${convention.id}/amendments`
  const result = useData<Amendment[]>(path, revision)
  const action = useAction()
  const refresh = () => { setRevision(n => n + 1); setReject(undefined); setNewAmendment(false) }
  const mutate = (endpoint: string, body?: object) => void action.run(async () => {
    await api(endpoint, 'POST', body)
    refresh()
    if (endpoint.endsWith('/approve')) changed()
  }, 'Avenants mis à jour.')
  const editable = !convention.anneeArchivee
  return <section className="card">
    <h2>Avenants</h2><Feedback error={result?.error} />{action.feedback}
    {result?.data?.length === 0 && <p>Aucun avenant.</p>}
    {result?.data?.map(a => <section className="inline-form" key={a.id}>
      <h3>{a.numero}. {a.objet} <Badge status={a.statut} /></h3>
      <p>{a.motif}</p>
      <details><summary>Modifications proposées</summary><p>{a.modifications.sujet}</p>
        <p>{a.modifications.missions}</p><p>{date(a.modifications.dateDebut)} – {date(a.modifications.dateFin)}</p>
        {a.modifications.gratificationPrevue && <p>{a.modifications.montantMensuel} MAD par mois</p>}</details>
      {a.motifRefus && <p className="alert">{a.motifRefus}</p>}
      {editable && profile.role === 'ENTREPRISE' && a.statut === 'BROUILLON' &&
        <button disabled={action.busy} onClick={() => mutate(`${path}/${a.id}/submit`)}>Soumettre l’avenant</button>}
      {editable && profile.role === 'COORDINATEUR' && a.statut === 'A_VALIDER' && <div className="actions">
        <button disabled={action.busy} onClick={() => mutate(`${path}/${a.id}/approve`)}>Approuver l’avenant</button>
        <button className="secondary" onClick={() => setReject(a.id)}>Refuser l’avenant</button>
      </div>}
      {reject === a.id && <ReasonForm label="Refuser l’avenant" busy={action.busy}
        run={body => mutate(`${path}/${a.id}/reject`, body)} />}
    </section>)}
    {editable && profile.role === 'ENTREPRISE' && <button className="secondary inline-form"
      onClick={() => setNewAmendment(!newAmendment)}>Proposer un avenant</button>}
    {newAmendment && <form className="inline-form" onSubmit={event => {
      event.preventDefault()
      const data = values(event)
      mutate(path, {objet: data.objet, motif: data.motif, modifications: details(data)})
    }}>
      <Field name="objet" label="Objet de l’avenant" maxLength={180} required />
      <label>Motif<textarea name="motif" maxLength={500} required /></label>
      <DetailFields initial={convention.dossier} />
      <button disabled={action.busy}>Créer le brouillon d’avenant</button>
    </form>}
  </section>
}

function ReasonForm({ label, busy, run }: { label: string; busy: boolean; run: (body: object) => void }) {
  return <form className="inline-form" onSubmit={event => {event.preventDefault(); run(values(event))}}>
    <label>Motif<textarea name="motif" maxLength={500} required /></label>
    <button disabled={busy}>{label}</button>
  </form>
}

function EvaluationForm({ path, onSaved }: { path: string; onSaved: () => void }) {
  const criteria = useData<Criterion[]>(`${path}/evaluation/criteria`)
  const action = useAction()
  return <form className="inline-form" onSubmit={event => {
    event.preventDefault()
    const data = values(event)
    const notes = Object.fromEntries(criteria?.data?.map(c => [c.id, Number(data[String(c.id)])]) ?? [])
    void action.run(async () => {
      await api(`${path}/evaluation`, 'POST', { appreciation: data.appreciation, notes })
      onSaved()
    })
  }}>
    <div className="fields">{criteria?.data?.map(c => <label key={c.id}>{c.libelle}
      <input name={String(c.id)} type="number" min="0" max="20" step="0.01" required /></label>)}</div>
    <label>Appréciation générale<textarea name="appreciation" maxLength={3000} required /></label>
    <Feedback error={criteria?.error} />{action.feedback}
    <button disabled={action.busy || !criteria?.data?.length}>Enregistrer l’évaluation finale</button>
  </form>
}

function FollowupPanel({ convention, profile }: { convention: Convention; profile: Profile }) {
  const [revision, setRevision] = useState(0)
  const path = `/internships/${convention.id}`
  const result = useData<Followup>(path, revision)
  const action = useAction()
  const refresh = () => setRevision(n => n + 1)
  const data = result?.data
  const editable = !convention.anneeArchivee
  const today = moroccoToday()
  return <section className="card">
    <h2>Suivi du stage</h2>
    <Feedback error={result?.error} />{action.feedback}
    {!result && <p role="status">Chargement du suivi…</p>}
    {data && <>
      {data.prochaineEcheance && <p className={data.retard ? 'alert' : ''}>Rapport attendu le {date(data.prochaineEcheance)}
        {data.retard && ' · En retard'}</p>}
      <p>Dépôt possible jusqu’au {date(data.depotPossibleJusquAu)}.</p>
      {editable && profile.role === 'ETUDIANT' && today >= convention.dossier.dateDebut && today <= data.depotPossibleJusquAu && <form onSubmit={event => {
        event.preventDefault()
        const form = event.currentTarget
        const body = new FormData(form)
        void action.run(async () => {await api(`${path}/reports`, 'POST', body); form.reset(); refresh()}, 'Rapport déposé.')
      }}>
        <Field name="titre" label="Titre du rapport" maxLength={180} required />
        <label>Résumé<textarea name="resume" maxLength={2500} /></label>
        <label>Rapport PDF<input name="file" type="file" accept="application/pdf,.pdf" required /></label>
        <button disabled={action.busy}>Déposer le rapport</button>
      </form>}
      <h3>Rapports transmis</h3>
      {data.rapports.length === 0 && <p>Aucun rapport transmis.</p>}
      {data.rapports.map(r => <article key={r.id} className="inline-form">
        <h4>{r.titre}</h4><p>{time(r.deposeLe)} · <a href={apiUrl(`/reports/${r.id}/pdf`)}>{r.fichier}</a></p>
        {r.resume && <p>{r.resume}</p>}
        {r.commentaires.map(c => <blockquote className="preserve-lines" key={c.id}>{c.contenu}
          <footer>{c.auteur} · {c.role === 'ENTREPRISE' ? 'Tuteur représenté' : 'Encadrant'} · {time(c.date)}</footer>
        </blockquote>)}
        {editable && ['ENSEIGNANT','ENTREPRISE'].includes(profile.role) && <form onSubmit={event => {
          event.preventDefault()
          const form = event.currentTarget
          const body = values(event)
          void action.run(async () => {await api(`/reports/${r.id}/comments`, 'POST', body); form.reset(); refresh()}, 'Commentaire enregistré.')
        }}><label>Commentaire<textarea name="contenu" maxLength={3000} required /></label>
          <button disabled={action.busy}>Ajouter le commentaire</button></form>}
      </article>)}
      <h3>Évaluation du tuteur</h3>
      {data.evaluation ? <>
        <p>{data.evaluation.moyenne}/20 · {data.evaluation.appreciation}</p>
        {data.evaluation.noteFinale !== null && <p>Résultat · {data.evaluation.admis ? 'Admis' : 'Non admis'}
          {data.evaluation.mention && ` · ${data.evaluation.mention.toLowerCase().replaceAll('_', ' ')}`}</p>}
        <ul>{data.evaluation.notes.map(n => <li key={n.critereId}>{n.libelle} · {n.note}/20</li>)}</ul>
      </> : <p>Aucune évaluation enregistrée.</p>}
      {editable && profile.role === 'ENTREPRISE' && !data.evaluation && today > convention.dossier.dateFin &&
        <EvaluationForm path={path} onSaved={refresh} />}
    </>}
  </section>
}

function ConventionDetails({ id, profile }: { id: string; profile: Profile }) {
  const [revision, setRevision] = useState(0)
  const [panel, setPanel] = useState('')
  const path = `/conventions/${id}`
  const result = useData<Convention>(path, revision)
  const action = useAction()
  const c = result?.data
  const refresh = () => { setPanel(''); setRevision(n => n + 1) }
  const mutate = (name: string, body?: object) => void action.run(async () => {
    await api(`${path}/${name}`, 'POST', body)
    refresh()
  }, 'Convention mise à jour.')
  if (!c) return result?.error ? <Feedback error={result.error} /> : <p role="status">Chargement…</p>
  const coordinator = !c.anneeArchivee && profile.role === 'COORDINATEUR'
  const company = !c.anneeArchivee && profile.role === 'ENTREPRISE'
  const beforeStart = moroccoToday() < c.dossier.dateDebut
  const canUpload = beforeStart && !c.anneeArchivee && ['ETUDIANT','ENTREPRISE'].includes(profile.role) && c.statut === 'VALIDEE'
  return <div className="sections">
    <a href="#conventions">Retour aux conventions</a>
    <section className="card">
      <h2>{c.numero ?? `Convention de ${c.etudiant}`} <Badge status={c.statut} /></h2>
      <p>{c.etudiant} · {c.entreprise} · {c.filiere} · {c.anneeUniversitaire}</p>
      <p>{date(c.dossier.dateDebut)} – {date(c.dossier.dateFin)}</p>
      {c.dossier.sujet && <p><strong>{c.dossier.sujet}</strong></p>}
      {c.dossier.missions && <p className="preserve-lines">{c.dossier.missions}</p>}
      {c.dossier.gratificationPrevue && <p>Gratification · {c.dossier.montantMensuel} MAD par mois</p>}
      {c.tuteur && <p>Tuteur · {c.tuteur.nom} · {c.tuteur.fonction}</p>}
      {c.encadrant && <p>Encadrant · {c.encadrant}</p>}
      {c.signeeLe && <p>Signature enregistrée le {time(c.signeeLe)}</p>}
      {c.motifDecision && <p className="alert">Motif · {c.motifDecision}</p>}
      {c.anneeArchivee && <p>Année archivée · lecture seule</p>}
      {action.feedback}
      <p className="actions">
        {c.pdfDisponible && <a href={apiUrl(`${path}/pdf`)}>Télécharger le PDF validé</a>}
        {c.documentSigneDisponible && <a href={apiUrl(`${path}/signed-document`)}>Télécharger le document signé</a>}
      </p>
      <div className="actions">
        {company && beforeStart && c.statut === 'BROUILLON' && c.tuteur && <button disabled={action.busy} onClick={() => mutate('submit')}>Soumettre</button>}
        {company && c.statut === 'REFUSEE' && <button disabled={action.busy} onClick={() => mutate('correct')}>Corriger</button>}
        {coordinator && c.statut === 'A_VALIDER' && <>
          {beforeStart && <button disabled={action.busy} onClick={() => mutate('approve')}>Valider la convention</button>}
          <button className="secondary" onClick={() => setPanel('reject')}>Refuser</button>
        </>}
        {coordinator && beforeStart && c.statut === 'VALIDEE' && <>
          <button className="secondary" onClick={() => setPanel('supervisor')}>Affecter un encadrant</button>
          {c.encadrantId && c.documentSigneDisponible && <button disabled={action.busy}
            onClick={() => mutate('sign')}>Enregistrer la signature</button>}
        </>}
        {coordinator && !['SIGNEE','ANNULEE'].includes(c.statut) &&
          <button className="secondary" onClick={() => setPanel('cancel')}>Annuler la convention</button>}
      </div>
      {(panel === 'reject' || panel === 'cancel') && <ReasonForm label={panel === 'reject' ? 'Confirmer le refus' : 'Confirmer l’annulation'}
        busy={action.busy} run={body => mutate(panel, body)} />}
      {panel === 'supervisor' && <Assign convention={c} onSaved={refresh} />}
      {canUpload && <SignaturePad key={c.documentSigneDisponible ? 'signed' : 'new'} busy={action.busy}
        role={profile.role as 'ETUDIANT' | 'ENTREPRISE'}
        pdfUrl={apiUrl(`${path}/${c.documentSigneDisponible ? 'signed-document' : 'pdf'}`)}
        onSigned={data => mutate('signed-document', data)} />}
      {canUpload && <form className="inline-form" onSubmit={event => {
        event.preventDefault()
        mutate('signed-document', new FormData(event.currentTarget))
      }}><label>Convention signée (PDF)<input name="file" type="file" accept="application/pdf,.pdf" required /></label>
        <button disabled={action.busy}>Déposer le document signé</button></form>}
    </section>
    {company && c.statut === 'BROUILLON' && <ConventionForm convention={c} onSaved={refresh} />}
    {c.statut === 'SIGNEE' && <>
      {c.typeOffre === 'PFE' && profile.role !== 'ENTREPRISE' &&
        <FinalReport convention={c.id} profile={profile} archivee={c.anneeArchivee} />}
      <Amendments convention={c} profile={profile} changed={refresh} />
      <FollowupPanel convention={c} profile={profile} />
    </>}
  </div>
}

function ConventionList({ profile }: { profile: Profile }) {
  const [page, setPage] = useState(0)
  const [status, setStatus] = useState('')
  const result = useData<Page<Convention>>(`/conventions?page=${page}${status ? `&statut=${status}` : ''}`)
  return <div className="sections">
    <section className="card">
      <label className="filter">Statut<select value={status} onChange={event => {setStatus(event.currentTarget.value); setPage(0)}}>
        <option value="">Tous les statuts</option>{Object.entries(labels).filter(([value]) => value !== 'APPROUVEE')
          .map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <Paged result={result} page={page} setPage={setPage}>{items => <TableScroll label="Suivi des conventions"><table>
        <thead><tr><th>Convention</th><th>Étudiant</th><th>Entreprise</th><th>Début</th><th>Statut</th></tr></thead>
        <tbody>{items.map(c => <tr key={c.id}><td><a href={`#conventions/${c.id}`}>{c.numero ?? `Convention ${c.id}`}</a></td>
          <td>{c.etudiant}</td><td>{c.entreprise}</td><td>{date(c.dossier.dateDebut)}</td><td><Badge status={c.statut} /></td></tr>)}</tbody>
      </table></TableScroll>}</Paged>
    </section>
    {profile.role === 'ENTREPRISE' && <section className="card"><h2>Tuteurs professionnels</h2><Tutors /></section>}
    {profile.role === 'COORDINATEUR' && <section className="card"><h2>Grille d’évaluation</h2><CriteriaPanel /></section>}
  </div>
}

function CriteriaPanel() {
  const [revision, setRevision] = useState(0)
  const criteria = useData<Criterion[]>('/evaluation-criteria', revision)
  const action = useAction()
  return <>
    <Feedback error={criteria?.error} />
    <ul>{criteria?.data?.map(c => <li key={c.id}>{c.libelle} <button className="secondary" disabled={action.busy}
      onClick={() => void action.run(async () => {
        await api(`/evaluation-criteria/${c.id}`, 'PUT', {libelle:c.libelle, actif:false})
        setRevision(n => n + 1)
      })}>Désactiver</button></li>)}</ul>
    <form onSubmit={event => {
      event.preventDefault()
      const form = event.currentTarget
      const data = values(event)
      void action.run(async () => {
        await api('/evaluation-criteria', 'POST', {libelle: data.libelle, actif: true})
        form.reset()
        setRevision(n => n + 1)
      })
    }}><Field name="libelle" label="Nouveau critère" maxLength={120} required />
      {action.feedback}<button disabled={action.busy}>Ajouter le critère</button></form>
  </>
}

function Tutors() {
  const [revision, setRevision] = useState(0)
  const result = useData<Tutor[]>('/tutors', revision)
  return <>
    <Feedback error={result?.error} />
    <ul>{result?.data?.map(t => <li key={t.id}>{t.nom} · {t.fonction} · {t.email}</li>)}</ul>
    <TutorForm onSaved={() => setRevision(n => n + 1)} />
  </>
}

export function ConventionsPage({ profile, resource }: { profile: Profile; resource?: string }) {
  if (!resource) return <ConventionList profile={profile} />
  return /^\d+$/.test(resource) ? <ConventionDetails id={resource} profile={profile} />
    : <Feedback error="Convention indisponible." />
}
