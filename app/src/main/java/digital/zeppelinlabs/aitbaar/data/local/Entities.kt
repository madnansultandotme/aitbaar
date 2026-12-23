package digital.zeppelinlabs.aitbaar.data.local

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(
    tableName = "users",
    indices = [Index(value = ["email"], unique = true)]
)
data class UserEntity(
    @PrimaryKey val id: String,
    val name: String,
    val email: String,
    val passwordHash: String,
    val role: String, // ADMIN | HOST
    val emailVerified: Boolean = true,
    val suspendedAt: Long? = null,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "organizer_profiles",
    indices = [Index(value = ["userId"], unique = true), Index(value = ["slug"], unique = true)]
)
data class OrganizerProfileEntity(
    @PrimaryKey val id: String,
    val userId: String,
    val slug: String,
    val displayName: String,
    val bio: String? = null,
    val website: String? = null,
    val location: String? = null,
    val updatedAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "events",
    indices = [Index(value = ["slug"], unique = true), Index(value = ["attendanceToken"], unique = true)]
)
data class EventEntity(
    @PrimaryKey val id: String,
    val name: String,
    val slug: String,
    val description: String? = null,
    val dateIso: String, // first day YYYY-MM-DD
    val startTime: String? = null,
    val endTime: String? = null,
    val location: String? = null,
    val status: String = "DRAFT",
    val attendanceToken: String,
    val attendanceStatus: String = "CLOSED",
    val checkInMode: String = "EVENT_LINK", // EVENT_LINK | DAY_LINKS
    val certificateEnabled: Boolean = false,
    val certificateTemplateId: String? = null,
    val completionEnabled: Boolean = false,
    val completionTemplateId: String? = null,
    val completionMinDays: Int? = null,
    val certificateCode: String,
    val registrationEnabled: Boolean = true,
    val registrationCapacity: Int? = null,
    val waitlistEnabled: Boolean = false,
    val allowGuestCancel: Boolean = true,
    val createdById: String,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "event_days",
    indices = [Index(value = ["eventId", "dayNumber"], unique = true)]
)
data class EventDayEntity(
    @PrimaryKey val id: String,
    val eventId: String,
    val dayNumber: Int,
    val dateIso: String,
    val label: String? = null,
    val startTime: String? = null,
    val endTime: String? = null,
    val attendanceStatus: String = "CLOSED",
    val attendanceToken: String? = null
)

@Entity(
    tableName = "ticket_types",
    indices = [Index(value = ["eventId"])]
)
data class TicketTypeEntity(
    @PrimaryKey val id: String,
    val eventId: String,
    val position: Int = 0,
    val name: String,
    val description: String? = null,
    val capacity: Int? = null,
    val requireApproval: Boolean = false,
    val hiddenAt: Long? = null
)

@Entity(
    tableName = "participants",
    indices = [Index(value = ["email"], unique = true)]
)
data class ParticipantEntity(
    @PrimaryKey val id: String,
    val name: String,
    val email: String,
    val phone: String? = null,
    val organization: String? = null,
    val role: String? = null,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "registrations",
    indices = [
        Index(value = ["eventId", "participantId"], unique = true),
        Index(value = ["eventId", "registrationId"], unique = true)
    ]
)
data class RegistrationEntity(
    @PrimaryKey val id: String,
    val eventId: String,
    val participantId: String,
    val registrationId: String,
    val ticketTypeId: String,
    val status: String = "GOING", // GOING | PENDING | WAITLIST | NOT_GOING
    val notGoingReason: String? = null, // DECLINED | CANCELLED
    val source: String = "IMPORT", // IMPORT | FORM
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "attendances",
    indices = [Index(value = ["dayId", "participantId"], unique = true)]
)
data class AttendanceEntity(
    @PrimaryKey val id: String,
    val eventId: String,
    val dayId: String,
    val participantId: String,
    val status: String = "PRESENT",
    val checkedInAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "certificate_templates")
data class CertificateTemplateEntity(
    @PrimaryKey val id: String,
    val name: String,
    val description: String? = null,
    val backgroundPreset: String = "classic", // classic | modern | custom_uri
    val imageUri: String? = null,
    val width: Int = 1600,
    val height: Int = 1131,
    val configJson: String,
    val createdById: String,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "certificates",
    indices = [
        Index(value = ["certificateId"], unique = true),
        Index(value = ["eventId", "participantId", "certificateType", "scope"], unique = true)
    ]
)
data class CertificateEntity(
    @PrimaryKey val id: String,
    val certificateId: String,
    val eventId: String,
    val participantId: String,
    val templateId: String,
    val certificateType: String = "PARTICIPATION", // PARTICIPATION | COMPLETION
    val dayId: String? = null,
    val scope: String, // dayId or "EVENT"
    val daysAttended: Int? = null,
    val totalDays: Int? = null,
    val status: String = "GENERATED", // GENERATED | REVOKED
    val issuedAt: Long = System.currentTimeMillis(),
    val revokedAt: Long? = null
)

@Entity(tableName = "audit_logs")
data class AuditLogEntity(
    @PrimaryKey val id: String,
    val userId: String? = null,
    val actorName: String,
    val action: String,
    val entityType: String,
    val entityId: String,
    val metadata: String? = null,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "counters")
data class CounterEntity(
    @PrimaryKey val key: String,
    val value: Int
)
