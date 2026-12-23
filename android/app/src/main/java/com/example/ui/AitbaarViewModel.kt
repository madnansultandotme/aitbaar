package com.example.ui

import android.app.Application
import android.content.Context
import android.graphics.Bitmap
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.AitbaarApplication
import com.example.data.local.*
import com.example.data.repository.AitbaarRepository
import com.example.data.repository.AitbaarSnapshot
import com.example.data.repository.VerifiedCertificateInfo
import com.example.domain.*
import com.example.util.CertificateRenderer
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class MainUiState(
    val initialized: Boolean = false,
    val snapshot: AitbaarSnapshot = AitbaarSnapshot(),
    val activeUserId: String? = null,
    val participantEmail: String? = null,
    val pendingOtpEmail: String? = null,
    val pendingOtpCode: String? = null,
    val snackbarMessage: String? = null
) {
    val activeUser: UserEntity? get() = activeUserId?.let { id -> snapshot.users.find { it.id == id } }
    val isAdmin: Boolean get() = activeUser?.role == "ADMIN"
    val isHost: Boolean get() = activeUser?.role == "HOST"
    val activeParticipant: ParticipantEntity?
        get() = participantEmail?.let { em -> snapshot.participants.find { it.email.equals(em, ignoreCase = true) } }
}

class AitbaarViewModel(application: Application) : AndroidViewModel(application) {
    val repository: AitbaarRepository = (application as AitbaarApplication).repository

    private val _pendingOtpEmail = MutableStateFlow<String?>(null)
    private val _pendingOtpCode = MutableStateFlow<String?>(null)
    private val _snackbar = MutableStateFlow<String?>(null)
    private val _initialized = MutableStateFlow(false)

    val uiState: StateFlow<MainUiState> = combine(
        repository.snapshot,
        repository.sessionStore.activeUserId,
        repository.sessionStore.participantEmail,
        _pendingOtpEmail,
        _pendingOtpCode
    ) { snap, uid, pEmail, otpEmail, otpCode ->
        MainUiState(
            initialized = _initialized.value,
            snapshot = snap,
            activeUserId = uid,
            participantEmail = pEmail,
            pendingOtpEmail = otpEmail,
            pendingOtpCode = otpCode,
            snackbarMessage = _snackbar.value
        )
    }.combine(_snackbar) { state, msg ->
        state.copy(snackbarMessage = msg)
    }.combine(_initialized) { state, init ->
        state.copy(initialized = init)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), MainUiState())

    init {
        viewModelScope.launch {
            repository.ensureSeeded()
            _initialized.value = true
        }
    }

    fun showMessage(message: String) {
        _snackbar.value = message
    }

    fun consumeMessage() {
        _snackbar.value = null
    }

    // ───────────── Auth ─────────────

    fun signIn(email: String, password: String, onSuccess: (UserEntity) -> Unit) {
        viewModelScope.launch {
            repository.signIn(email, password)
                .onSuccess {
                    showMessage("Signed in as ${it.name}")
                    onSuccess(it)
                }
                .onFailure { showMessage(it.message ?: "Sign in failed") }
        }
    }

    fun quickDemoSignIn(email: String, onSuccess: (UserEntity) -> Unit) {
        viewModelScope.launch {
            val user = uiState.value.snapshot.users.find { it.email.equals(email, ignoreCase = true) }
            if (user == null) {
                showMessage("Demo account not found.")
                return@launch
            }
            repository.quickSignIn(user.id)
                .onSuccess {
                    showMessage("Signed in as ${it.name}")
                    onSuccess(it)
                }
                .onFailure { showMessage(it.message ?: "Sign in failed") }
        }
    }

    fun registerOrganizer(name: String, email: String, password: String, onSuccess: (UserEntity) -> Unit) {
        viewModelScope.launch {
            repository.registerOrganizer(name, email, password)
                .onSuccess {
                    showMessage("Welcome to Aitbaar, ${it.name}!")
                    onSuccess(it)
                }
                .onFailure { showMessage(it.message ?: "Registration failed") }
        }
    }

    fun signOut(onDone: () -> Unit) {
        viewModelScope.launch {
            repository.signOut()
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
