package digital.zeppelinlabs.aitbaar.data.remote

import digital.zeppelinlabs.aitbaar.data.repository.VerifiedCertificateInfo
import digital.zeppelinlabs.aitbaar.domain.AitbaarConfig
import digital.zeppelinlabs.aitbaar.domain.CertificateStatus
import digital.zeppelinlabs.aitbaar.domain.CertificateType
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

data class RemoteUser(
    val id: String,
    val name: String,
    val email: String,
    val role: String,
    val cookieHeader: String
)

sealed interface RemoteSignInResult {
    data class Authenticated(val user: RemoteUser) : RemoteSignInResult
    data class RequiresTwoFactor(val challengeCookie: String) : RemoteSignInResult
}

data class RemoteEventSummary(
    val id: String,
    val name: String,
    val slug: String,
    val dateIso: String,
    val location: String?,
    val status: String,
    val attendanceStatus: String,
    val attendanceToken: String,
    val certificateCode: String,
    val registrationsCount: Int,
    val presentCount: Int,
    val certificatesCount: Int,
    val daysCount: Int
)

data class RemoteEventDayDetail(
    val id: String,
    val dayNumber: Int,
    val label: String?,
    val dateIso: String,
    val startTime: String?,
    val endTime: String?,
    val attendanceStatus: String,
    val presentCount: Int
)

data class RemoteEventDetail(
    val id: String,
    val name: String,
    val slug: String,
    val description: String?,
    val dateIso: String,
    val startTime: String?,
    val endTime: String?,
    val location: String?,
    val status: String,
    val attendanceStatus: String,
    val attendanceToken: String,
    val checkInMode: String,
    val certificateCode: String,
    val certificateEnabled: Boolean,
    val hasDayTemplate: Boolean,
    val completionEnabled: Boolean,
    val hasCompletionTemplate: Boolean,
    val registered: Int,
    val pending: Int,
    val waitlist: Int,
    val present: Int,
    val absent: Int,
    val attendanceRate: Double,
    val attendedAllDays: Int,
    val eligible: Int,
    val certificates: Int,
    val dayCertificates: Int,
    val completionCertificates: Int,
    val days: List<RemoteEventDayDetail>
)

data class RemoteRosterDay(
    val id: String,
    val dayNumber: Int,
    val label: String?,
    val dateIso: String,
    val startTime: String?,
    val endTime: String?,
    val attendanceStatus: String
)

data class RemoteRosterGuest(
    val participantId: String,
    val registrationId: String,
    val name: String,
    val email: String,
    val phone: String?,
    val organization: String?,
    val role: String?,
    val ticketName: String
)

data class RemoteRosterAttendance(
    val participantId: String,
    val dayId: String,
    val checkedInAtMs: Long
)

data class RemoteRosterSnapshot(
    val id: String,
    val name: String,
    val slug: String,
    val dateIso: String,
    val location: String?,
    val status: String,
    val attendanceStatus: String,
    val checkInMode: String,
    val days: List<RemoteRosterDay>,
    val guests: List<RemoteRosterGuest>,
    val attendances: List<RemoteRosterAttendance>,
    val serverTimeMs: Long
)

data class RemoteBatchMutationRequest(
    val clientMutationId: String,
    val dayId: String,
    val participantId: String,
    val present: Boolean,
    val recordedAtIso: String
)

data class RemoteBatchMutationOutcome(
    val clientMutationId: String,
    val outcome: String, // applied | already_present | skipped | rejected
    val dayId: String,
    val participantId: String,
    val present: Boolean,
    val checkedInAtMs: Long?,
    val reason: String?
)

object AitbaarRemoteClient {
    private const val CONNECT_TIMEOUT_MS = 8_000
    private const val READ_TIMEOUT_MS = 12_000

    sealed interface RemoteVerifyResult {
        data class Found(val info: VerifiedCertificateInfo) : RemoteVerifyResult
        data object NotFound : RemoteVerifyResult
        data class Error(val message: String) : RemoteVerifyResult
    }

    // ───────────── Better Auth ─────────────

