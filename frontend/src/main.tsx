import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { api, apiUrl, ApiError } from './api'
import { startPreferences } from './prefs'
import type { AcademicYear, Account, Audit, Choice, Notice, Page, Profile, Role, Status } from './api'
import { Feedback, Field, Loading, Paged, TableScroll, useAction, useData } from './ui'
import { ApplicationsPage, OfferPage } from './internships'
import { ConventionsPage } from './conventions'
import { DefensesPage } from './defenses'
import { CompanyDashboard, CoordinatorDashboard, ParametersPage, StudentDashboard, TeacherDashboard } from './dashboards'
import './style.css'
import ensaLogo from './assets/ensa.png'
import usmsLogo from './assets/usms.png'

const roles: Record<Role, string> = {
  ETUDIANT: 'Étudiant', ENTREPRISE: 'Entreprise', ENSEIGNANT: 'Enseignant', COORDINATEUR: 'Coordinateur',
}
const statuses: Record<Status, string> = { EN_ATTENTE: 'En attente', VALIDEE: 'Validée', REFUSEE: 'Refusée' }
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Une erreur est survenue.'
const formValues = (form: HTMLFormElement) => Object.fromEntries(new FormData(form))
const date = (value: string) => new Intl.DateTimeFormat('fr-MA', {
  dateStyle: 'medium', timeStyle: 'short',
}).format(new Date(value))

function Identity({ profile }: { profile?: Profile }) {
  return <div className="fields">
    <Field name="nom" label="Nom" value={profile?.nom} maxLength={80} required />
    <Field name="prenom" label="Prénom" value={profile?.prenom} maxLength={80} required />
    <Field name="telephone" label="Téléphone" value={profile?.telephone} type="tel" maxLength={30} />
  </div>
}

function Credentials({ login = false }: { login?: boolean }) {
  return <div className="fields">
    <Field name="email" label="Adresse e-mail" type="email" autoComplete={login ? 'username' : 'email'} required maxLength={190} />
    <Field name={login ? 'currentPassword' : 'password'} label="Mot de passe" type="password" required maxLength={72} />
  </div>
}

