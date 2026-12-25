package digital.zeppelinlabs.aitbaar.ui

import android.app.Application
import android.content.Context
import android.graphics.Bitmap
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import digital.zeppelinlabs.aitbaar.AitbaarApplication
import digital.zeppelinlabs.aitbaar.data.local.*
import digital.zeppelinlabs.aitbaar.data.repository.AitbaarRepository
import digital.zeppelinlabs.aitbaar.data.repository.AitbaarSnapshot
import digital.zeppelinlabs.aitbaar.data.repository.VerifiedCertificateInfo
import digital.zeppelinlabs.aitbaar.domain.*
import digital.zeppelinlabs.aitbaar.util.CertificateRenderer
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

import digital.zeppelinlabs.aitbaar.data.remote.AitbaarRemoteClient
import digital.zeppelinlabs.aitbaar.data.remote.RemoteEventDetail
import digital.zeppelinlabs.aitbaar.data.remote.RemoteEventSummary
import digital.zeppelinlabs.aitbaar.data.remote.RemoteSignInResult
import digital.zeppelinlabs.aitbaar.data.remote.RemoteUser
import digital.zeppelinlabs.aitbaar.data.repository.OfflineSyncRepository
import digital.zeppelinlabs.aitbaar.data.repository.QrMatchResult
import digital.zeppelinlabs.aitbaar.util.ConnectivityObserver

data class MainUiState(
    val initialized: Boolean = false,
    val snapshot: AitbaarSnapshot = AitbaarSnapshot(),
    val activeUserId: String? = null,
    val isLiveSession: Boolean = false,
    val liveAuthCookie: String? = null,
    val liveUserName: String? = null,
    val liveUserEmail: String? = null,
    val liveUserRole: String? = null,
    val liveEvents: List<RemoteEventSummary> = emptyList(),
    val offlineEvents: List<OfflineEventEntity> = emptyList(),
    val allPendingMutations: List<PendingMutationEntity> = emptyList(),
    val isOnline: Boolean = true,
    val syncingEventId: String? = null,
    val isUploadingQueue: Boolean = false,
    val liveSyncLoading: Boolean = false,
    val authTwoFactorPending: Boolean = false,
    val eventDetails: Map<String, RemoteEventDetail> = emptyMap(),
    val loadingEventDetailId: String? = null,
    val participantEmail: String? = null,
    val pendingOtpEmail: String? = null,
    val pendingOtpCode: String? = null,
    val snackbarMessage: String? = null
) {
    val activeUser: UserEntity?
        get() = if (isLiveSession && activeUserId != null) {
            UserEntity(
                id = activeUserId,
                name = liveUserName ?: "Organizer",
                email = liveUserEmail.orEmpty(),
                passwordHash = "",
                role = liveUserRole ?: "HOST"
            )
        } else {
            null
        }
    val isAdmin: Boolean get() = activeUser?.role == "ADMIN"
    val isHost: Boolean get() = activeUser?.role == "HOST"
    val pendingUploadCount: Int get() = allPendingMutations.count { it.syncState == "PENDING" }
    val failedUploadCount: Int get() = allPendingMutations.count { it.syncState == "FAILED" }
    val activeParticipant: ParticipantEntity?
        get() = participantEmail?.let { em -> snapshot.participants.find { it.email.equals(em, ignoreCase = true) } }
}

class AitbaarViewModel(application: Application) : AndroidViewModel(application) {
    private val app = application as AitbaarApplication
    val repository: AitbaarRepository = app.repository
    private val offlineRepo: OfflineSyncRepository = app.offlineSyncRepository
    private val connectivityObserver: ConnectivityObserver = app.connectivityObserver