    suspend fun signIn(email: String, password: String): Result<RemoteSignInResult> = withContext(Dispatchers.IO) {
        val payload = JSONObject()
            .put("email", email.trim().lowercase(Locale.US))
            .put("password", password)
            .toString()
        performAuthRequest(AitbaarConfig.authSignInUrl(), payload)
    }

    suspend fun signUp(name: String, email: String, password: String): Result<RemoteUser> = withContext(Dispatchers.IO) {
        val payload = JSONObject()
            .put("name", name.trim())
            .put("email", email.trim().lowercase(Locale.US))
            .put("password", password)
            .toString()
        performAuthRequest(AitbaarConfig.authSignUpUrl(), payload).mapCatching {
            (it as? RemoteSignInResult.Authenticated)?.user
                ?: throw IllegalStateException("Unexpected response from server.")
        }
    }

    suspend fun verifyTwoFactor(
        code: String,
        backupCode: Boolean,
        challengeCookie: String
    ): Result<RemoteUser> = withContext(Dispatchers.IO) {
        val payload = JSONObject().put("code", code.trim()).toString()
        performAuthRequest(
            AitbaarConfig.authTwoFactorVerifyUrl(backupCode),
            payload,
            challengeCookie
        ).mapCatching {
            (it as? RemoteSignInResult.Authenticated)?.user
                ?: throw IllegalStateException("Two-factor verification did not complete sign-in.")
        }
    }