function PublicPage({ route, onLogin }: { route: string; onLogin: (profile: Profile) => void }) {
  const [parcours, setParcours] = useState(false)
  const student = route === 'inscription-etudiant'
  const company = route === 'inscription-entreprise'
  const login = !student && !company
  const filieres = useData<Choice[]>(student ? '/referentials/filieres' : null)
  const years = useData<AcademicYear[]>(student ? '/referentials/academic-years' : null)
  const action = useAction()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = formValues(event.currentTarget)
    if (login) {
      void action.run(async () => onLogin(await api('/auth/login', 'POST', {
        email: values.email, password: values.currentPassword,
      })))
      return
    }
    const data = student ? { ...values, filiereId: Number(values.filiereId),
      anneeUniversitaireId: Number(values.anneeUniversitaireId), anneeEtude: Number(values.anneeEtude) } : values
    void action.run(() => api(student ? '/auth/register/student' : '/auth/register/company', 'POST', data),
      company ? 'Compte créé. Vous pouvez vous connecter et suivre sa validation.' : 'Compte créé. Vous pouvez vous connecter.')
  }
  return <div className={login ? 'public-shell ligne un-ecran' : 'public-shell ligne'} onMouseMove={event => {
    const root = event.currentTarget
    root.style.setProperty('--px', String(event.clientX / window.innerWidth - .5))
    root.style.setProperty('--py', String(event.clientY / window.innerHeight - .5))
    const card = (event.target as HTMLElement).closest<HTMLElement>('article, .ticket')
    if (!card) return
    const box = card.getBoundingClientRect()
    card.style.setProperty('--x', `${event.clientX - box.left}px`)
    card.style.setProperty('--y', `${event.clientY - box.top}px`)
  }}>
    <header className="public-header"><Brand />
      <nav aria-label="Présentation">
        <button type="button" aria-pressed={!parcours} onClick={() => setParcours(false)}>Accueil</button>
        <button type="button" aria-pressed={parcours} onClick={() => setParcours(true)}>Comment ça marche</button>
      </nav>
      <a className="button" href="#connexion" onClick={() => setParcours(false)}>Connexion</a></header>
    {parcours && login ? <main className="l-parcours">
    <section className="l-stations"><h2>Quatre stations, un seul trajet</h2>
      <ol>
        <li><span className="station"><Icon name="candidatures" /></span><h3>Candidature</h3><p>Consultez les offres et postulez.</p></li>
        <li><span className="station"><Icon name="conventions" /></span><h3>Convention</h3><p>Déposez-la et suivez sa validation.</p></li>
        <li><span className="station"><Icon name="suivi" /></span><h3>Suivi</h3><p>Gardez le fil de votre stage.</p></li>
        <li><span className="station"><Icon name="soutenances" /></span><h3>Soutenance</h3><p>Retrouvez la date de votre passage.</p></li>
      </ol>
    </section>
    <section className="l-riders"><h2>Qui voyage sur la ligne ?</h2>
      <div>
        <article><h3>Étudiants</h3><p>Trouver un stage et le mener jusqu’à la soutenance.</p></article>
        <article><h3>Entreprises et tuteurs</h3><p>Publier des offres et accompagner les stagiaires.</p></article>
        <article><h3>Enseignants</h3><p>Encadrer les étudiants et suivre leurs stages.</p></article>
        <article><h3>Administration</h3><p>Piloter les conventions et le planning.</p></article>
      </div>
    </section>
    <footer className="l-footer"><Brand />
      <p>Gestion des stages, ENSA Khouribga, Université Sultan Moulay Slimane</p>
      <nav aria-label="Accès"><a href="#connexion">Connexion</a><a href="#inscription-etudiant">Inscription étudiant</a><a href="#inscription-entreprise">Inscription entreprise</a></nav>
    </footer>
    </main> : <main className="l-hero">
      <div className="l-intro">
        <h1>Votre stage a sa ligne. <em>Suivez-la.</em></h1>
        <p>De la candidature à la soutenance, chaque étape au même endroit.</p>
        <div className="l-actions">
          <button type="button" className="l-cta" onClick={() => document.querySelector<HTMLInputElement>('input[name="email"]')?.focus()}>Se connecter pour voir les offres</button>
          {login && <button type="button" className="l-ghost" onClick={() => setParcours(true)}>Découvrir le parcours</button>}
        </div>
      </div>
      <section className="card ticket">
        <h2>{student ? 'Inscription étudiant' : company ? 'Inscription entreprise' : 'Connexion'}</h2>
        <form onSubmit={submit}>
          <Credentials login={login} />
          {!login && <Identity />}
          {student && <div className="fields">
            <Field name="numeroEtudiant" label="Numéro étudiant" maxLength={40} required />
            <label>Filière<select name="filiereId" required><option value="">Sélectionner</option>
              {filieres?.data?.map(item => <option key={item.id} value={item.id}>{item.libelle}</option>)}</select></label>
            <label>Année universitaire<select name="anneeUniversitaireId" required><option value="">Sélectionner</option>
              {years?.data?.filter(item => item.active && !item.cloturee).map(item =>
                <option key={item.id} value={item.id}>{item.libelle}</option>)}</select></label>
            <label>Année d’étude<select name="anneeEtude" required><option value="">Sélectionner</option>
              {[1, 2, 3, 4, 5].map(year => <option key={year} value={year}>{year}</option>)}</select></label>
          </div>}
          {student && <Feedback error={filieres?.error || years?.error} />}
          {company && <div className="fields">
            <Field name="raisonSociale" label="Raison sociale" maxLength={150} required />
            <Field name="secteur" label="Secteur" maxLength={100} required />
            <Field name="ville" label="Ville" maxLength={80} required />
            <Field name="responsableNom" label="Nom du responsable" maxLength={120} required />
          </div>}
          {action.feedback}
          <button disabled={action.busy || (student && (!filieres?.data || !years?.data))}>
            {action.busy ? 'En cours…' : login ? 'Se connecter' : 'Créer mon compte'}
          </button>
        </form>
        {login && <nav className="register-links" aria-label="Inscriptions">
          <a href="#inscription-etudiant">Inscription étudiant</a><a href="#inscription-entreprise">Inscription entreprise</a>
        </nav>}
      </section>
      <svg className="l-orb" viewBox="0 0 220 180" aria-hidden="true">
        <path fill="#0b1433" d="M58 84v44c0 16 24 28 52 28s52-12 52-28V84l-52 24z" />
        <path fill="#14213d" d="M58 84v36c0 16 24 28 52 28s52-12 52-28V84l-52 24z" />
        <path fill="#0b1433" d="M10 62v10l100 46 100-46V62l-100 40z" />
        <path fill="#263a6b" stroke="#fff" strokeWidth="3" strokeLinejoin="round" d="M110 16l100 46-100 46L10 62z" />
        <g fill="none" stroke="#ffc53d" strokeWidth="6" strokeLinecap="round"><path d="M110 62L178 80V128" /></g>
        <circle cx="110" cy="62" r="9" fill="#ff5a36" />
        <path fill="#ffc53d" d="M170 124h16l7 34h-30z" />
      </svg>
      <svg className="l-map" viewBox="0 0 1200 130" aria-hidden="true">
        <path className="rail" pathLength="1" d="M-10 100H220L290 30H520L590 100H850L920 30H1210" />
        {[[120, 100], [405, 30], [720, 100], [1060, 30]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="17" />)}
        <circle className="train" r="11" />
      </svg>
    </main>}
  </div>
}

