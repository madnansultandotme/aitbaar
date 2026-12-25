package digital.zeppelinlabs.aitbaar.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import digital.zeppelinlabs.aitbaar.data.local.OfflineAttendanceEntity
import digital.zeppelinlabs.aitbaar.data.local.OfflineGuestEntity
import digital.zeppelinlabs.aitbaar.data.local.PendingMutationEntity
import digital.zeppelinlabs.aitbaar.data.repository.QrMatchResult
import digital.zeppelinlabs.aitbaar.ui.AitbaarViewModel
import digital.zeppelinlabs.aitbaar.ui.MainUiState
import digital.zeppelinlabs.aitbaar.ui.components.*
import digital.zeppelinlabs.aitbaar.ui.theme.*
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private enum class DoorFilter(val label: String) {
    ALL("All"),
    PRESENT("Present"),
    ABSENT("Absent"),
    PENDING("Pending Sync")
}

@Composable
fun DoorCheckInScreen(
    eventId: String,
    state: MainUiState,
    vm: AitbaarViewModel,
    onBack: () -> Unit
) {
    val haptics = LocalHapticFeedback.current
    val event = state.offlineEvents.find { it.id == eventId }
    val days by remember(eventId) { vm.observeOfflineDays(eventId) }.collectAsStateWithLifecycle(emptyList())
    val guests by remember(eventId) { vm.observeOfflineGuests(eventId) }.collectAsStateWithLifecycle(emptyList())
    val attendances by remember(eventId) { vm.observeOfflineAttendance(eventId) }.collectAsStateWithLifecycle(emptyList())
    val pendingMutations by remember(eventId) { vm.observePendingForEvent(eventId) }.collectAsStateWithLifecycle(emptyList())

    var selectedDayId by remember(eventId) { mutableStateOf<String?>(null) }
    var query by remember { mutableStateOf("") }
    var filter by remember { mutableStateOf(DoorFilter.ALL) }
    var showScanner by remember { mutableStateOf(false) }
    var scanFeedback by remember { mutableStateOf<ScanFeedback?>(null) }
    var showQueueDialog by remember { mutableStateOf(false) }

    LaunchedEffect(days) {
        if (selectedDayId == null && days.isNotEmpty()) {
            selectedDayId = days.firstOrNull { it.attendanceStatus == "OPEN" }?.id ?: days.first().id
        }
    }

    val activeDayId = selectedDayId ?: days.firstOrNull()?.id
    val attByParticipant = remember(attendances, activeDayId) {
        attendances.filter { it.dayId == activeDayId }.associateBy { it.participantId }
    }
    val pendingCount = pendingMutations.count { it.syncState == "PENDING" }
    val failedCount = pendingMutations.count { it.syncState == "FAILED" }
    val presentCount = remember(guests, attByParticipant) {
        guests.count { attByParticipant[it.participantId]?.present == true }
    }

    val filteredGuests = remember(guests, attByParticipant, query, filter) {
        val q = query.trim().lowercase(Locale.US)
        guests.filter { g ->
            val att = attByParticipant[g.participantId]
            val isPresent = att?.present == true
            val isPending = att?.pendingSync == true
            val passesFilter = when (filter) {
                DoorFilter.ALL -> true
                DoorFilter.PRESENT -> isPresent
                DoorFilter.ABSENT -> !isPresent
                DoorFilter.PENDING -> isPending
            }
            val passesQuery = q.isEmpty() ||
                g.name.lowercase(Locale.US).contains(q) ||
                g.email.lowercase(Locale.US).contains(q) ||
                g.registrationId.lowercase(Locale.US).contains(q) ||
                g.organization.orEmpty().lowercase(Locale.US).contains(q)
            passesFilter && passesQuery
        }
    }

    val isDownloading = state.syncingEventId == eventId

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarCanvas)
    ) {
        // Header bar
        Surface(color = AitbaarWhite, tonalElevation = 0.dp, shadowElevation = 1.dp) {
            Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        IconButton(onClick = onBack, modifier = Modifier.testTag("door_back_button")) {
                            Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back", tint = AitbaarInk)
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                event?.name ?: "Door Check-In",
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                maxLines = 1
                            )
                            val syncText = event?.lastSyncedAt?.let { "Synced ${formatShortTime(it)}" } ?: "Not downloaded yet"
                            Text(
                                "$presentCount / ${guests.size} present · $syncText",
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                            )
                        }
                    }
                    AitbaarPrimaryButton(
                        text = "Scan QR",
                        icon = Icons.Outlined.QrCodeScanner,
                        onClick = {
                            scanFeedback = null
                            showScanner = true
                        },
                        enabled = activeDayId != null && guests.isNotEmpty(),
                        modifier = Modifier.testTag("door_scan_qr_button")
                    )
                }

                if (guests.isNotEmpty()) {
                    val pct = if (guests.isNotEmpty()) (presentCount * 100) / guests.size else 0
                    Spacer(Modifier.height(8.dp))
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 6.dp),
                        verticalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Check-in progress",
                                style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted, fontWeight = FontWeight.Medium)
                            )
                            Text(
                                text = "$pct%",
                                style = MaterialTheme.typography.labelSmall.copy(color = AitbaarBrand, fontWeight = FontWeight.Bold)
                            )
                        }
                        AttendanceProgressBar(present = presentCount, total = guests.size)
                    }
                }

                Spacer(Modifier.height(10.dp))

                // Persistent sync strip
                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    StatusBadge(
                        text = if (state.isOnline) "Online" else "Offline Mode",
                        tone = if (state.isOnline) BadgeTone.OK else BadgeTone.WARN,
                        dot = true,
                        pulse = state.isOnline
                    )
                    if (pendingCount > 0 || failedCount > 0) {
                        Surface(
                            onClick = { showQueueDialog = true },
                            shape = RoundedCornerShape(999.dp),
                            color = if (failedCount > 0) AitbaarBadSoft else AitbaarWarnSoft,
                            modifier = Modifier.minimumInteractiveComponentSize()
                        ) {
                            Text(
                                text = if (failedCount > 0) "$failedCount failed · $pendingCount queued" else "$pendingCount pending upload",
                                style = MaterialTheme.typography.labelMedium.copy(
                                    color = if (failedCount > 0) AitbaarBad else AitbaarWarn,
                                    fontWeight = FontWeight.SemiBold
                                ),
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                            )
                        }
                    }
                    AitbaarSecondaryButton(
                        text = if (isDownloading) "Downloading..." else "Refresh Roster",
                        icon = Icons.Outlined.CloudDownload,
                        onClick = { vm.downloadEventRoster(eventId) },
                        enabled = state.isOnline && !isDownloading
                    )
                    if (pendingCount > 0) {
                        AitbaarSecondaryButton(
                            text = if (state.isUploadingQueue) "Uploading..." else "Upload Now",
                            icon = Icons.Outlined.CloudUpload,
                            onClick = { vm.uploadPending(eventId) },
                            enabled = state.isOnline && !state.isUploadingQueue
                        )
                    }
                }
            }
        }
        HorizontalDivider(color = AitbaarLine)

        if (guests.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize().padding(20.dp), contentAlignment = Alignment.Center) {
                EmptyStateCard(
                    title = if (isDownloading) "Downloading confirmed guests..." else "No offline guest list yet",
                    description = "Download this event's confirmed guest roster while online so you can check guests in instantly with zero connectivity.",
                    icon = Icons.Outlined.CloudDownload,
                    action = {
                        if (isDownloading) {
                            CircularProgressIndicator(color = AitbaarBrand, modifier = Modifier.size(28.dp))
                        } else {
                            AitbaarPrimaryButton(
                                text = "Download for Offline",
                                icon = Icons.Outlined.CloudDownload,
                                onClick = { vm.downloadEventRoster(eventId) },
                                enabled = state.isOnline
                            )
                        }
                    }
                )
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Multi-day selector
                if (days.size > 1) {
                    item {
                        Row(
                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            days.forEach { d ->
                                FilterChip(
                                    selected = d.id == activeDayId,
                                    onClick = { selectedDayId = d.id },
                                    label = {
                                        Text(d.label?.takeIf { it.isNotBlank() }?.let { "Day ${d.dayNumber} · $it" } ?: "Day ${d.dayNumber}")
                                    },
                                    modifier = Modifier.heightIn(min = 48.dp)
                                )
                            }
                        }
                    }
                }

                // Search & Filters
                item {
                    AitbaarTextField(
                        value = query,
                        onValueChange = { query = it },
                        label = "Search name, email, ticket ID, or org",
                        leadingIcon = Icons.Outlined.Search,
                        modifier = Modifier.testTag("door_search_input")
                    )
                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        DoorFilter.entries.forEach { f ->
                            FilterChip(
                                selected = filter == f,
                                onClick = { filter = f },
                                label = { Text(f.label) },
                                modifier = Modifier.heightIn(min = 48.dp)
                            )
                        }
                    }
                }

                if (filteredGuests.isEmpty()) {
                    item {
                        EmptyStateCard(
                            title = "No matching guests",
                            description = "Try clearing the search query or switching filters.",
                            icon = Icons.Outlined.SearchOff
                        )
                    }
                } else {
                    items(filteredGuests, key = { it.participantId }) { guest ->
                        val att = attByParticipant[guest.participantId]
                        DoorGuestRow(
                            guest = guest,
                            attendance = att,
                            onToggle = {
                                if (activeDayId != null) {
                                    val nextPresent = att?.present != true
                                    haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                                    vm.toggleOfflineGuestAttendance(eventId, activeDayId, guest, nextPresent)
                                }
                            }
                        )
                    }
                }
            }
        }
    }

    if (showScanner && activeDayId != null) {
        QrScannerDialog(
            eventName = event?.name ?: "Event",
            feedback = scanFeedback,
            onCodeScanned = { code ->
                vm.scanQrCheckIn(eventId, activeDayId, code) { result ->
                    haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                    scanFeedback = when (result) {
                        is QrMatchResult.CheckedIn -> ScanFeedback.Success(
                            title = "Checked in: ${result.guest.name}",
                            subtitle = if (state.isOnline) "Saved locally · Uploading now" else "Saved locally · Queued for upload"
                        )
                        is QrMatchResult.AlreadyPresent -> ScanFeedback.Already(
                            title = "Already present: ${result.guest.name}",
                            subtitle = result.guest.registrationId.ifBlank { result.guest.email }
                        )
                        is QrMatchResult.NotFound -> ScanFeedback.Error(
                            title = "Guest not found",
                            subtitle = "Code \"${result.scannedValue.take(40)}\" is not on the confirmed list."
                        )
                    }
                }
            },
            onDismiss = { showScanner = false }
        )
    }

    if (showQueueDialog) {
        SyncQueueDialog(
            mutations = pendingMutations,
            isOnline = state.isOnline,
            isUploading = state.isUploadingQueue,
            onUploadNow = { vm.uploadPending(eventId) },
            onRetryFailed = { vm.retryFailedSync(eventId) },
            onClearFailed = { vm.clearFailedSync(eventId) },
            onDismiss = { showQueueDialog = false }
        )
    }
}

