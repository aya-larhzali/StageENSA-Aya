package ma.ensa.stageensa.defenses;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import ma.ensa.stageensa.common.ResourceNotFoundException;
import ma.ensa.stageensa.parameters.GradeThresholds;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
class DefenseRepository {
    private final JdbcTemplate jdbc;

    DefenseRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    record Stage(Long id, Long student, String name, Long track, Long year, boolean archived, Long supervisor) {}
    record Defense(Long id, Long convention, Long room, Instant start, Instant end, BigDecimal weight, BigDecimal threshold) {}
    record Report(String path, String name, Instant deposited) {}
    record Juror(Long teacher, Long account, String name, String role, BigDecimal note) {}
    record Room(Long id, String code, String building, int capacity, boolean available) {}
    record Result(int version, BigDecimal juryAverage, BigDecimal tutorNote, BigDecimal grade, boolean admitted, String mention) {}
    record Correction(Long id, Long teacher, int version, BigDecimal previous, BigDecimal proposed, String reason,
            String status, String decision) {}

    Stage stage(Long convention) {
        return jdbc.query("""
                select cv.id, s.compte_id, concat(a.prenom, ' ', a.nom), i.filiere_id, i.annee_universitaire_id,
                       y.cloturee, cv.encadrant_id
                from convention cv join candidature c on c.id=cv.candidature_id
                join inscription_universitaire i on i.id=c.inscription_id join etudiant s on s.id=i.etudiant_id
                join compte a on a.id=s.compte_id join annee_universitaire y on y.id=i.annee_universitaire_id
                where cv.id=? and cv.statut='SIGNEE' and c.type_offre='PFE'
                """, (rs, row) -> new Stage(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getLong(4),
                        rs.getLong(5), rs.getBoolean(6), rs.getObject(7, Long.class)), convention)
                .stream().findFirst().orElseThrow(() -> missing("Stage PFE signé introuvable."));
    }

    Defense defense(Long id, boolean lock) {
        return jdbc.query("""
                select id,convention_id,salle_id,date_heure_debut,date_heure_fin,poids_jury,seuil_admission
                from soutenance where id=?
                """ + (lock ? " for update" : ""),
                (rs, row) -> new Defense(rs.getLong(1), rs.getLong(2), rs.getLong(3), rs.getTimestamp(4).toInstant(),
                        rs.getTimestamp(5).toInstant(), rs.getBigDecimal(6), rs.getBigDecimal(7)), id)
                .stream().findFirst().orElseThrow(() -> missing("Soutenance introuvable."));
    }

    Long defenseId(Long convention) {
        return jdbc.queryForList("select id from soutenance where convention_id=?", Long.class, convention)
                .stream().findFirst().orElse(null);
    }

    GradeThresholds gradeThresholds(Long convention, BigDecimal admission) {
        var defaults = GradeThresholds.DEFAULTS;
        return jdbc.queryForObject("""
                select seuil_assez_bien,seuil_bien,seuil_tres_bien from convention where id=?
                """, (rs, row) -> new GradeThresholds(admission,
                        Objects.requireNonNullElse(rs.getBigDecimal(1), defaults.assezBien()),
                        Objects.requireNonNullElse(rs.getBigDecimal(2), defaults.bien()),
                        Objects.requireNonNullElse(rs.getBigDecimal(3), defaults.tresBien())), convention);
    }

    List<Long> ids(String predicate, Long scope, int limit, long offset) {
        return jdbc.queryForList("""
                select d.id from soutenance d join convention cv on cv.id=d.convention_id
                join candidature c on c.id=cv.candidature_id join inscription_universitaire i on i.id=c.inscription_id
                join etudiant s on s.id=i.etudiant_id where
                """ + predicate + " order by d.date_heure_debut desc,d.id desc limit ? offset ?", Long.class, scope, limit, offset);
    }

    Report report(Long convention) {
        return jdbc.query("select chemin,nom_fichier,depose_le from rapport_final where convention_id=?",
                (rs, row) -> new Report(rs.getString(1), rs.getString(2), rs.getTimestamp(3).toInstant()), convention)
                .stream().findFirst().orElse(null);
    }