const paths: Record<string, string> = {
  accueil: 'M3 11l9-8 9 8M5 10v10h14V10', profil: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  notifications: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4', offres: 'M3 8h18v12H3zM8 8V4h8v4',
  candidatures: 'M4 4h16v16H4zM8 12l3 3 5-6', conventions: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7',
  suivi: 'M4 20V4M4 20h16M7 15l4-5 3 3 5-7', soutenances: 'M3 5h18v11H3zM12 16v5M8 21h8',
}
function Icon({ name }: { name: string }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name] || paths.profil} /></svg>
}

function Brand() {
  return <a className="brand" href="#accueil"><img src={ensaLogo} alt="ENSA Khouribga" /><img src={usmsLogo} alt="Université Sultan Moulay Slimane" /><strong>StageENSA</strong></a>
}

function ProfilePage({ profile, update }: { profile: Profile; update: (value: Profile) => void }) {
  const student = profile.etudiant
  const company = profile.entreprise
  const teacher = profile.enseignant
  const choices = useData<Choice[]>(student ? '/referentials/competences' : null)
  const action = useAction()
  const upload = useAction()
  const [editing, setEditing] = useState(0)
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const values = Object.fromEntries(form)
    delete values.competenceIds
    const data = student ? { ...values, competenceIds: form.getAll('competenceIds').map(Number) } : values
    void action.run(async () => {
      update(await api('/profile/me', 'PUT', data))
      setEditing(value => value + 1)
    }, 'Profil enregistré.')
  }
  return <div className="sections">
    <section className="card">
      <h2>Informations personnelles</h2><p className="muted">{profile.email}</p>
      {student && <p>{student.numeroEtudiant} · {student.filiereLibelle} · {student.anneeUniversitaire}</p>}
      {profile.coordinateur && <p>Filière administrée · {profile.coordinateur.filiereLibelle}</p>}
      {company && <p>{company.raisonSociale} · <Badge status={company.statutValidation} /></p>}
      {company?.motifRefus && <p className="alert">{company.motifRefus}</p>}
      <form onSubmit={save} key={editing}>
        <Identity profile={profile} />
        {student && <>
          <Field name="liensPro" label="Liens professionnels" value={student.liensPro} maxLength={500} />
          <fieldset><legend>Compétences</legend>
            {!choices && <p role="status">Chargement…</p>}
            <Feedback error={choices?.error} />
            <div className="checks">{choices?.data?.map(item => <label key={item.id}>
              <input type="checkbox" name="competenceIds" value={item.id}
                defaultChecked={student.competences.some(skill => skill.id === item.id)} />{item.libelle}</label>)}</div>
          </fieldset>
        </>}
        {company && <div className="fields">
          <Field name="secteur" label="Secteur" value={company.secteur} maxLength={100} required />
          <Field name="ville" label="Ville" value={company.ville} maxLength={80} required />
          <Field name="responsableNom" label="Responsable" value={company.responsableNom} maxLength={120} required />
        </div>}
        {teacher && <div className="fields">
          <Field name="departement" label="Département" value={teacher.departement} maxLength={120} />
          <Field name="specialite" label="Spécialité" value={teacher.specialite} maxLength={120} />
        </div>}
        {action.feedback}
        <button disabled={action.busy || Boolean(student && !choices?.data)}>Enregistrer le profil</button>
      </form>
    </section>
    {student && <section className="card">
      <h2>Curriculum vitae</h2>
      <p>{student.hasCv ? <a href={apiUrl(`/profile/students/${student.etudiantId}/cv`)}>Télécharger {student.cvOriginalName || 'le CV'}</a> : 'Aucun CV déposé.'}</p>
      <form onSubmit={event => {
        event.preventDefault()
        const form = event.currentTarget
        const data = new FormData(form)
        void upload.run(async () => { update(await api('/profile/me/cv', 'POST', data)); form.reset() }, 'CV enregistré.')
      }}>
        <label>Nouveau fichier PDF<input name="file" type="file" accept="application/pdf,.pdf" required /></label>
        {upload.feedback}<button disabled={upload.busy}>{student.hasCv ? 'Remplacer le CV' : 'Déposer le CV'}</button>
      </form>
    </section>}
  </div>
}

