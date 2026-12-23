package digital.zeppelinlabs.aitbaar.data.repository

import digital.zeppelinlabs.aitbaar.data.local.OfflineAttendanceEntity
import digital.zeppelinlabs.aitbaar.data.local.OfflineEventDayEntity
import digital.zeppelinlabs.aitbaar.data.local.OfflineEventEntity
import digital.zeppelinlabs.aitbaar.data.local.OfflineGuestEntity
import digital.zeppelinlabs.aitbaar.data.local.OfflineSyncDao
import digital.zeppelinlabs.aitbaar.data.local.PendingMutationEntity
import digital.zeppelinlabs.aitbaar.data.remote.AitbaarRemoteClient
import digital.zeppelinlabs.aitbaar.data.remote.RemoteBatchMutationRequest
import digital.zeppelinlabs.aitbaar.data.remote.RemoteEventSummary
import kotlinx.coroutines.flow.Flow
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID

data class BatchUploadSummary(
    val uploadedEvents: Int = 0,
    val appliedCount: Int = 0,
    val alreadyPresentCount: Int = 0,
    val skippedCount: Int = 0,
    val failedCount: Int = 0,
    val errorMessage: String? = null
)

sealed interface QrMatchResult {
    data class CheckedIn(val guest: OfflineGuestEntity, val queued: Boolean) : QrMatchResult
    data class AlreadyPresent(val guest: OfflineGuestEntity) : QrMatchResult
    data class NotFound(val scannedValue: String) : QrMatchResult
}