    List<Juror> jury(Long id) {
        return jdbc.query("""
                select j.enseignant_id,e.compte_id,concat(c.prenom,' ',c.nom),j.role_jury,j.note
                from membre_jury j join enseignant e on e.id=j.enseignant_id join compte c on c.id=e.compte_id
                where j.soutenance_id=? order by j.role_jury
                """, (rs, row) -> new Juror(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4), rs.getBigDecimal(5)), id);
    }

    List<Room> rooms() {
        return jdbc.query("select id,code,batiment,capacite,disponible from salle order by code",
                (rs, row) -> new Room(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getInt(4),rs.getBoolean(5)));
    }

    Room room(Long id, boolean lock) {
        return jdbc.query("select id,code,batiment,capacite,disponible from salle where id=?" + (lock ? " for update" : ""),
                (rs, row) -> new Room(rs.getLong(1),rs.getString(2),rs.getString(3),rs.getInt(4),rs.getBoolean(5)), id)
                .stream().findFirst().orElseThrow(() -> missing("Salle introuvable."));
    }

    boolean roomConflict(Long room, Instant start, Instant end) {
        return !jdbc.queryForList("""
                select id from soutenance where salle_id=? and date_heure_debut < ? and date_heure_fin > ? limit 1
                """, Long.class, room, Timestamp.from(end), Timestamp.from(start)).isEmpty();
    }

    boolean teacherConflict(Long teacher, Instant start, Instant end) {
        return !jdbc.queryForList("""
                select d.id from membre_jury j join soutenance d on d.id=j.soutenance_id
                where j.enseignant_id=? and d.date_heure_debut < ? and d.date_heure_fin > ? limit 1
                """, Long.class, teacher, Timestamp.from(end), Timestamp.from(start)).isEmpty();
    }

    Result result(Long defense) {
        return jdbc.query("""
                select version,note_jury,note_tuteur,note_finale,admis,mention
                from proces_verbal where soutenance_id=? order by version desc limit 1
                """, (rs, row) -> new Result(rs.getInt(1),rs.getBigDecimal(2),rs.getBigDecimal(3),rs.getBigDecimal(4),
                        rs.getBoolean(5),rs.getString(6)), defense).stream().findFirst().orElse(null);
    }

    List<Correction> corrections(Long defense) {
        return jdbc.query("""
                select id,enseignant_id,version_pv,note_precedente,note_proposee,motif,statut,motif_decision
                from demande_correction_note where soutenance_id=? order by id desc
                """, (rs, row) -> new Correction(rs.getLong(1),rs.getLong(2),rs.getInt(3),rs.getBigDecimal(4),
                        rs.getBigDecimal(5),rs.getString(6),rs.getString(7),rs.getString(8)), defense);
    }

    void addReport(Long convention, Long author, String path, String name, Instant now) {
        jdbc.update("insert into rapport_final(convention_id,auteur_id,chemin,nom_fichier,depose_le) values (?,?,?,?,?)",
                convention, author, path, name, Timestamp.from(now));
    }

    BigDecimal juryWeight() {
        return jdbc.queryForObject("select valeur_numerique from parametre_config where cle='NOTE_POIDS_JURY'", BigDecimal.class);
    }

    void addDefense(Long convention, Long room, Instant start, Instant end, BigDecimal weight, BigDecimal threshold) {
        jdbc.update("""
                insert into soutenance(convention_id,salle_id,date_heure_debut,date_heure_fin,poids_jury,seuil_admission)
                values (?,?,?,?,?,?)
                """, convention, room, Timestamp.from(start), Timestamp.from(end), weight, threshold);
    }

    void addJuror(Long defense, Long teacher, String role) {
        jdbc.update("insert into membre_jury(soutenance_id,enseignant_id,role_jury) values (?,?,?)", defense, teacher, role);
    }

    Long addCorrection(Long defense, Juror juror, Long author, Result current, DefenseDtos.CorrectionInput request, Instant now) {
        jdbc.update("""
                insert into demande_correction_note(soutenance_id,enseignant_id,auteur_id,version_pv,note_precedente,
                        note_proposee,motif,created_at) values (?,?,?,?,?,?,?,?)
                """, defense, juror.teacher(), author, current.version(), juror.note(), request.nouvelleNoteProposee(),
                request.motif().strip(), Timestamp.from(now));
        return jdbc.queryForObject("select last_insert_id()", Long.class);
    }

    void decideCorrection(Long request, Long author, String status, String rejection, Instant now) {
        jdbc.update("update demande_correction_note set statut=?,decide_par=?,decide_le=?,motif_decision=? where id=?",
                status, author, Timestamp.from(now), rejection, request);
    }

    byte[] pv(Long defense, int version) {
        return jdbc.query("select pdf from proces_verbal where soutenance_id=? and version=?",
                (rs, row) -> rs.getBytes(1), defense, version).stream().findFirst()
                .orElseThrow(() -> missing("Version du procès-verbal introuvable."));
    }

    void saveRoom(Long id, DefenseDtos.RoomInput input) {
        if (id == null) {
            jdbc.update("insert into salle(code,batiment,capacite,disponible) values (?,?,?,?)", input.code().strip(),
                    input.batiment().strip(), input.capacite(), input.disponible());
        } else {
            room(id, true);
            jdbc.update("update salle set code=?,batiment=?,capacite=?,disponible=? where id=?", input.code().strip(),
                    input.batiment().strip(), input.capacite(), input.disponible(), id);
        }
    }

    BigDecimal tutorNote(Long convention) {
        return jdbc.queryForList("select moyenne from evaluation_tuteur where convention_id=?",
                BigDecimal.class, convention).stream().findFirst().orElse(null);
    }

    void addPv(Long defense, int version, Long author, Instant now, DefensePolicy.Result result, BigDecimal tutor, byte[] pdf) {
        jdbc.update("""
                insert into proces_verbal(soutenance_id,version,valide_par,valide_le,note_jury,note_tuteur,
                    note_finale,admis,mention,pdf) values (?,?,?,?,?,?,?,?,?,?)
                """, defense, version, author, Timestamp.from(now), result.juryAverage(), tutor,
                result.finalGrade(), result.admitted(), result.mention(), pdf);
    }

    void grade(Long defense, Long teacher, BigDecimal note, Instant now) {
        jdbc.update("update membre_jury set note=?,note_saisie_at=? where soutenance_id=? and enseignant_id=?",
                note, Timestamp.from(now), defense, teacher);
    }

    boolean archived(Long year) {
        return Boolean.TRUE.equals(jdbc.queryForObject("select cloturee from annee_universitaire where id=? lock in share mode",
                Boolean.class, year));
    }

    static ResourceNotFoundException missing(String message) {
        return new ResourceNotFoundException("DEFENSE_RESOURCE_MISSING", message);
    }
}