function Badge({ status }: { status: Status }) {
  return <span className={`badge ${status.toLowerCase()}`}>{statuses[status]}</span>
}

function Notifications({ refresh }: { refresh: () => void }) {
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const result = useData<Page<Notice>>(`/notifications?page=${page}`, revision)
  const action = useAction({ toast: true })
  return <section className="card">{action.feedback}
    <Paged result={result} page={page} setPage={setPage} empty="Vous n’avez aucune notification.">{items => <ul className="notices">
      {items.map(item => <li key={item.id} data-unread={!item.lu}><div><strong>{item.titre}</strong>
        {!item.lu && <span className="badge en_attente">Non lue</span>}
        <p>{item.message}</p><small><time dateTime={item.createdAt}>{date(item.createdAt)}</time></small></div>
        {!item.lu && <button className="secondary" disabled={action.busy} onClick={() => void action.run(async () => {
          await api(`/notifications/${item.id}/read`, 'POST')
          setRevision(value => value + 1)
          refresh()
        }, 'Notification marquée comme lue.')}>Marquer comme lue</button>}</li>)}
    </ul>}</Paged>
  </section>
}

function Accounts({ section }: { section: 'students' | 'companies' | 'teachers' }) {
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [status, setStatus] = useState('')
  const [reject, setReject] = useState<Account | null>(null)
  const options = section === 'companies' && status ? `&statut=${status}` : ''
  const result = useData<Page<Account>>(`/accounts/${section}?page=${page}${options}`, revision)
  const action = useAction()
  const change = (path: string, data?: object) => action.run(async () => {
    await api(path, 'POST', data)
    setRevision(value => value + 1)
    setReject(null)
  }, 'Modification enregistrée.')
  return <div className="sections">
    {section === 'teachers' && <section className="card">
      <h2>Créer un compte enseignant</h2>
      <form onSubmit={event => {
        event.preventDefault()
        const form = event.currentTarget
        const data = formValues(form)
        void action.run(async () => {
          await api('/accounts/teachers', 'POST', data)
          form.reset()
          setRevision(value => value + 1)
        }, 'Compte enseignant créé.')
      }}>
        <Credentials /><Identity />
        <div className="fields"><Field name="departement" label="Département" maxLength={120} />
          <Field name="specialite" label="Spécialité" maxLength={120} /></div>
        <button disabled={action.busy}>Créer le compte</button>
      </form>
    </section>}
    <section className="card">
      {action.feedback}
      {section === 'companies' && <label className="filter">Statut de validation
        <select value={status} onChange={event => { setStatus(event.target.value); setPage(0) }}>
          <option value="">Tous les statuts</option>
          {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>}
      <Paged result={result} page={page} setPage={setPage}>{items => <TableScroll label="Liste des comptes">
        <table><thead><tr><th>Compte</th><th>Statut</th><th>Actions</th></tr></thead>
          <tbody>{items.map(item => <tr key={item.compteId}>
            <td><strong>{item.raisonSociale ?? `${item.prenom} ${item.nom}`}</strong><br />
              <span className="muted">{item.email}{item.numeroEtudiant ? ` · ${item.numeroEtudiant}` : ''}</span></td>
            <td><span className="badge">{item.actif ? 'Actif' : 'Désactivé'}</span>
              {item.statutValidation && <Badge status={item.statutValidation} />}
              {item.motifRefus && <p>{item.motifRefus}</p>}</td>
            <td><div className="actions">
              {item.statutValidation === 'EN_ATTENTE' && <>
                <button disabled={action.busy} onClick={() => void change(`/accounts/companies/${item.entrepriseId}/approve`)}>Valider</button>
                <button className="secondary" disabled={action.busy} onClick={() => setReject(item)}>Refuser</button>
              </>}
              <button className="secondary" disabled={action.busy} onClick={() => void change(
                `/accounts/${item.compteId}/${item.actif ? 'deactivate' : 'activate'}`,
              )}>{item.actif ? 'Désactiver' : 'Activer'}</button>
              {item.hasCv && <a href={apiUrl(`/profile/students/${item.etudiantId}/cv`)}>CV</a>}
            </div></td>
          </tr>)}</tbody>
        </table>
      </TableScroll>}</Paged>
    </section>
    {reject && <dialog aria-labelledby="refusal-title" ref={node => { if (node && !node.open) node.showModal() }} onCancel={() => setReject(null)}>
      <h2 id="refusal-title">Refuser {reject.raisonSociale}</h2>
      <form onSubmit={event => {
        event.preventDefault()
        void change(`/accounts/companies/${reject.entrepriseId}/reject`, formValues(event.currentTarget))
      }}>
        <label>Motif du refus<textarea name="motif" required maxLength={500} /></label>
        {action.feedback}
        <div className="actions"><button type="button" className="secondary" onClick={() => setReject(null)}>Annuler</button>
          <button disabled={action.busy}>Confirmer le refus</button></div>
      </form>
    </dialog>}
  </div>
}

function AuditPage() {
  const [page, setPage] = useState(0)
  const result = useData<Page<Audit>>(`/audit?page=${page}`)
  return <section className="card"><Paged result={result} page={page} setPage={setPage}>{items =>
    <TableScroll label="Historique des décisions"><table><thead><tr><th>Date</th><th>Ressource</th><th>Auteur</th><th>Décision</th><th>Motif</th></tr></thead>
      <tbody>{items.map(item => <tr key={item.id}><td>{date(item.createdAt)}</td>
        <td>{item.entiteType} #{item.entiteId}</td><td>Compte #{item.auteurCompteId}</td>
        <td>{item.decision.replaceAll('_', ' ')}</td><td>{item.motif}</td></tr>)}</tbody>
    </table></TableScroll>}</Paged></section>
}

const navigation = [
  ['accueil', 'Vue d’ensemble'], ['profil', 'Mon profil'], ['notifications', 'Notifications'],
] as const
const coordination = [
  ['etudiants', 'Étudiants'], ['entreprises', 'Entreprises'], ['enseignants', 'Enseignants'], ['journal', 'Journal des décisions'],
] as const

function Workspace({ profile, route, update, onLogout }: {
  profile: Profile; route: string; update: (value: Profile) => void; onLogout: () => void
}) {
  const [revision, setRevision] = useState(0)
  const unread = useData<{ unreadCount: number }>('/notifications/unread-count', revision)
  const action = useAction()
  const recruitmentNav = profile.role === 'ENSEIGNANT' ? [] : [
    ['offres', profile.role === 'ETUDIANT' ? 'Catalogue des offres' : profile.role === 'ENTREPRISE' ? 'Mes offres' : 'Offres de la filière'],
    ['candidatures', profile.role === 'ETUDIANT' ? 'Mes candidatures' : profile.role === 'ENTREPRISE' ? 'Candidatures reçues' : 'Candidatures de la filière'],
  ]
  const conventionNav = ['conventions', profile.role === 'ENSEIGNANT' ? 'Stages encadrés'
    : profile.role === 'COORDINATEUR' ? 'Conventions et suivi' : 'Mes conventions']
  const defenseNav = profile.role === 'ENTREPRISE' ? [] : [['soutenances', 'Soutenances']]
  const nav = [...navigation, ...recruitmentNav, conventionNav, ...defenseNav,
    ...(profile.role === 'COORDINATEUR' ? [...coordination, ['parametres', 'Paramètres']] : [])]
  const [section, resource] = route.split('/')
  const current = nav.find(item => item[0] === section) ?? nav[0]
  const pageTitle = current[1]
  const home = current[0] === 'accueil'
  const count = unread?.data?.unreadCount
  const [menuOpen, setMenuOpen] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const menuRef = useRef<HTMLButtonElement>(null)
  const profileMenuRef = useRef<HTMLDetailsElement>(null)
  const previousRoute = useRef(route)
  useEffect(() => {
    if (previousRoute.current !== route) {
      if (profileMenuRef.current) profileMenuRef.current.open = false
      mainRef.current?.focus()
    }
    previousRoute.current = route
  }, [route])
  useEffect(() => {
    document.title = `${pageTitle} | StageENSA`
    return () => { document.title = 'StageENSA' }
  }, [pageTitle])
  const groups = [
    {label:'Espace personnel', keys:['accueil','profil','notifications']},
    {label:'Parcours de stage', keys:['offres','candidatures','conventions','soutenances']},
    {label:'Administration', keys:['etudiants','entreprises','enseignants','journal','parametres']},
  ]
  return <div className="workspace">
    <a className="skip-link" href="#contenu-principal" onClick={event => {
      event.preventDefault()
      mainRef.current?.focus()
    }}>Aller au contenu principal</a>
    <aside className="sidebar" onKeyDown={event => {
      if (event.key === 'Escape' && menuOpen) { setMenuOpen(false); menuRef.current?.focus() }
    }}>
      <div className="sidebar-heading"><Brand /><button type="button" className="menu-toggle" ref={menuRef}
        aria-controls="workspace-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}>
        {menuOpen ? 'Fermer' : 'Menu'}</button></div>
      <nav id="workspace-navigation" data-expanded={menuOpen} aria-label="Espace de travail">
        {groups.map(group => {
          const links = nav.filter(([key]) => group.keys.includes(key))
          return links.length ? <section className="nav-group" key={group.label} aria-label={group.label}>
            <span aria-hidden="true">{group.label}</span>
            {links.map(([key,label]) => <a href={`#${key}`} key={key} onClick={() => setMenuOpen(false)}
              aria-current={current[0] === key ? 'page' : undefined}><Icon name={key} />{label}</a>)}
          </section> : null
        })}
      </nav>
      <p>ENSA Khouribga</p>
    </aside>
    <div className="workspace-body">
      <header className="workspace-header">
        <strong className="topbar-title">{current[1]}</strong>
        <div className="actions"><a className="header-notice" href="#notifications">
          Notifications{Boolean(count) && <span className="badge notice-count" aria-hidden="true">{count}</span>}
          </a><span className="visually-hidden" role="status">{count === undefined ? '' :
            `${count} notification${count === 1 ? '' : 's'} non lue${count === 1 ? '' : 's'}`}</span>
        </div>
        <details className="profile-menu" ref={profileMenuRef} onKeyDown={event => {
          if (event.key === 'Escape' && event.currentTarget.open) {
            event.currentTarget.open = false
            event.currentTarget.querySelector('summary')?.focus()
          }
        }}>
          <summary><span>{profile.prenom} {profile.nom}</span><small>{roles[profile.role]}</small></summary>
          <div className="profile-actions">
            <a href="#profil" onClick={() => { if (profileMenuRef.current) profileMenuRef.current.open = false }}>Ouvrir mon profil</a>
            <button className="secondary" disabled={action.busy} onClick={() => void action.run(async () => {
              try { await api('/auth/logout', 'POST') }
              catch (err) { if (!(err instanceof ApiError && err.status === 401)) throw err }
              onLogout()
            })}>Se déconnecter</button>
          </div>
        </details>
      </header>
      <main className="workspace-main sections" id="contenu-principal" tabIndex={-1} ref={mainRef}>
        {action.feedback}<Feedback error={unread?.error} />
        {home ? <header className="workspace-overview page-heading">
          <p className="overview-role">Espace {roles[profile.role].toLocaleLowerCase('fr')}</p>
          <h1>Bonjour, {profile.prenom}</h1>
          <div className="workspace-context">
            {profile.entreprise && <p>{profile.entreprise.raisonSociale} <Badge status={profile.entreprise.statutValidation} /></p>}
            {profile.etudiant && <p>{profile.etudiant.filiereLibelle} · {profile.etudiant.anneeUniversitaire}</p>}
            {profile.enseignant?.departement && <p>{profile.enseignant.departement}</p>}
            {profile.coordinateur && <p>{profile.coordinateur.filiereLibelle}</p>}
            <a href="#profil">Consulter mon profil</a>
          </div>
          {profile.entreprise?.motifRefus && <div className="alert">{profile.entreprise.motifRefus}</div>}
        </header> : <header className="page-heading"><h1>{current[1]}</h1></header>}
        {current[0] === 'accueil' && profile.role === 'ETUDIANT' && <StudentDashboard />}
        {current[0] === 'accueil' && profile.role === 'ENTREPRISE' && <CompanyDashboard />}
        {current[0] === 'accueil' && profile.role === 'ENSEIGNANT' && <TeacherDashboard />}
        {current[0] === 'accueil' && profile.role === 'COORDINATEUR' && <CoordinatorDashboard />}
        {current[0] === 'profil' && <ProfilePage profile={profile} update={update} />}
        {current[0] === 'notifications' && <Notifications refresh={() => setRevision(value => value + 1)} />}
        {current[0] === 'etudiants' && <Accounts key="students" section="students" />}
        {current[0] === 'entreprises' && <Accounts key="companies" section="companies" />}
        {current[0] === 'enseignants' && <Accounts key="teachers" section="teachers" />}
        {current[0] === 'journal' && <AuditPage />}
        {current[0] === 'offres' && <OfferPage key={resource || 'offres'} profile={profile} resource={resource} />}
        {current[0] === 'candidatures' && <ApplicationsPage key={resource || 'candidatures'} profile={profile} resource={resource} />}
        {current[0] === 'conventions' && <ConventionsPage key={resource || 'conventions'} profile={profile} resource={resource} />}
        {current[0] === 'soutenances' && <DefensesPage key={resource || 'soutenances'} profile={profile} resource={resource} />}
        {current[0] === 'parametres' && <ParametersPage />}
      </main>
    </div>
  </div>
}

function App() {
  const [route, setRoute] = useState(() => window.location.hash.slice(1))
  const [profile, setProfile] = useState<Profile | null>()
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  useEffect(() => {
    function change() { setRoute(window.location.hash.slice(1)) }
    function sessionEnded() { setProfile(null); window.location.hash = 'connexion' }
    window.addEventListener('hashchange', change)
    window.addEventListener('stageensa-session-ended', sessionEnded)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('stageensa-session-ended', sessionEnded)
    }
  }, [])
  useEffect(() => {
    let current = true
    api<Profile>('/auth/me').then(value => { if (current) setProfile(value) }, err => {
      if (!current) return
      if (err instanceof ApiError && err.status === 401) setProfile(null)
      else setError(errorMessage(err))
    })
    return () => { current = false }
  }, [attempt])
  if (error) return <main className="card startup"><Feedback error={error} />
    <button onClick={() => { setError(''); retry(value => value + 1) }}>Réessayer</button></main>
  if (profile === undefined) return <main className="card startup"><Loading>Connexion au service…</Loading></main>
  if (profile === null) return <PublicPage key={route} route={route} onLogin={value => {
    setProfile(value)
    window.location.hash = 'accueil'
  }} />
  return <Workspace profile={profile} route={route} update={setProfile} onLogout={() => {
    setProfile(null)
    window.location.hash = 'connexion'
  }} />
}

createRoot(document.getElementById('root')!).render(<App />)
startPreferences()