@Composable
private fun DoorGuestRow(
    guest: OfflineGuestEntity,
    attendance: OfflineAttendanceEntity?,
    onToggle: () -> Unit
) {
    val isPresent = attendance?.present == true
    val isPending = attendance?.pendingSync == true
    AitbaarCard(
        borderColor = if (isPresent) AitbaarOkBorder else AitbaarLine,
        containerColor = if (isPresent) AitbaarOkSoft.copy(alpha = 0.5f) else AitbaarWhite,
        contentPadding = PaddingValues(14.dp),
        shadowElevation = if (isPresent) 0.dp else 1.dp,
        onClick = onToggle
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            InitialsAvatar(
                name = guest.name,
                size = 42.dp,
                containerColor = if (isPresent) AitbaarOk.copy(alpha = 0.14f) else AitbaarBrandSoft,
                contentColor = if (isPresent) AitbaarOk else AitbaarBrand
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    guest.name,
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold, color = AitbaarInk),
                    maxLines = 1
                )
                Text(
                    guest.email,
                    style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted),
                    maxLines = 1
                )
                Spacer(Modifier.height(5.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (guest.registrationId.isNotBlank()) {
                        StatusBadge(guest.registrationId, BadgeTone.NEUTRAL)
                    }
                    guest.organization?.takeIf { it.isNotBlank() }?.let {
                        Text(it, style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted), maxLines = 1)
                    }
                    if (isPending) {
                        StatusBadge("Queued", BadgeTone.WARN, dot = true)
                    }
                }
            }
            if (isPresent) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = AitbaarOk,
                    modifier = Modifier.minimumInteractiveComponentSize()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 11.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(Icons.Outlined.CheckCircle, contentDescription = "Present", tint = AitbaarWhite, modifier = Modifier.size(16.dp))
                        Text("Present", style = MaterialTheme.typography.labelMedium.copy(color = AitbaarWhite, fontWeight = FontWeight.Bold))
                    }
                }
            } else {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = AitbaarBrandSoft,
                    modifier = Modifier.minimumInteractiveComponentSize()
                ) {
                    Text(
                        "Check in",
                        style = MaterialTheme.typography.labelMedium.copy(color = AitbaarBrand, fontWeight = FontWeight.SemiBold),
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun SyncQueueDialog(
    mutations: List<PendingMutationEntity>,
    isOnline: Boolean,
    isUploading: Boolean,
    onUploadNow: () -> Unit,
    onRetryFailed: () -> Unit,
    onClearFailed: () -> Unit,
    onDismiss: () -> Unit
) {
    val hasFailed = mutations.any { it.syncState == "FAILED" }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = AitbaarWhite,
        title = { Text("Sync Upload Queue (${mutations.size})") },
        text = {
            if (mutations.isEmpty()) {
                Text("Everything is synced with aitbaar.zebuilderspakistan.tech.", style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
            } else {
                LazyColumn(
                    modifier = Modifier.heightIn(max = 320.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(mutations, key = { it.clientMutationId }) { m ->
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (m.syncState == "FAILED") AitbaarBadSoft else AitbaarSurface,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(10.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(m.guestName, style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold))
                                    StatusBadge(
                                        text = if (m.present) "Present" else "Undo",
                                        tone = if (m.syncState == "FAILED") BadgeTone.BAD else BadgeTone.WARN
                                    )
                                }
                                Text(
                                    "${m.guestEmail} · ${formatShortTime(m.recordedAtMs)}",
                                    style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                                )
                                m.lastError?.let {
                                    Text(it, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarBad))
                                }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (hasFailed) {
                    TextButton(onClick = onClearFailed) { Text("Clear Failed", color = AitbaarBad) }
                    AitbaarSecondaryButton("Retry Failed", onClick = onRetryFailed)
                }
                AitbaarPrimaryButton(
                    text = if (isUploading) "Uploading..." else "Upload Now",
                    onClick = onUploadNow,
                    enabled = isOnline && !isUploading && mutations.any { it.syncState == "PENDING" }
                )
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Close") }
        }
    )
}

private fun formatShortTime(millis: Long): String {
    val sdf = SimpleDateFormat("MMM d, HH:mm", Locale.US)
    return sdf.format(Date(millis))
}