    private val _pendingOtpEmail = MutableStateFlow<String?>(null)
    private val _pendingOtpCode = MutableStateFlow<String?>(null)
    private val _snackbar = MutableStateFlow<String?>(null)
    private val _initialized = MutableStateFlow(false)
    private val _liveEvents = MutableStateFlow<List<RemoteEventSummary>>(emptyList())
    private val _liveSyncLoading = MutableStateFlow(false)
    private val _syncingEventId = MutableStateFlow<String?>(null)
    private val _isUploadingQueue = MutableStateFlow(false)
    private val _isOnline = MutableStateFlow(true)
    private val _authTwoFactorPending = MutableStateFlow(false)
    private val _eventDetails = MutableStateFlow<Map<String, RemoteEventDetail>>(emptyMap())
    private val _loadingEventDetailId = MutableStateFlow<String?>(null)
    private var pendingTwoFactorCookie: String? = null

    private val liveSessionFlow = combine(
        repository.sessionStore.isLiveSession,
        repository.sessionStore.authCookie,
        repository.sessionStore.liveUserName,
        repository.sessionStore.liveUserEmail,
        repository.sessionStore.liveUserRole
    ) { isLive, cookie, name, email, role ->
        listOf(isLive, cookie, name, email, role)
    }

    private val offlineStateFlow = combine(
        offlineRepo.offlineEvents,
        offlineRepo.allPendingMutations,
        _isOnline,
        _syncingEventId,
        _isUploadingQueue
    ) { events, pending, online, syncingId, uploading ->
        listOf(events, pending, online, syncingId, uploading)
    }

