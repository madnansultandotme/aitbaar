package digital.zeppelinlabs.aitbaar.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import kotlinx.coroutines.flow.Flow

@Dao
interface OfflineSyncDao {
    // Events
    @Query("SELECT * FROM offline_events ORDER BY dateIso ASC")
    fun observeOfflineEvents(): Flow<List<OfflineEventEntity>>

    @Query("SELECT * FROM offline_events WHERE id = :eventId LIMIT 1")
    suspend fun getOfflineEvent(eventId: String): OfflineEventEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertOfflineEvents(events: List<OfflineEventEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertOfflineEvent(event: OfflineEventEntity)

    // Days
    @Query("SELECT * FROM offline_event_days ORDER BY eventId, dayNumber ASC")
    fun observeAllOfflineDays(): Flow<List<OfflineEventDayEntity>>

    @Query("SELECT * FROM offline_event_days WHERE eventId = :eventId ORDER BY dayNumber ASC")
    fun observeDaysForEvent(eventId: String): Flow<List<OfflineEventDayEntity>>

    @Query("SELECT * FROM offline_event_days WHERE eventId = :eventId ORDER BY dayNumber ASC")
    suspend fun getDaysForEvent(eventId: String): List<OfflineEventDayEntity>

    @Query("DELETE FROM offline_event_days WHERE eventId = :eventId")
    suspend fun deleteDaysForEvent(eventId: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertOfflineDays(days: List<OfflineEventDayEntity>)

    // Guests
    @Query("SELECT * FROM offline_guests WHERE eventId = :eventId ORDER BY name ASC")
    fun observeGuestsForEvent(eventId: String): Flow<List<OfflineGuestEntity>>

    @Query("SELECT * FROM offline_guests WHERE eventId = :eventId")
    suspend fun getGuestsForEvent(eventId: String): List<OfflineGuestEntity>

    @Query("DELETE FROM offline_guests WHERE eventId = :eventId")
    suspend fun deleteGuestsForEvent(eventId: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertOfflineGuests(guests: List<OfflineGuestEntity>)

    // Attendance
    @Query("SELECT * FROM offline_attendance WHERE eventId = :eventId")
    fun observeAttendanceForEvent(eventId: String): Flow<List<OfflineAttendanceEntity>>

    @Query("SELECT * FROM offline_attendance")
    fun observeAllOfflineAttendance(): Flow<List<OfflineAttendanceEntity>>

    @Query("SELECT * FROM offline_attendance WHERE dayId = :dayId AND participantId = :participantId LIMIT 1")
    suspend fun getAttendance(dayId: String, participantId: String): OfflineAttendanceEntity?

    @Query("DELETE FROM offline_attendance WHERE eventId = :eventId")
    suspend fun deleteAttendanceForEvent(eventId: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAttendance(record: OfflineAttendanceEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAttendances(records: List<OfflineAttendanceEntity>)

    // Pending outbound sync queue
    @Query("SELECT * FROM pending_attendance_mutations ORDER BY recordedAtMs ASC")
    fun observeAllPendingMutations(): Flow<List<PendingMutationEntity>>

    @Query("SELECT * FROM pending_attendance_mutations WHERE eventId = :eventId ORDER BY recordedAtMs ASC")
    fun observePendingMutationsForEvent(eventId: String): Flow<List<PendingMutationEntity>>

    @Query("SELECT * FROM pending_attendance_mutations WHERE eventId = :eventId ORDER BY recordedAtMs ASC")
    suspend fun getPendingMutationsForEvent(eventId: String): List<PendingMutationEntity>

    @Query("SELECT DISTINCT eventId FROM pending_attendance_mutations WHERE syncState = 'PENDING'")
    suspend fun getEventIdsWithPendingUploads(): List<String>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertPendingMutation(mutation: PendingMutationEntity)

    @Query("DELETE FROM pending_attendance_mutations WHERE clientMutationId IN (:ids)")
    suspend fun deletePendingMutations(ids: List<String>)

    @Query("UPDATE pending_attendance_mutations SET syncState = :state, lastError = :error WHERE clientMutationId = :id")
    suspend fun updateMutationState(id: String, state: String, error: String?)

    @Query("UPDATE pending_attendance_mutations SET syncState = 'PENDING', lastError = NULL WHERE eventId = :eventId AND syncState = 'FAILED'")
    suspend fun retryFailedForEvent(eventId: String)

    @Query("DELETE FROM pending_attendance_mutations WHERE eventId = :eventId AND syncState = 'FAILED'")
    suspend fun clearFailedForEvent(eventId: String)

    @Query("DELETE FROM pending_attendance_mutations WHERE dayId = :dayId AND participantId = :participantId AND syncState = 'PENDING'")
    suspend fun deleteOlderPendingForParticipantDay(dayId: String, participantId: String)

    @Query("SELECT COUNT(*) FROM pending_attendance_mutations WHERE dayId = :dayId AND participantId = :participantId")
    suspend fun countPendingForParticipantDay(dayId: String, participantId: String): Int

    /**
     * Atomically replaces the server-fetched roster and attendance snapshot for an event
     * while re-applying any still-pending local offline mutations so un-uploaded check-ins
     * are never overwritten.
     */
    @Transaction
    suspend fun replaceEventRosterPreservingPending(
        event: OfflineEventEntity,
        days: List<OfflineEventDayEntity>,
        guests: List<OfflineGuestEntity>,
        serverAttendance: List<OfflineAttendanceEntity>
    ) {
        val pending = getPendingMutationsForEvent(event.id)
        val mergedAttendance = serverAttendance.associateBy { "${it.dayId}:${it.participantId}" }.toMutableMap()
        for (m in pending) {
            mergedAttendance["${m.dayId}:${m.participantId}"] = OfflineAttendanceEntity(
                eventId = m.eventId,
                dayId = m.dayId,
                participantId = m.participantId,
                present = m.present,
                checkedInAtMs = if (m.present) m.recordedAtMs else null,
                pendingSync = true
            )
        }
        upsertOfflineEvent(event)
        deleteDaysForEvent(event.id)
        insertOfflineDays(days)
        deleteGuestsForEvent(event.id)
        insertOfflineGuests(guests)
        deleteAttendanceForEvent(event.id)
        upsertAttendances(mergedAttendance.values.toList())
    }

    @Query("DELETE FROM offline_events")
    suspend fun clearOfflineEvents()

    @Query("DELETE FROM offline_event_days")
    suspend fun clearOfflineDays()

    @Query("DELETE FROM offline_guests")
    suspend fun clearOfflineGuests()

    @Query("DELETE FROM offline_attendance")
    suspend fun clearOfflineAttendance()

    @Query("DELETE FROM pending_attendance_mutations")
    suspend fun clearAllPendingMutations()

    @Transaction
    suspend fun clearAllOfflineCache() {
        clearAllPendingMutations()
        clearOfflineAttendance()
        clearOfflineGuests()
        clearOfflineDays()
        clearOfflineEvents()
    }
}