class OfflineSyncRepository(
    private val dao: OfflineSyncDao
) {
    val offlineEvents: Flow<List<OfflineEventEntity>> = dao.observeOfflineEvents()
    val offlineDays: Flow<List<OfflineEventDayEntity>> = dao.observeAllOfflineDays()
    val allPendingMutations: Flow<List<PendingMutationEntity>> = dao.observeAllPendingMutations()

    fun observeGuestsForEvent(eventId: String): Flow<List<OfflineGuestEntity>> =
        dao.observeGuestsForEvent(eventId)

    fun observeDaysForEvent(eventId: String): Flow<List<OfflineEventDayEntity>> =
        dao.observeDaysForEvent(eventId)

    fun observeAttendanceForEvent(eventId: String): Flow<List<OfflineAttendanceEntity>> =
        dao.observeAttendanceForEvent(eventId)

    fun observePendingForEvent(eventId: String): Flow<List<PendingMutationEntity>> =
        dao.observePendingMutationsForEvent(eventId)

    suspend fun cacheEventSummaries(events: List<RemoteEventSummary>) {
        val entities = events.map { remote ->
            val existing = dao.getOfflineEvent(remote.id)
            OfflineEventEntity(
                id = remote.id,
                name = remote.name,
                slug = remote.slug,
                dateIso = remote.dateIso,
                location = remote.location,
                status = remote.status,
                attendanceStatus = remote.attendanceStatus,
                checkInMode = existing?.checkInMode ?: "EVENT_LINK",
                attendanceToken = remote.attendanceToken,
                certificateCode = remote.certificateCode,
                registrationsCount = remote.registrationsCount,
                presentCount = remote.presentCount,
                certificatesCount = remote.certificatesCount,
                daysCount = remote.daysCount,
                lastSyncedAt = existing?.lastSyncedAt
            )
        }
        dao.upsertOfflineEvents(entities)
    }

    suspend fun downloadEventRoster(cookieHeader: String, eventId: String): Result<Int> {
        return AitbaarRemoteClient.fetchEventRoster(cookieHeader, eventId).mapCatching { roster ->
            val existing = dao.getOfflineEvent(eventId)
            val now = System.currentTimeMillis()
            val eventEntity = OfflineEventEntity(
                id = roster.id,
                name = roster.name,
                slug = roster.slug,
                dateIso = roster.dateIso,
                location = roster.location,
                status = roster.status,
                attendanceStatus = roster.attendanceStatus,
                checkInMode = roster.checkInMode,
                attendanceToken = existing?.attendanceToken.orEmpty(),
                certificateCode = existing?.certificateCode ?: "EVT",
                registrationsCount = roster.guests.size,
                presentCount = roster.attendances.map { it.participantId }.toSet().size,
                certificatesCount = existing?.certificatesCount ?: 0,
                daysCount = roster.days.size.coerceAtLeast(1),
                lastSyncedAt = now
            )
            val dayEntities = roster.days.map { d ->
                OfflineEventDayEntity(
                    id = d.id,
                    eventId = roster.id,
                    dayNumber = d.dayNumber,
                    label = d.label,
                    dateIso = d.dateIso,
                    startTime = d.startTime,
                    endTime = d.endTime,
                    attendanceStatus = d.attendanceStatus
                )
            }
            val guestEntities = roster.guests.map { g ->
                OfflineGuestEntity(
                    eventId = roster.id,
                    participantId = g.participantId,
                    registrationId = g.registrationId,
                    name = g.name,
                    email = g.email.trim().lowercase(Locale.US),
                    phone = g.phone,
                    organization = g.organization,
                    role = g.role,
                    ticketName = g.ticketName
                )
            }
            val attEntities = roster.attendances.map { a ->
                OfflineAttendanceEntity(
                    eventId = roster.id,
                    dayId = a.dayId,
                    participantId = a.participantId,
                    present = true,
                    checkedInAtMs = a.checkedInAtMs,
                    pendingSync = false
                )
            }
            dao.replaceEventRosterPreservingPending(eventEntity, dayEntities, guestEntities, attEntities)
            guestEntities.size
        }
    }

    /**
     * Immediately updates local Room attendance and appends a durable, idempotent mutation
     * to the outbound sync queue so door check-ins work instantaneously without connectivity.
     */
    suspend fun recordLocalAttendance(
        eventId: String,
        dayId: String,
        guest: OfflineGuestEntity,
        present: Boolean
    ): PendingMutationEntity {
        val nowMs = System.currentTimeMillis()
        val nowIso = formatIsoUtc(nowMs)
        val mutation = PendingMutationEntity(
            clientMutationId = "mob-${UUID.randomUUID()}",
            eventId = eventId,
            dayId = dayId,
            participantId = guest.participantId,
            guestName = guest.name,
            guestEmail = guest.email,
            present = present,
            recordedAtIso = nowIso,
            recordedAtMs = nowMs,
            syncState = "PENDING",
            lastError = null
        )
        dao.deleteOlderPendingForParticipantDay(dayId, guest.participantId)
        dao.insertPendingMutation(mutation)
        dao.upsertAttendance(
            OfflineAttendanceEntity(
                eventId = eventId,
                dayId = dayId,
                participantId = guest.participantId,
                present = present,
                checkedInAtMs = if (present) nowMs else null,
                pendingSync = true
            )
        )
        return mutation
    }

    suspend fun matchAndCheckInQr(
        eventId: String,
        dayId: String,
        rawPayload: String
    ): QrMatchResult {
        val cleaned = rawPayload.trim()
        if (cleaned.isEmpty()) return QrMatchResult.NotFound(rawPayload)
        val guests = dao.getGuestsForEvent(eventId)
        val candidate = extractCandidateFromQr(cleaned)
        val match = guests.firstOrNull { g ->
            g.registrationId.equals(candidate, ignoreCase = true) ||
                g.email.equals(candidate, ignoreCase = true) ||
                g.participantId.equals(candidate, ignoreCase = true) ||
                g.registrationId.equals(cleaned, ignoreCase = true) ||
                g.email.equals(cleaned, ignoreCase = true)
        } ?: return QrMatchResult.NotFound(cleaned)

        val current = dao.getAttendance(dayId, match.participantId)
        if (current?.present == true) {
            return QrMatchResult.AlreadyPresent(match)
        }
        recordLocalAttendance(eventId, dayId, match, present = true)
        return QrMatchResult.CheckedIn(match, queued = true)
    }

    suspend fun uploadPendingForEvent(cookieHeader: String, eventId: String): BatchUploadSummary {
        val pending = dao.getPendingMutationsForEvent(eventId).filter { it.syncState == "PENDING" }
        if (pending.isEmpty()) return BatchUploadSummary()

        var applied = 0
        var alreadyPresent = 0
        var skipped = 0
        var failed = 0
        var lastErr: String? = null

        val chunks = pending.chunked(200)
        for (chunk in chunks) {
            val requests = chunk.map { m ->
                RemoteBatchMutationRequest(
                    clientMutationId = m.clientMutationId,
                    dayId = m.dayId,
                    participantId = m.participantId,
                    present = m.present,
                    recordedAtIso = m.recordedAtIso
                )
            }
            val result = AitbaarRemoteClient.uploadAttendanceBatch(cookieHeader, eventId, requests)
            result.onSuccess { outcomes ->
                val toDelete = mutableListOf<String>()
                for (o in outcomes) {
                    val original = chunk.find { it.clientMutationId == o.clientMutationId }
                    when (o.outcome) {
                        "applied" -> {
                            applied++
                            toDelete.add(o.clientMutationId)
                            if (original != null) {
                                dao.upsertAttendance(
                                    OfflineAttendanceEntity(
                                        eventId = original.eventId,
                                        dayId = original.dayId,
                                        participantId = original.participantId,
                                        present = original.present,
                                        checkedInAtMs = o.checkedInAtMs ?: if (original.present) original.recordedAtMs else null,
                                        pendingSync = false
                                    )
                                )
                            }
                        }
                        "already_present" -> {
                            alreadyPresent++
                            toDelete.add(o.clientMutationId)
                            if (original != null) {
                                dao.upsertAttendance(
                                    OfflineAttendanceEntity(
                                        eventId = original.eventId,
                                        dayId = original.dayId,
                                        participantId = original.participantId,
                                        present = true,
                                        checkedInAtMs = o.checkedInAtMs ?: original.recordedAtMs,
                                        pendingSync = false
                                    )
                                )
                            }
                        }
                        "skipped" -> {
                            skipped++
                            toDelete.add(o.clientMutationId)
                            if (original != null) {
                                dao.upsertAttendance(
                                    OfflineAttendanceEntity(
                                        eventId = original.eventId,
                                        dayId = original.dayId,
                                        participantId = original.participantId,
                                        present = false,
                                        checkedInAtMs = null,
                                        pendingSync = false
                                    )
                                )
                            }
                        }
                        else -> {
                            failed++
                            dao.updateMutationState(
                                o.clientMutationId,
                                "FAILED",
                                o.reason ?: "Server rejected this record."
                            )
                            lastErr = o.reason
                        }
                    }
                }
                if (toDelete.isNotEmpty()) dao.deletePendingMutations(toDelete)
            }.onFailure { err ->
                lastErr = err.message
                return BatchUploadSummary(
                    appliedCount = applied,
                    alreadyPresentCount = alreadyPresent,
                    skippedCount = skipped,
                    failedCount = chunk.size + failed,
                    errorMessage = lastErr
                )
            }
        }
        return BatchUploadSummary(
            uploadedEvents = 1,
            appliedCount = applied,
            alreadyPresentCount = alreadyPresent,
            skippedCount = skipped,
            failedCount = failed,
            errorMessage = lastErr
        )
    }

    suspend fun uploadAllPending(cookieHeader: String): BatchUploadSummary {
        val eventIds = dao.getEventIdsWithPendingUploads()
        if (eventIds.isEmpty()) return BatchUploadSummary()
        var totalEvents = 0
        var applied = 0
        var already = 0
        var skipped = 0
        var failed = 0
        var errMsg: String? = null
        for (eid in eventIds) {
            val s = uploadPendingForEvent(cookieHeader, eid)
            totalEvents += s.uploadedEvents
            applied += s.appliedCount
            already += s.alreadyPresentCount
            skipped += s.skippedCount
            failed += s.failedCount
            if (s.errorMessage != null) errMsg = s.errorMessage
        }
        return BatchUploadSummary(totalEvents, applied, already, skipped, failed, errMsg)
    }

    suspend fun retryFailedForEvent(eventId: String) {
        dao.retryFailedForEvent(eventId)
    }

    suspend fun clearFailedForEvent(eventId: String) {
        dao.clearFailedForEvent(eventId)
    }

    suspend fun clearAllCache() {
        dao.clearAllOfflineCache()
    }

    private fun extractCandidateFromQr(raw: String): String {
        // Support plain registration IDs, emails, JSON {"registrationId":...}/{"email":...}, or URLs with ?email=/reg=
        if (raw.startsWith("{") && raw.endsWith("}")) {
            runCatching {
                val obj = org.json.JSONObject(raw)
                obj.optString("registrationId").takeIf { it.isNotBlank() }?.let { return it }
                obj.optString("email").takeIf { it.isNotBlank() }?.let { return it }
                obj.optString("participantId").takeIf { it.isNotBlank() }?.let { return it }
            }
        }
        if (raw.startsWith("http://", true) || raw.startsWith("https://", true)) {
            runCatching {
                val uri = android.net.Uri.parse(raw)
                uri.getQueryParameter("reg")?.takeIf { it.isNotBlank() }?.let { return it }
                uri.getQueryParameter("registrationId")?.takeIf { it.isNotBlank() }?.let { return it }
                uri.getQueryParameter("email")?.takeIf { it.isNotBlank() }?.let { return it }
                uri.lastPathSegment?.takeIf { it.isNotBlank() }?.let { return it }
            }
        }
        return raw.trim()
    }

    private fun formatIsoUtc(millis: Long): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date(millis))
    }
}
