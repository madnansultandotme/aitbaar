package digital.zeppelinlabs.aitbaar.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface AitbaarDao {
    // Users
    @Query("SELECT * FROM users ORDER BY createdAt DESC")
    fun observeUsers(): Flow<List<UserEntity>>

    @Query("SELECT * FROM users WHERE email = :email LIMIT 1")
    suspend fun getUserByEmail(email: String): UserEntity?

    @Query("SELECT * FROM users WHERE id = :id LIMIT 1")
    suspend fun getUserById(id: String): UserEntity?

    @Query("SELECT COUNT(*) FROM users")
    suspend fun countUsers(): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertUser(user: UserEntity)

    @Update
    suspend fun updateUser(user: UserEntity)

    // Organizer Profiles
    @Query("SELECT * FROM organizer_profiles")
    fun observeProfiles(): Flow<List<OrganizerProfileEntity>>

    @Query("SELECT * FROM organizer_profiles WHERE userId = :userId LIMIT 1")
    suspend fun getProfileByUserId(userId: String): OrganizerProfileEntity?

    @Query("SELECT * FROM organizer_profiles WHERE slug = :slug LIMIT 1")
    suspend fun getProfileBySlug(slug: String): OrganizerProfileEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertProfile(profile: OrganizerProfileEntity)

    @Update
    suspend fun updateProfile(profile: OrganizerProfileEntity)

    // Events
    @Query("SELECT * FROM events ORDER BY dateIso ASC")
    fun observeEvents(): Flow<List<EventEntity>>

    @Query("SELECT * FROM events WHERE id = :id LIMIT 1")
    suspend fun getEventById(id: String): EventEntity?

    @Query("SELECT * FROM events WHERE attendanceToken = :token LIMIT 1")
    suspend fun getEventByToken(token: String): EventEntity?

    @Query("SELECT * FROM events WHERE slug = :slug LIMIT 1")
    suspend fun getEventBySlug(slug: String): EventEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertEvent(event: EventEntity)

    @Update
    suspend fun updateEvent(event: EventEntity)

    // Event Days
    @Query("SELECT * FROM event_days ORDER BY eventId, dayNumber ASC")
    fun observeAllEventDays(): Flow<List<EventDayEntity>>

    @Query("SELECT * FROM event_days WHERE eventId = :eventId ORDER BY dayNumber ASC")
    suspend fun getDaysForEvent(eventId: String): List<EventDayEntity>

    @Query("SELECT * FROM event_days WHERE attendanceToken = :token LIMIT 1")
    suspend fun getDayByToken(token: String): EventDayEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertEventDays(days: List<EventDayEntity>)

    @Update
    suspend fun updateEventDay(day: EventDayEntity)

    // Ticket Types
    @Query("SELECT * FROM ticket_types ORDER BY eventId, position ASC")
    fun observeAllTickets(): Flow<List<TicketTypeEntity>>

    @Query("SELECT * FROM ticket_types WHERE eventId = :eventId ORDER BY position ASC")
    suspend fun getTicketsForEvent(eventId: String): List<TicketTypeEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertTicket(ticket: TicketTypeEntity)

    @Update
    suspend fun updateTicket(ticket: TicketTypeEntity)

    // Participants
    @Query("SELECT * FROM participants ORDER BY name ASC")
    fun observeParticipants(): Flow<List<ParticipantEntity>>

    @Query("SELECT * FROM participants WHERE email = :email LIMIT 1")
    suspend fun getParticipantByEmail(email: String): ParticipantEntity?

    @Query("SELECT * FROM participants WHERE id = :id LIMIT 1")
    suspend fun getParticipantById(id: String): ParticipantEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertParticipant(participant: ParticipantEntity)

    // Registrations
    @Query("SELECT * FROM registrations ORDER BY createdAt DESC")
    fun observeAllRegistrations(): Flow<List<RegistrationEntity>>

    @Query("SELECT * FROM registrations WHERE eventId = :eventId")
    suspend fun getRegistrationsForEvent(eventId: String): List<RegistrationEntity>

    @Query("SELECT * FROM registrations WHERE eventId = :eventId AND participantId = :participantId LIMIT 1")
    suspend fun getRegistration(eventId: String, participantId: String): RegistrationEntity?

    @Query("SELECT * FROM registrations WHERE id = :id LIMIT 1")
    suspend fun getRegistrationById(id: String): RegistrationEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertRegistration(reg: RegistrationEntity)

    @Update
    suspend fun updateRegistration(reg: RegistrationEntity)

    // Attendance
    @Query("SELECT * FROM attendances ORDER BY checkedInAt DESC")
    fun observeAllAttendances(): Flow<List<AttendanceEntity>>

    @Query("SELECT * FROM attendances WHERE eventId = :eventId")
    suspend fun getAttendancesForEvent(eventId: String): List<AttendanceEntity>

    @Query("SELECT * FROM attendances WHERE dayId = :dayId AND participantId = :participantId LIMIT 1")
    suspend fun getAttendanceForDay(dayId: String, participantId: String): AttendanceEntity?

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertAttendance(attendance: AttendanceEntity): Long

    @Query("DELETE FROM attendances WHERE dayId = :dayId AND participantId = :participantId")
    suspend fun deleteAttendance(dayId: String, participantId: String)

    // Templates
    @Query("SELECT * FROM certificate_templates ORDER BY createdAt DESC")
    fun observeTemplates(): Flow<List<CertificateTemplateEntity>>

    @Query("SELECT * FROM certificate_templates WHERE id = :id LIMIT 1")
    suspend fun getTemplateById(id: String): CertificateTemplateEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertTemplate(template: CertificateTemplateEntity)

    @Update
    suspend fun updateTemplate(template: CertificateTemplateEntity)

    // Certificates
    @Query("SELECT * FROM certificates ORDER BY issuedAt DESC")
    fun observeCertificates(): Flow<List<CertificateEntity>>

    @Query("SELECT * FROM certificates WHERE certificateId = :certId LIMIT 1")
    suspend fun getCertificateByPublicId(certId: String): CertificateEntity?

    @Query("SELECT * FROM certificates WHERE eventId = :eventId AND participantId = :participantId AND certificateType = :type AND scope = :scope LIMIT 1")
    suspend fun getCertificateUnique(eventId: String, participantId: String, type: String, scope: String): CertificateEntity?

    @Query("SELECT COUNT(*) FROM certificates WHERE eventId = :eventId AND participantId = :participantId")
    suspend fun countCertificatesForRegistration(eventId: String, participantId: String): Int

    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertCertificate(certificate: CertificateEntity)

    @Update
    suspend fun updateCertificate(certificate: CertificateEntity)

    // Audit Logs (append-only!)
    @Query("SELECT * FROM audit_logs ORDER BY createdAt DESC")
    fun observeAuditLogs(): Flow<List<AuditLogEntity>>

    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertAuditLog(log: AuditLogEntity)

    // Counters
    @Query("SELECT * FROM counters WHERE `key` = :key LIMIT 1")
    suspend fun getCounter(key: String): CounterEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun putCounter(counter: CounterEntity)
}
