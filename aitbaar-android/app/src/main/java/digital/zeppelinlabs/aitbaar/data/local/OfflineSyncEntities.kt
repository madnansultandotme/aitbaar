package digital.zeppelinlabs.aitbaar.data.local

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(tableName = "offline_events")
data class OfflineEventEntity(
    @PrimaryKey val id: String,
    val name: String,
    val slug: String,
    val dateIso: String,
    val location: String? = null,
    val status: String = "DRAFT",
    val attendanceStatus: String = "CLOSED",
    val checkInMode: String = "EVENT_LINK",
    val attendanceToken: String = "",
    val certificateCode: String = "EVT",
    val registrationsCount: Int = 0,
    val presentCount: Int = 0,
    val certificatesCount: Int = 0,
    val daysCount: Int = 1,
    val lastSyncedAt: Long? = null
)

@Entity(
    tableName = "offline_event_days",
    indices = [Index(value = ["eventId", "dayNumber"], unique = true)]
)
data class OfflineEventDayEntity(
    @PrimaryKey val id: String,
    val eventId: String,
    val dayNumber: Int,
    val label: String? = null,
    val dateIso: String,
    val startTime: String? = null,
    val endTime: String? = null,
    val attendanceStatus: String = "CLOSED"
)

@Entity(
    tableName = "offline_guests",
    primaryKeys = ["eventId", "participantId"],
    indices = [Index(value = ["eventId", "email"]), Index(value = ["eventId", "registrationId"])]
)
data class OfflineGuestEntity(
    val eventId: String,
    val participantId: String,
    val registrationId: String,
    val name: String,
    val email: String,
    val phone: String? = null,
    val organization: String? = null,
    val role: String? = null,
    val ticketName: String = "General"
)

@Entity(
    tableName = "offline_attendance",
    primaryKeys = ["dayId", "participantId"],
    indices = [Index(value = ["eventId"])]
)
data class OfflineAttendanceEntity(
    val eventId: String,
    val dayId: String,
    val participantId: String,
    val present: Boolean,
    val checkedInAtMs: Long? = null,
    val pendingSync: Boolean = false
)

@Entity(
    tableName = "pending_attendance_mutations",
    indices = [Index(value = ["eventId", "syncState"]), Index(value = ["dayId", "participantId"])]
)
data class PendingMutationEntity(
    @PrimaryKey val clientMutationId: String,
    val eventId: String,
    val dayId: String,
    val participantId: String,
    val guestName: String,
    val guestEmail: String,
    val present: Boolean,
    val recordedAtIso: String,
    val recordedAtMs: Long,
    val syncState: String = "PENDING", // PENDING | FAILED
    val lastError: String? = null
)