    suspend fun signOut(cookieHeader: String?): Unit = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        runCatching {
            conn = (URL(AitbaarConfig.authSignOutUrl()).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                doOutput = true
                setRequestProperty("Origin", AitbaarConfig.BASE_URL)
                setRequestProperty("Content-Type", "application/json")
                if (!cookieHeader.isNullOrBlank()) setRequestProperty("Cookie", cookieHeader)
            }
            OutputStreamWriter(conn!!.outputStream, Charsets.UTF_8).use { it.write("{}") }
            conn!!.responseCode
        }
        conn?.disconnect()
    }

    private fun performAuthRequest(
        endpoint: String,
        jsonBody: String,
        cookieHeader: String? = null
    ): Result<RemoteSignInResult> {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                doOutput = true
                instanceFollowRedirects = false
                setRequestProperty("Origin", AitbaarConfig.BASE_URL)
                setRequestProperty("Referer", "${AitbaarConfig.BASE_URL}/auth/login")
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Accept", "application/json")
                if (!cookieHeader.isNullOrBlank()) setRequestProperty("Cookie", cookieHeader)
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(jsonBody) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
            val json = runCatching { JSONObject(body) }.getOrNull()

            if (code !in 200..299) {
                val msg = when (json?.optString("code")) {
                    "EMAIL_NOT_VERIFIED" -> "Confirm your email first. A verification link has been sent."
                    "TOO_MANY_REQUESTS" -> "Too many sign-in attempts. Wait a few minutes and try again."
                    else -> json?.optString("message")?.takeIf { it.isNotBlank() }
                    ?: json?.optString("error")?.takeIf { it.isNotBlank() }
                    ?: "Authentication failed (HTTP $code)."
                }
                return Result.failure(IllegalStateException(msg))
            }

            val cookiePairs = conn.headerFields
                .filterKeys { it != null && it.equals("Set-Cookie", ignoreCase = true) }
                .values
                .flatten()
                .map { it.substringBefore(";").trim() }
                .filter { it.substringAfter("=", "").isNotBlank() }
            val mergedCookie = cookiePairs.joinToString("; ").takeIf { it.isNotBlank() }

            if (json?.optBoolean("twoFactorRedirect") == true) {
                val challengeCookie = mergedCookie
                    ?: return Result.failure(IllegalStateException("Two-factor challenge did not include a session cookie. Please try again."))
                return Result.success(RemoteSignInResult.RequiresTwoFactor(challengeCookie))
            }

            val userObj = json?.optJSONObject("user")
                ?: return Result.failure(IllegalStateException("Unexpected response from server."))
            val sessionCookie = mergedCookie
                ?: return Result.failure(IllegalStateException("The server did not return a sign-in session. Please try again."))
            val user = RemoteUser(
                id = userObj.getString("id"),
                name = userObj.optString("name", "Organizer"),
                email = userObj.optString("email", ""),
                role = userObj.optString("role", "HOST").uppercase(Locale.US),
                cookieHeader = sessionCookie
            )
            Result.success(RemoteSignInResult.Authenticated(user))
        } catch (e: Exception) {
            Result.failure(IllegalStateException("Could not reach ${AitbaarConfig.BASE_URL}: ${e.message}"))
        } finally {
            conn?.disconnect()
        }
    }

    // ───────────── Events API (Authenticated) ─────────────

    suspend fun fetchEvents(cookieHeader: String): Result<List<RemoteEventSummary>> = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(AitbaarConfig.eventsApiUrl()).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                setRequestProperty("Accept", "application/json")
                setRequestProperty("Cookie", cookieHeader)
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
            val json = runCatching { JSONObject(body) }.getOrNull()
            if (code !in 200..299) {
                val msg = json?.optString("error")?.takeIf { it.isNotBlank() }
                    ?: if (code == 401) "Session expired. Please sign in again." else "Could not load events (HTTP $code)."
                return@withContext Result.failure(IllegalStateException(msg))
            }
            val arr = json?.optJSONArray("events") ?: JSONArray()
            val list = mutableListOf<RemoteEventSummary>()
            for (i in 0 until arr.length()) {
                val e = arr.getJSONObject(i)
                val countObj = e.optJSONObject("_count")
                list.add(
                    RemoteEventSummary(
                        id = e.getString("id"),
                        name = e.optString("name", "Untitled Event"),
                        slug = e.optString("slug", ""),
                        dateIso = e.optString("date", "").take(10),
                        location = if (e.isNull("location")) null else e.optString("location").takeIf { it.isNotBlank() },
                        status = e.optString("status", "DRAFT"),
                        attendanceStatus = e.optString("attendanceStatus", "CLOSED"),
                        attendanceToken = e.optString("attendanceToken", ""),
                        certificateCode = e.optString("certificateCode", "EVT"),
                        registrationsCount = countObj?.optInt("registrations", 0) ?: 0,
                        presentCount = e.optInt("present", 0),
                        certificatesCount = countObj?.optInt("certificates", 0) ?: 0,
                        daysCount = countObj?.optInt("days", 1) ?: 1
                    )
                )
            }
            Result.success(list)
        } catch (e: Exception) {
            Result.failure(IllegalStateException(e.message ?: "Failed to sync events."))
        } finally {
            conn?.disconnect()
        }
    }

    suspend fun fetchEventDetail(cookieHeader: String, eventId: String): Result<RemoteEventDetail> = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(AitbaarConfig.eventDetailApiUrl(eventId)).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                setRequestProperty("Accept", "application/json")
                setRequestProperty("Cookie", cookieHeader)
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
            val json = runCatching { JSONObject(body) }.getOrNull()
            if (code !in 200..299 || json == null) {
                val msg = json?.optString("error")?.takeIf { it.isNotBlank() }
                    ?: if (code == 401) "Session expired. Please sign in again." else "Could not load event details (HTTP $code)."
                return@withContext Result.failure(IllegalStateException(msg))
            }

            val e = json.getJSONObject("event")
            val s = json.optJSONObject("stats") ?: JSONObject()
            val perDayArr = s.optJSONArray("perDay") ?: JSONArray()
            val presentByDay = mutableMapOf<String, Int>()
            for (i in 0 until perDayArr.length()) {
                val pd = perDayArr.getJSONObject(i)
                presentByDay[pd.optString("dayId")] = pd.optInt("present", 0)
            }

            val daysArr = e.optJSONArray("days") ?: JSONArray()
            val days = mutableListOf<RemoteEventDayDetail>()
            for (i in 0 until daysArr.length()) {
                val d = daysArr.getJSONObject(i)
                val dayId = d.getString("id")
                days.add(
                    RemoteEventDayDetail(
                        id = dayId,
                        dayNumber = d.optInt("dayNumber", i + 1),
                        label = if (d.isNull("label")) null else d.optString("label").takeIf { it.isNotBlank() },
                        dateIso = d.optString("date", "").take(10),
                        startTime = if (d.isNull("startTime")) null else d.optString("startTime").takeIf { it.isNotBlank() },
                        endTime = if (d.isNull("endTime")) null else d.optString("endTime").takeIf { it.isNotBlank() },
                        attendanceStatus = d.optString("attendanceStatus", "CLOSED"),
                        presentCount = presentByDay[dayId] ?: 0
                    )
                )
            }

            Result.success(
                RemoteEventDetail(
                    id = e.getString("id"),
                    name = e.optString("name", "Event"),
                    slug = e.optString("slug", ""),
                    description = if (e.isNull("description")) null else e.optString("description").takeIf { it.isNotBlank() },
                    dateIso = e.optString("date", "").take(10),
                    startTime = if (e.isNull("startTime")) null else e.optString("startTime").takeIf { it.isNotBlank() },
                    endTime = if (e.isNull("endTime")) null else e.optString("endTime").takeIf { it.isNotBlank() },
                    location = if (e.isNull("location")) null else e.optString("location").takeIf { it.isNotBlank() },
                    status = e.optString("status", "DRAFT"),
                    attendanceStatus = e.optString("attendanceStatus", "CLOSED"),
                    attendanceToken = e.optString("attendanceToken", ""),
                    checkInMode = e.optString("checkInMode", "EVENT_LINK"),
                    certificateCode = e.optString("certificateCode", "EVT"),
                    certificateEnabled = e.optBoolean("certificateEnabled", false),
                    hasDayTemplate = !e.isNull("certificateTemplateId") && e.optString("certificateTemplateId").isNotBlank(),
                    completionEnabled = e.optBoolean("completionEnabled", false),
                    hasCompletionTemplate = !e.isNull("completionTemplateId") && e.optString("completionTemplateId").isNotBlank(),
                    registered = s.optInt("registered", 0),
                    pending = s.optInt("pending", 0),
                    waitlist = s.optInt("waitlist", 0),
                    present = s.optInt("present", 0),
                    absent = s.optInt("absent", 0),
                    attendanceRate = s.optDouble("attendanceRate", 0.0),
                    attendedAllDays = s.optInt("attendedAllDays", 0),
                    eligible = s.optInt("eligible", 0),
                    certificates = s.optInt("certificates", 0),
                    dayCertificates = s.optInt("dayCertificates", 0),
                    completionCertificates = s.optInt("completionCertificates", 0),
                    days = days
                )
            )
        } catch (ex: Exception) {
            Result.failure(IllegalStateException(ex.message ?: "Failed to load event details."))
        } finally {
            conn?.disconnect()
        }
    }

    suspend fun createEvent(
        cookieHeader: String,
        name: String,
        location: String?,
        description: String?,
        dateIso: String,
        startTime: String?,
        endTime: String?,
        certificateCode: String?
    ): Result<String> = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            val payload = JSONObject().apply {
                put("name", name.trim())
                if (!location.isNullOrBlank()) put("location", location.trim())
                if (!description.isNullOrBlank()) put("description", description.trim())
                put("date", dateIso.trim())
                if (!startTime.isNullOrBlank()) put("startTime", startTime.trim())
                if (!endTime.isNullOrBlank()) put("endTime", endTime.trim())
                if (!certificateCode.isNullOrBlank()) put("certificateCode", certificateCode.trim().uppercase(Locale.US))
            }.toString()

            conn = (URL(AitbaarConfig.eventsApiUrl()).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                doOutput = true
                setRequestProperty("Origin", AitbaarConfig.BASE_URL)
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Accept", "application/json")
                setRequestProperty("Cookie", cookieHeader)
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(payload) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
            val json = runCatching { JSONObject(body) }.getOrNull()
            if (code in 200..299) {
                Result.success(json?.optString("id").orEmpty())
            } else {
                Result.failure(IllegalStateException(json?.optString("error")?.takeIf { it.isNotBlank() } ?: "Could not create event (HTTP $code)."))
            }
        } catch (e: Exception) {
            Result.failure(IllegalStateException(e.message ?: "Failed to create event."))
        } finally {
            conn?.disconnect()
        }
    }

    suspend fun toggleRemoteAttendance(cookieHeader: String, eventId: String, open: Boolean): Result<Unit> = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(AitbaarConfig.eventAttendanceApiUrl(eventId, open)).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                doOutput = true
                setRequestProperty("Origin", AitbaarConfig.BASE_URL)
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Cookie", cookieHeader)
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write("{}") }
            val code = conn.responseCode
            if (code in 200..299) Result.success(Unit)
            else {
                val body = conn.errorStream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
                val msg = runCatching { JSONObject(body).optString("error") }.getOrNull()?.takeIf { it.isNotBlank() }
                    ?: "Failed to update attendance (HTTP $code)."
                Result.failure(IllegalStateException(msg))
            }
        } catch (e: Exception) {
            Result.failure(IllegalStateException(e.message ?: "Network error."))
        } finally {
            conn?.disconnect()
        }
    }

    // ───────────── Offline Roster Sync & Batch Upload APIs ─────────────

    suspend fun fetchEventRoster(cookieHeader: String, eventId: String): Result<RemoteRosterSnapshot> = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(AitbaarConfig.eventSyncRosterUrl(eventId)).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                setRequestProperty("Origin", AitbaarConfig.BASE_URL)
                setRequestProperty("Accept", "application/json")
                setRequestProperty("Cookie", cookieHeader)
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
            val json = runCatching { JSONObject(body) }.getOrNull()
            if (code !in 200..299 || json == null) {
                val msg = json?.optString("error")?.takeIf { it.isNotBlank() }
                    ?: if (code == 401) "Session expired. Please sign in again." else "Could not download roster (HTTP $code)."
                return@withContext Result.failure(IllegalStateException(msg))
            }

            val eventObj = json.getJSONObject("event")
            val daysArr = json.optJSONArray("scheduleDays") ?: JSONArray()
            val days = mutableListOf<RemoteRosterDay>()
            for (i in 0 until daysArr.length()) {
                val d = daysArr.getJSONObject(i)
                days.add(
                    RemoteRosterDay(
                        id = d.getString("id"),
                        dayNumber = d.optInt("dayNumber", i + 1),
                        label = if (d.isNull("label")) null else d.optString("label").takeIf { it.isNotBlank() },
                        dateIso = d.optString("date", "").take(10),
                        startTime = if (d.isNull("startTime")) null else d.optString("startTime").takeIf { it.isNotBlank() },
                        endTime = if (d.isNull("endTime")) null else d.optString("endTime").takeIf { it.isNotBlank() },
                        attendanceStatus = d.optString("attendanceStatus", "CLOSED")
                    )
                )
            }

            val guestsArr = json.optJSONArray("confirmedGoingGuests") ?: json.optJSONArray("registrations") ?: JSONArray()
            val guests = mutableListOf<RemoteRosterGuest>()
            for (i in 0 until guestsArr.length()) {
                val g = guestsArr.getJSONObject(i)
                val p = g.getJSONObject("participant")
                val ticketObj = g.optJSONObject("ticket")
                guests.add(
                    RemoteRosterGuest(
                        participantId = g.optString("participantId", p.getString("id")),
                        registrationId = g.optString("registrationId", ""),
                        name = p.optString("name", "Guest"),
                        email = p.optString("email", ""),
                        phone = if (p.isNull("phone")) null else p.optString("phone").takeIf { it.isNotBlank() },
                        organization = if (p.isNull("organization")) null else p.optString("organization").takeIf { it.isNotBlank() },
                        role = if (p.isNull("role")) null else p.optString("role").takeIf { it.isNotBlank() },
                        ticketName = ticketObj?.optString("name", "General")?.takeIf { it.isNotBlank() } ?: "General"
                    )
                )
            }

            val attArr = json.optJSONArray("attendanceRecords") ?: JSONArray()
            val attendances = mutableListOf<RemoteRosterAttendance>()
            for (i in 0 until attArr.length()) {
                val a = attArr.getJSONObject(i)
                if (!a.optBoolean("present", true)) continue
                attendances.add(
                    RemoteRosterAttendance(
                        participantId = a.getString("participantId"),
                        dayId = a.getString("dayId"),
                        checkedInAtMs = parseIsoDateMillis(a.optString("checkedInAt")) ?: System.currentTimeMillis()
                    )
                )
            }

            Result.success(
                RemoteRosterSnapshot(
                    id = eventObj.getString("id"),
                    name = eventObj.optString("name", "Event"),
                    slug = eventObj.optString("slug", ""),
                    dateIso = eventObj.optString("date", "").take(10),
                    location = if (eventObj.isNull("location")) null else eventObj.optString("location").takeIf { it.isNotBlank() },
                    status = eventObj.optString("status", "DRAFT"),
                    attendanceStatus = eventObj.optString("attendanceStatus", "CLOSED"),
                    checkInMode = eventObj.optString("checkInMode", "EVENT_LINK"),
                    days = days,
                    guests = guests,
                    attendances = attendances,
                    serverTimeMs = parseIsoDateMillis(json.optString("serverTime")) ?: System.currentTimeMillis()
                )
            )
        } catch (e: Exception) {
            Result.failure(IllegalStateException(e.message ?: "Could not download event roster."))
        } finally {
            conn?.disconnect()
        }
    }

    suspend fun uploadAttendanceBatch(
        cookieHeader: String,
        eventId: String,
        mutations: List<RemoteBatchMutationRequest>
    ): Result<List<RemoteBatchMutationOutcome>> = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            val arr = JSONArray()
            for (m in mutations) {
                arr.put(
                    JSONObject()
                        .put("clientMutationId", m.clientMutationId)
                        .put("dayId", m.dayId)
                        .put("participantId", m.participantId)
                        .put("present", m.present)
                        .put("recordedAt", m.recordedAtIso)
                )
            }
            val payload = JSONObject().put("mutations", arr).toString()

            conn = (URL(AitbaarConfig.eventAttendanceBatchUrl(eventId)).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                doOutput = true
                setRequestProperty("Origin", AitbaarConfig.BASE_URL)
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Accept", "application/json")
                setRequestProperty("Cookie", cookieHeader)
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(payload) }

            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
            val json = runCatching { JSONObject(body) }.getOrNull()
            if (code !in 200..299 || json == null) {
                val msg = json?.optString("error")?.takeIf { it.isNotBlank() }
                    ?: if (code == 401) "Session expired. Sign in again to upload check-ins." else "Upload failed (HTTP $code)."
                return@withContext Result.failure(IllegalStateException(msg))
            }

            val resArr = json.optJSONArray("results") ?: json.optJSONArray("outcomes") ?: JSONArray()
            val outcomes = mutableListOf<RemoteBatchMutationOutcome>()
            for (i in 0 until resArr.length()) {
                val item = resArr.getJSONObject(i)
                outcomes.add(
                    RemoteBatchMutationOutcome(
                        clientMutationId = item.getString("clientMutationId"),
                        outcome = item.optString("outcome", "rejected"),
                        dayId = item.optString("dayId", ""),
                        participantId = item.optString("participantId", ""),
                        present = item.optBoolean("present", false),
                        checkedInAtMs = if (item.isNull("checkedInAt")) null else parseIsoDateMillis(item.optString("checkedInAt")),
                        reason = if (item.isNull("reason")) null else item.optString("reason").takeIf { it.isNotBlank() }
                    )
                )
            }
            Result.success(outcomes)
        } catch (e: Exception) {
            Result.failure(IllegalStateException(e.message ?: "Network error while uploading check-ins."))
        } finally {
            conn?.disconnect()
        }
    }

    // ───────────── Public Verify & Attendance APIs ─────────────

    suspend fun verifyCertificate(certificateId: String): RemoteVerifyResult = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            val url = URL(AitbaarConfig.verifyApiUrl(certificateId))
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                setRequestProperty("Accept", "application/json")
            }
            val code = conn.responseCode
            if (code == HttpURLConnection.HTTP_NOT_FOUND) return@withContext RemoteVerifyResult.NotFound
            if (code !in 200..299) {
                val errBody = conn.errorStream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
                val msg = runCatching { JSONObject(errBody).optString("error") }.getOrNull()
                    ?.takeIf { it.isNotBlank() } ?: "Server returned HTTP $code"
                return@withContext RemoteVerifyResult.Error(msg)
            }
            val body = conn.inputStream.bufferedReader().use(BufferedReader::readText)
            val json = JSONObject(body)
            val statusStr = json.optString("status", "GENERATED")
            val typeStr = json.optString("certificateType", "PARTICIPATION")
            val issuedAtMs = parseIsoDateMillis(json.optString("issuedAt")) ?: System.currentTimeMillis()
            val revokedAtMs = if (json.isNull("revokedAt")) null else parseIsoDateMillis(json.optString("revokedAt"))
            val dayDateRaw = if (json.isNull("dayDate")) null else json.optString("dayDate").take(10)

            RemoteVerifyResult.Found(
                VerifiedCertificateInfo(
                    certificateId = json.getString("certificateId"),
                    status = runCatching { CertificateStatus.valueOf(statusStr) }.getOrDefault(CertificateStatus.GENERATED),
                    participantName = json.optString("participantName", "Participant"),
                    eventName = json.optString("eventName", "Event"),
                    certificateType = runCatching { CertificateType.valueOf(typeStr) }.getOrDefault(CertificateType.PARTICIPATION),
                    issuedAt = issuedAtMs,
                    revokedAt = revokedAtMs,
                    dayNumber = if (json.isNull("dayNumber")) null else json.optInt("dayNumber"),
                    dayLabel = if (json.isNull("dayLabel")) null else json.optString("dayLabel").takeIf { it.isNotBlank() },
                    dayDateIso = dayDateRaw,
                    daysAttended = if (json.isNull("daysAttended")) null else json.optInt("daysAttended"),
                    totalDays = json.optInt("totalDays", 1),
                    fromLiveServer = true
                )
            )
        } catch (e: Exception) {
            RemoteVerifyResult.Error(e.message ?: "Unable to reach server.")
        } finally {
            conn?.disconnect()
        }
    }

    suspend fun markAttendance(token: String, email: String): Result<String> = withContext(Dispatchers.IO) {
        var conn: HttpURLConnection? = null
        try {
            val url = URL(AitbaarConfig.attendanceApiUrl(token))
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                doOutput = true
                setRequestProperty("Origin", AitbaarConfig.BASE_URL)
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Accept", "application/json")
            }
            val payload = JSONObject().put("email", email.trim().lowercase(Locale.US)).toString()
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(payload) }

            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
            val json = runCatching { JSONObject(body) }.getOrNull()

            if (code in 200..299) {
                Result.success(json?.optString("message")?.takeIf { it.isNotBlank() } ?: "Attendance marked successfully.")
            } else {
                val errMsg = json?.optString("error")?.takeIf { it.isNotBlank() }
                    ?: json?.optString("message")?.takeIf { it.isNotBlank() }
                    ?: "Check-in failed (HTTP $code)."
                Result.failure(IllegalStateException(errMsg))
            }
        } catch (e: Exception) {
            Result.failure(IllegalStateException(e.message ?: "Could not connect to Aitbaar server."))
        } finally {
            conn?.disconnect()
        }
    }

    private fun parseIsoDateMillis(raw: String?): Long? {
        if (raw.isNullOrBlank()) return null
        val patterns = listOf(
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            "yyyy-MM-dd'T'HH:mm:ss'Z'",
            "yyyy-MM-dd"
        )
        for (p in patterns) {
            runCatching {
                val sdf = SimpleDateFormat(p, Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
                return sdf.parse(raw)?.time
            }
        }
        return null
    }
}