    val uiState: StateFlow<MainUiState> = combine(
        repository.snapshot,
        repository.sessionStore.activeUserId,
        repository.sessionStore.participantEmail,
        liveSessionFlow,
        combine(
            _pendingOtpEmail,
            _pendingOtpCode,
            _liveEvents,
            _liveSyncLoading,
            _authTwoFactorPending
        ) { oe, oc, le, ls, twoFactor ->
            listOf(oe, oc, le, ls, twoFactor)
        }
    ) { snap, uid, pEmail, live, extra ->
        @Suppress("UNCHECKED_CAST")
        MainUiState(
            initialized = _initialized.value,
            snapshot = snap,
            activeUserId = uid,
            isLiveSession = live[0] as Boolean,
            liveAuthCookie = live[1] as String?,
            liveUserName = live[2] as String?,
            liveUserEmail = live[3] as String?,
            liveUserRole = live[4] as String?,
            liveEvents = extra[2] as List<RemoteEventSummary>,
            liveSyncLoading = extra[3] as Boolean,
            authTwoFactorPending = extra[4] as Boolean,
            participantEmail = pEmail,
            pendingOtpEmail = extra[0] as String?,
            pendingOtpCode = extra[1] as String?,
            snackbarMessage = _snackbar.value
        )
    }.combine(offlineStateFlow) { state, off ->
        @Suppress("UNCHECKED_CAST")
        state.copy(
            offlineEvents = off[0] as List<OfflineEventEntity>,
            allPendingMutations = off[1] as List<PendingMutationEntity>,
            isOnline = off[2] as Boolean,
            syncingEventId = off[3] as String?,
            isUploadingQueue = off[4] as Boolean
        )
    }.combine(_snackbar) { state, msg ->
        state.copy(snackbarMessage = msg)
    }.combine(_initialized) { state, init ->
        state.copy(initialized = init)
    }.combine(_eventDetails) { state, details ->
        state.copy(eventDetails = details)
    }.combine(_loadingEventDetailId) { state, loadingId ->
        state.copy(loadingEventDetailId = loadingId)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), MainUiState())

    init {
        viewModelScope.launch {
            repository.ensureSeeded()
            _initialized.value = true
            val cookie = repository.sessionStore.authCookie.firstOrNull()
            val isLive = repository.sessionStore.isLiveSession.firstOrNull() ?: false
            if (isLive && !cookie.isNullOrBlank()) {
                refreshLiveEvents(cookie)
            }
        }
        // Observe connectivity and auto-flush queued offline check-ins whenever back online
        viewModelScope.launch {
            var previouslyOnline = false
            connectivityObserver.isOnline.collect { online ->
                _isOnline.value = online
                if (online && !previouslyOnline) {
                    val cookie = repository.sessionStore.authCookie.firstOrNull()
                    val isLive = repository.sessionStore.isLiveSession.firstOrNull() ?: false
                    if (isLive && !cookie.isNullOrBlank()) {
                        uploadAllPendingInternal(cookie, silentIfEmpty = true)
                    }
                }
                previouslyOnline = online
            }
        }
    }

    fun showMessage(message: String) {
        _snackbar.value = message
    }

    fun consumeMessage() {
        _snackbar.value = null
    }

    // ───────────── Offline Roster & Sync Queue ─────────────

    fun observeOfflineDays(eventId: String): Flow<List<OfflineEventDayEntity>> =
        offlineRepo.observeDaysForEvent(eventId)

    fun observeOfflineGuests(eventId: String): Flow<List<OfflineGuestEntity>> =
        offlineRepo.observeGuestsForEvent(eventId)

    fun observeOfflineAttendance(eventId: String): Flow<List<OfflineAttendanceEntity>> =
        offlineRepo.observeAttendanceForEvent(eventId)

    fun observePendingForEvent(eventId: String): Flow<List<PendingMutationEntity>> =
        offlineRepo.observePendingForEvent(eventId)

    fun downloadEventRoster(eventId: String) {
        val cookie = uiState.value.liveAuthCookie
        if (cookie.isNullOrBlank()) {
            showMessage("Sign in while online to download this roster.")
            return
        }
        viewModelScope.launch {
            _syncingEventId.value = eventId
            // Flush any queued changes before refreshing so the snapshot is completely up to date
            if (_isOnline.value) {
                offlineRepo.uploadPendingForEvent(cookie, eventId)
            }
            offlineRepo.downloadEventRoster(cookie, eventId)
                .onSuccess { count ->
                    showMessage("Downloaded $count confirmed guest(s) for offline check-in.")
                }
                .onFailure { err ->
                    showMessage(err.message ?: "Could not download event roster.")
                }
            _syncingEventId.value = null
        }
    }

    fun toggleOfflineGuestAttendance(
        eventId: String,
        dayId: String,
        guest: OfflineGuestEntity,
        present: Boolean
    ) {
        viewModelScope.launch {
            offlineRepo.recordLocalAttendance(eventId, dayId, guest, present)
            val cookie = uiState.value.liveAuthCookie
            if (_isOnline.value && !cookie.isNullOrBlank()) {
                uploadAllPendingInternal(cookie, silentIfEmpty = true)
            }
        }
    }

    fun scanQrCheckIn(
        eventId: String,
        dayId: String,
        rawPayload: String,
        onResult: (QrMatchResult) -> Unit
    ) {
        viewModelScope.launch {
            val result = offlineRepo.matchAndCheckInQr(eventId, dayId, rawPayload)
            onResult(result)
            if (result is QrMatchResult.CheckedIn) {
                val cookie = uiState.value.liveAuthCookie
                if (_isOnline.value && !cookie.isNullOrBlank()) {
                    uploadAllPendingInternal(cookie, silentIfEmpty = true)
                }
            }
        }
    }

    fun uploadPending(eventId: String? = null) {
        val cookie = uiState.value.liveAuthCookie
        if (cookie.isNullOrBlank()) {
            showMessage("Sign in to upload queued check-ins.")
            return
        }
        viewModelScope.launch {
            if (_isUploadingQueue.value) return@launch
            _isUploadingQueue.value = true
            val summary = if (eventId != null) {
                offlineRepo.uploadPendingForEvent(cookie, eventId)
            } else {
                offlineRepo.uploadAllPending(cookie)
            }
            _isUploadingQueue.value = false
            val totalHandled = summary.appliedCount + summary.alreadyPresentCount + summary.skippedCount
            when {
                summary.errorMessage != null && totalHandled == 0 -> showMessage(summary.errorMessage)
                summary.failedCount > 0 -> showMessage("Uploaded $totalHandled change(s); ${summary.failedCount} need review.")
                totalHandled > 0 -> showMessage("Synced $totalHandled check-in change(s) to server.")
                else -> showMessage("All check-ins are already synced.")
            }
        }
    }

    private suspend fun uploadAllPendingInternal(cookie: String, silentIfEmpty: Boolean) {
        if (_isUploadingQueue.value) return
        _isUploadingQueue.value = true
        val summary = offlineRepo.uploadAllPending(cookie)
        _isUploadingQueue.value = false
        val totalHandled = summary.appliedCount + summary.alreadyPresentCount + summary.skippedCount
        if (!silentIfEmpty || totalHandled > 0 || summary.failedCount > 0) {
            when {
                summary.failedCount > 0 -> showMessage("Auto-sync: $totalHandled uploaded, ${summary.failedCount} need review.")
                totalHandled > 0 -> showMessage("Auto-synced $totalHandled check-in(s) to server.")
            }
        }
    }

    fun retryFailedSync(eventId: String) {
        viewModelScope.launch {
            offlineRepo.retryFailedForEvent(eventId)
            uploadPending(eventId)
        }
    }

    fun clearFailedSync(eventId: String) {
        viewModelScope.launch {
            offlineRepo.clearFailedForEvent(eventId)
            showMessage("Cleared failed queue items.")
        }
    }

    // ───────────── Auth (Live Better Auth Only) ─────────────

    fun signIn(email: String, password: String, onSuccess: (UserEntity) -> Unit) {
        viewModelScope.launch {
            _liveSyncLoading.value = true
            AitbaarRemoteClient.signIn(email, password)
                .onSuccess { signInResult ->
                    when (signInResult) {
                        is RemoteSignInResult.Authenticated -> {
                            completeLiveSignIn(signInResult.user, "Signed in as ${signInResult.user.name}", onSuccess)
                        }
                        is RemoteSignInResult.RequiresTwoFactor -> {
                            pendingTwoFactorCookie = signInResult.challengeCookie
                            _authTwoFactorPending.value = true
                            showMessage("Enter the code from your authenticator app to finish signing in.")
                        }
                    }
                }
                .onFailure { liveErr ->
                    _liveSyncLoading.value = false
                    showMessage(liveErr.message ?: "Sign in failed. Check your credentials and connection.")
                }
            _liveSyncLoading.value = false
        }
    }

    fun verifySignInTwoFactor(code: String, backupCode: Boolean, onSuccess: () -> Unit) {
        val cookie = pendingTwoFactorCookie
        if (cookie.isNullOrBlank()) {
            cancelTwoFactorSignIn()
            showMessage("Your sign-in challenge expired. Please sign in again.")
            return
        }
        viewModelScope.launch {
            _liveSyncLoading.value = true
            AitbaarRemoteClient.verifyTwoFactor(code, backupCode, cookie)
                .onSuccess { remoteUser ->
                    completeLiveSignIn(remoteUser, "Signed in as ${remoteUser.name}") {
                        onSuccess()
                    }
                }
                .onFailure { error ->
                    showMessage(error.message ?: "The verification code was not accepted.")
                }
            _liveSyncLoading.value = false
        }
    }

    fun cancelTwoFactorSignIn() {
        pendingTwoFactorCookie = null
        _authTwoFactorPending.value = false
    }

    private suspend fun completeLiveSignIn(
        remoteUser: RemoteUser,
        message: String,
        onSuccess: (UserEntity) -> Unit
    ) {
        repository.sessionStore.setLiveSession(
            cookie = remoteUser.cookieHeader,
            userId = remoteUser.id,
            name = remoteUser.name,
            email = remoteUser.email,
            role = remoteUser.role
        )
        cancelTwoFactorSignIn()
        refreshLiveEvents(remoteUser.cookieHeader)
        showMessage(message)
        onSuccess(UserEntity(remoteUser.id, remoteUser.name, remoteUser.email, "", remoteUser.role))
    }

    fun registerOrganizer(name: String, email: String, password: String, onSuccess: (UserEntity) -> Unit) {
        viewModelScope.launch {
            if (password.length < 10) {
                showMessage("Password must be at least 10 characters for live accounts.")
                return@launch
            }
            _liveSyncLoading.value = true
            AitbaarRemoteClient.signUp(name, email, password)
                .onSuccess { remoteUser ->
                    completeLiveSignIn(remoteUser, "Account created on live backend!") {
                        onSuccess(it)
                    }
                    _liveSyncLoading.value = false
                }
                .onFailure { err ->
                    _liveSyncLoading.value = false
                    showMessage(err.message ?: "Registration failed")
                }
        }
    }

    fun refreshLiveEvents(cookieOverride: String? = null) {
        val cookie = cookieOverride ?: uiState.value.liveAuthCookie ?: return
        viewModelScope.launch {
            _liveSyncLoading.value = true
            AitbaarRemoteClient.fetchEvents(cookie)
                .onSuccess { events ->
                    _liveEvents.value = events
                    offlineRepo.cacheEventSummaries(events)
                }
                .onFailure {
                    if (_isOnline.value) showMessage(it.message ?: "Could not sync live events")
                }
            _liveSyncLoading.value = false
        }
    }

    fun createLiveEvent(
        name: String,
        location: String?,
        description: String?,
        dateIso: String,
        startTime: String?,
        endTime: String?,
        code: String?,
        onCreated: () -> Unit
    ) {
        val cookie = uiState.value.liveAuthCookie ?: return
        viewModelScope.launch {
            _liveSyncLoading.value = true
            AitbaarRemoteClient.createEvent(cookie, name, location, description, dateIso, startTime, endTime, code)
                .onSuccess {
                    showMessage("Created event on aitbaar.zebuilderspakistan.tech")
                    refreshLiveEvents(cookie)
                    onCreated()
                }
                .onFailure { showMessage(it.message ?: "Failed to create live event") }
            _liveSyncLoading.value = false
        }
    }

    fun loadEventDetail(eventId: String) {
        val cookie = uiState.value.liveAuthCookie ?: return
        if (!_isOnline.value) return
        viewModelScope.launch {
            _loadingEventDetailId.value = eventId
            AitbaarRemoteClient.fetchEventDetail(cookie, eventId)
                .onSuccess { detail ->
                    _eventDetails.value = _eventDetails.value + (eventId to detail)
                }
            _loadingEventDetailId.value = null
        }
    }

    fun toggleLiveEventAttendance(eventId: String, open: Boolean) {
        val cookie = uiState.value.liveAuthCookie ?: return
        viewModelScope.launch {
            AitbaarRemoteClient.toggleRemoteAttendance(cookie, eventId, open)
                .onSuccess {
                    showMessage(if (open) "Live check-in opened" else "Live check-in closed")
                    refreshLiveEvents(cookie)
                    loadEventDetail(eventId)
                }
                .onFailure { showMessage(it.message ?: "Failed to toggle attendance") }
        }
    }

    fun signOut(onDone: () -> Unit) {
        val wasLive = uiState.value.isLiveSession
        val cookie = uiState.value.liveAuthCookie
        viewModelScope.launch {
            if (wasLive) {
                AitbaarRemoteClient.signOut(cookie)
            }
            repository.sessionStore.clearAuthSession()
            offlineRepo.clearAllCache()
            _liveEvents.value = emptyList()
            _eventDetails.value = emptyMap()
            showMessage("Signed out")
            onDone()
        }
    }

    // ───────────── Participant Portal OTP Flow ─────────────

    fun requestParticipantOtp(email: String) {
        val norm = email.trim().lowercase()
        if (!DateUtil.isValidEmail(norm)) {
            showMessage("Enter a valid email address.")
            return
        }
        val code = TokenUtil.newOtpCode()
        _pendingOtpEmail.value = norm
        _pendingOtpCode.value = code
        showMessage("Offline verification code generated: $code")
    }

    fun verifyParticipantOtp(enteredCode: String, onVerified: () -> Unit = {}) {
        val expected = _pendingOtpCode.value
        val email = _pendingOtpEmail.value
        if (expected == null || email == null) {
            showMessage("Request a code first.")
            return
        }
        if (enteredCode.trim() != expected) {
            showMessage("Invalid verification code. Try again.")
            return
        }
        viewModelScope.launch {
            repository.setParticipantSession(email)
            _pendingOtpEmail.value = null
            _pendingOtpCode.value = null
            showMessage("Email verified for certificate portal.")
            onVerified()
        }
    }

    fun quickVerifyParticipant(email: String) {
        viewModelScope.launch {
            repository.setParticipantSession(email)
            _pendingOtpEmail.value = null
            _pendingOtpCode.value = null
            showMessage("Viewing certificates for $email")
        }
    }

    fun signOutParticipant() {
        viewModelScope.launch {
            repository.setParticipantSession(null)
            _pendingOtpEmail.value = null
            _pendingOtpCode.value = null
        }
    }

    // ───────────── Public Actions ─────────────

    fun submitPublicRegistration(
        eventId: String,
        ticketTypeId: String,
        name: String,
        email: String,
        org: String?,
        phone: String?,
        onSuccess: (RegistrationStatus) -> Unit
    ) {
        viewModelScope.launch {
            repository.submitPublicRegistration(eventId, ticketTypeId, name, email, org, phone)
                .onSuccess { status ->
                    showMessage(
                        when (status) {
                            RegistrationStatus.GOING -> "You're registered! Status: Going."
                            RegistrationStatus.PENDING -> "Submitted! Waiting for organizer approval."
                            RegistrationStatus.WAITLIST -> "Added to the waitlist."
                            RegistrationStatus.NOT_GOING -> "Updated."
                        }
                    )
                    onSuccess(status)
                }
                .onFailure { showMessage(it.message ?: "Registration failed") }
        }
    }

    fun checkIn(token: String, email: String, onResult: (Boolean, String) -> Unit) {
        viewModelScope.launch {
            repository.selfCheckIn(token, email)
                .onSuccess { onResult(true, it) }
                .onFailure { onResult(false, it.message ?: "Check-in failed.") }
        }
    }

    fun verifyCertificate(id: String, onResult: (VerifiedCertificateInfo?) -> Unit) {
        viewModelScope.launch {
            onResult(repository.verifyCertificate(id))
        }
    }

    fun generateCertificate(
        eventId: String,
        type: CertificateType,
        dayId: String?,
        onGenerated: (CertificateEntity) -> Unit = {}
    ) {
        val email = uiState.value.participantEmail ?: return
        viewModelScope.launch {
            repository.generateCertificate(email, eventId, type, dayId)
                .onSuccess {
                    showMessage("Certificate ready: ${it.certificateId}")
                    onGenerated(it)
                }
                .onFailure { showMessage(it.message ?: "Could not generate certificate") }
        }
    }

    fun cancelOwnRegistration(eventId: String) {
        val email = uiState.value.participantEmail ?: return
        viewModelScope.launch {
            repository.cancelOwnRegistration(email, eventId)
                .onSuccess { showMessage("Registration cancelled.") }
                .onFailure { showMessage(it.message ?: "Cannot cancel registration") }
        }
    }

    fun shareCertificatePdf(context: Context, cert: CertificateEntity) {
        val snap = uiState.value.snapshot
        val event = snap.events.find { it.id == cert.eventId } ?: return
        val participant = snap.participants.find { it.id == cert.participantId } ?: return
        val template = snap.templates.find { it.id == cert.templateId } ?: return
        val days = snap.daysFor(event.id)
        val day = cert.dayId?.let { id -> days.find { it.id == id } }
        val config = TemplateConfig.fromJson(template.configJson)

        viewModelScope.launch {
            val result = withContext(Dispatchers.IO) {
                val bitmap = CertificateRenderer.renderBitmap(
                    context = context,
                    template = template,
                    config = config,
                    participantName = participant.name,
                    eventName = event.name,
                    eventDate = if (days.size > 1) DateUtil.scheduleRangeText(days.first().dateIso, days.last().dateIso)
                    else DateUtil.formatLongDate(event.dateIso),
                    certificateId = cert.certificateId,
                    organization = participant.organization,
                    dayLabel = if (cert.certificateType == "PARTICIPATION" && day != null && days.size > 1) {
                        EventWorkflow.dayLabelText(day.dayNumber, day.dateIso, day.label, days.size)
                    } else null,
                    attendanceSummary = if (cert.certificateType == "COMPLETION") {
                        CertificateRules.attendanceSummaryText(cert.daysAttended ?: days.size, cert.totalDays ?: days.size)
                    } else null
                )
                bitmap
            }
            CertificateRenderer.exportAndSharePdf(context, result, cert.certificateId)
                .onFailure { showMessage("Could not export PDF: ${it.message}") }
        }
    }

    suspend fun renderCertPreview(context: Context, cert: CertificateEntity): Bitmap? = withContext(Dispatchers.IO) {
        val snap = uiState.value.snapshot
        val event = snap.events.find { it.id == cert.eventId } ?: return@withContext null
        val participant = snap.participants.find { it.id == cert.participantId } ?: return@withContext null
        val template = snap.templates.find { it.id == cert.templateId } ?: return@withContext null
        val days = snap.daysFor(event.id)
        val day = cert.dayId?.let { id -> days.find { it.id == id } }
        val config = TemplateConfig.fromJson(template.configJson)
        CertificateRenderer.renderBitmap(
            context = context,
            template = template,
            config = config,
            participantName = participant.name,
            eventName = event.name,
            eventDate = if (days.size > 1) DateUtil.scheduleRangeText(days.first().dateIso, days.last().dateIso)
            else DateUtil.formatLongDate(event.dateIso),
            certificateId = cert.certificateId,
            organization = participant.organization,
            dayLabel = if (cert.certificateType == "PARTICIPATION" && day != null && days.size > 1) {
                EventWorkflow.dayLabelText(day.dayNumber, day.dateIso, day.label, days.size)
            } else null,
            attendanceSummary = if (cert.certificateType == "COMPLETION") {
                CertificateRules.attendanceSummaryText(cert.daysAttended ?: days.size, cert.totalDays ?: days.size)
            } else null
        )
    }

    // ───────────── Organizer Actions ─────────────

    fun createEvent(
        name: String,
        description: String?,
        location: String?,
        startDate: String,
        endDate: String,
        startTime: String?,
        endTime: String?,
        code: String?,
        checkInMode: CheckInMode,
        onCreated: (EventEntity) -> Unit
    ) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.createEvent(actor, name, description, location, startDate, endDate, startTime, endTime, code, checkInMode)
                .onSuccess {
                    showMessage("Created \"${it.name}\"")
                    onCreated(it)
                }
                .onFailure { showMessage(it.message ?: "Failed to create event") }
        }
    }

    fun transitionEvent(eventId: String, target: EventStatus) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.transitionEventStatus(actor, eventId, target)
                .onSuccess { showMessage("Event moved to ${target.label}") }
                .onFailure { showMessage(it.message ?: "Transition not allowed") }
        }
    }

    fun toggleDayAttendance(eventId: String, dayId: String, open: Boolean) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.toggleDayAttendance(actor, eventId, dayId, open)
                .onSuccess { showMessage(if (open) "Check-in opened" else "Check-in closed") }
                .onFailure { showMessage(it.message ?: "Action failed") }
        }
    }

    fun toggleManualAttendance(eventId: String, dayId: String, participantId: String, present: Boolean) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.toggleManualAttendance(actor, eventId, dayId, participantId, present)
                .onSuccess { showMessage(if (present) "Marked present" else "Marked absent") }
                .onFailure { showMessage(it.message ?: "Update failed") }
        }
    }

    fun changeGuestStatus(regId: String, target: RegistrationStatus, reason: NotGoingReason? = null) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.changeGuestStatus(actor, regId, target, reason)
                .onSuccess { showMessage("Guest moved to ${target.label}") }
                .onFailure { showMessage(it.message ?: "Could not update status") }
        }
    }

    fun approveAllPending(eventId: String) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.approveAllPending(actor, eventId)
                .onSuccess { showMessage("Approved $it pending registration(s)") }
                .onFailure { showMessage(it.message ?: "Could not approve all") }
        }
    }

    fun importCsvRows(eventId: String, rows: List<CsvParticipantRow>, onDone: () -> Unit) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.importCsvRows(actor, eventId, rows)
                .onSuccess {
                    showMessage("Imported $it participant(s)")
                    onDone()
                }
                .onFailure { showMessage(it.message ?: "Import failed") }
        }
    }

    fun exportParticipantsCsv(context: Context, eventId: String) {
        val snap = uiState.value.snapshot
        val event = snap.events.find { it.id == eventId } ?: return
        val days = snap.daysFor(eventId)
        val regs = snap.regsFor(eventId)
        val atts = snap.attendancesFor(eventId)

        val sb = StringBuilder()
        sb.appendLine("registration_id,name,email,organization,status,days_attended,total_days")
        regs.forEach { r ->
            val p = snap.participantById(r.participantId) ?: return@forEach
            val attended = atts.count { it.participantId == p.id }
            sb.appendLine(
                listOf(r.registrationId, p.name, p.email, p.organization, r.status, attended.toString(), days.size.toString())
                    .joinToString(",") { CsvUtil.escape(it) }
            )
        }
        CertificateRenderer.exportAndShareCsv(context, "${event.slug}-participants.csv", sb.toString())
            .onFailure { showMessage("Export failed: ${it.message}") }
    }

    fun updateCertificateSettings(
        eventId: String,
        dayEnabled: Boolean,
        dayTemplateId: String?,
        completionEnabled: Boolean,
        completionTemplateId: String?,
        completionMinDays: Int?
    ) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.updateCertificateSettings(actor, eventId, dayEnabled, dayTemplateId, completionEnabled, completionTemplateId, completionMinDays)
                .onSuccess { showMessage("Certificate settings saved") }
                .onFailure { showMessage(it.message ?: "Could not save settings") }
        }
    }

    fun updateRegistrationSettings(
        eventId: String,
        enabled: Boolean,
        capacity: Int?,
        waitlist: Boolean,
        allowCancel: Boolean
    ) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.updateRegistrationSettings(actor, eventId, enabled, capacity, waitlist, allowCancel)
                .onSuccess { showMessage("Registration settings saved") }
                .onFailure { showMessage(it.message ?: "Could not save settings") }
        }
    }

    fun addTicketType(eventId: String, name: String, desc: String?, cap: Int?, requireApproval: Boolean) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.addTicketType(actor, eventId, name, desc, cap, requireApproval)
                .onSuccess { showMessage("Added ticket type \"$name\"") }
                .onFailure { showMessage(it.message ?: "Could not add ticket") }
        }
    }

    fun revokeCertificate(publicCertId: String) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.revokeCertificate(actor, publicCertId)
                .onSuccess { showMessage("Certificate revoked (kept on record).") }
                .onFailure { showMessage(it.message ?: "Could not revoke") }
        }
    }

    fun saveTemplate(
        id: String?,
        name: String,
        description: String?,
        preset: String,
        imageUri: String?,
        config: TemplateConfig,
        onSaved: () -> Unit
    ) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.saveTemplate(actor, id, name, description, preset, imageUri, config)
                .onSuccess {
                    showMessage("Template \"${it.name}\" saved")
                    onSaved()
                }
                .onFailure { showMessage(it.message ?: "Could not save template") }
        }
    }

    fun updateProfile(displayName: String, slug: String, bio: String?, website: String?, location: String?) {
        val actor = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.updateOrganizerProfile(actor, displayName, slug, bio, website, location)
                .onSuccess { showMessage("Public page updated") }
                .onFailure { showMessage(it.message ?: "Could not update profile") }
        }
    }

    fun setOrganizerSuspended(userId: String, suspend: Boolean, reason: String?) {
        val admin = uiState.value.activeUser ?: return
        viewModelScope.launch {
            repository.setOrganizerSuspended(admin, userId, suspend, reason)
                .onSuccess { showMessage(if (suspend) "Organizer suspended" else "Organizer reactivated") }
                .onFailure { showMessage(it.message ?: "Action failed") }
        }
    }
}
