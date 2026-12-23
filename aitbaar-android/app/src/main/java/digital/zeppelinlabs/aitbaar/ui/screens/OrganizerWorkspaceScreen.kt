package digital.zeppelinlabs.aitbaar.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import digital.zeppelinlabs.aitbaar.data.local.OfflineEventEntity
import digital.zeppelinlabs.aitbaar.domain.AitbaarConfig
import digital.zeppelinlabs.aitbaar.domain.DateUtil
import digital.zeppelinlabs.aitbaar.ui.AitbaarViewModel
import digital.zeppelinlabs.aitbaar.ui.MainUiState
import digital.zeppelinlabs.aitbaar.ui.components.*
import digital.zeppelinlabs.aitbaar.ui.theme.*
import digital.zeppelinlabs.aitbaar.util.QrGenerator
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun OrganizerWorkspaceScreen(
    state: MainUiState,
    vm: AitbaarViewModel,
    onOpenDoorCheckIn: (String) -> Unit
) {
    val user = state.activeUser ?: return
    val ctx = LocalContext.current
    var showCreateEvent by remember { mutableStateOf(false) }
    var qrLiveEvent by remember { mutableStateOf<OfflineEventEntity?>(null) }
    var search by remember { mutableStateOf("") }

    val displayedEvents = remember(state.offlineEvents, state.liveEvents) {
        if (state.offlineEvents.isNotEmpty()) {
            state.offlineEvents
        } else {
            state.liveEvents.map { r ->
                OfflineEventEntity(
                    id = r.id,
                    name = r.name,
                    slug = r.slug,
                    dateIso = r.dateIso,
                    location = r.location,
                    status = r.status,
                    attendanceStatus = r.attendanceStatus,
                    attendanceToken = r.attendanceToken,
                    certificateCode = r.certificateCode,
                    registrationsCount = r.registrationsCount,
                    presentCount = r.presentCount,
                    certificatesCount = r.certificatesCount,
                    daysCount = r.daysCount,
                    lastSyncedAt = null
                )
            }
        }
    }

    val filteredEvents = remember(displayedEvents, search) {
        if (search.isBlank()) {
            displayedEvents
        } else {
            val q = search.trim()
            displayedEvents.filter { evt ->
                evt.name.contains(q, ignoreCase = true) ||
                    evt.location.orEmpty().contains(q, ignoreCase = true)
            }
        }
    }

    val cachedCount = remember(displayedEvents) { displayedEvents.count { it.lastSyncedAt != null } }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite)
            .testTag("organizer_events_list"),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    StatusBadge(
                        text = if (user.role == "ADMIN") "Admin" else "Organizer",
                        tone = BadgeTone.BRAND
                    )
                    if (state.pendingUploadCount > 0) {
                        StatusBadge("${state.pendingUploadCount} queued", BadgeTone.WARN)
                    }
                    if (state.failedUploadCount > 0) {
                        StatusBadge("${state.failedUploadCount} failed", BadgeTone.BAD)
                    }
                }
                Spacer(Modifier.height(2.dp))
                Text(
                    text = "Welcome, ${user.name.substringBefore(" ")}",
                    style = MaterialTheme.typography.headlineMedium,
                    color = AitbaarInk
                )
                Text(
                    text = user.email,
                    style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                )
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                StatCard(
                    label = "Events",
                    value = displayedEvents.size.toString(),
                    icon = Icons.Outlined.Event,
                    modifier = Modifier.weight(1f)
                )
                StatCard(
                    label = "Cached",
                    value = cachedCount.toString(),
                    hint = "Offline ready",
                    icon = Icons.Outlined.CloudDone,
                    modifier = Modifier.weight(1f)
                )
                StatCard(
                    label = "Queued",
                    value = state.pendingUploadCount.toString(),
                    hint = if (state.failedUploadCount > 0) "${state.failedUploadCount} failed" else "To upload",
                    icon = Icons.Outlined.CloudUpload,
                    modifier = Modifier.weight(1f)
                )
            }
        }

        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                AitbaarPrimaryButton(
                    text = "New Event",
                    icon = Icons.Outlined.Add,
                    onClick = { showCreateEvent = true },
                    enabled = state.isOnline,
                    modifier = Modifier.testTag("new_event_button")
                )
                if (state.pendingUploadCount > 0) {
                    AitbaarPrimaryButton(
                        text = if (state.isUploadingQueue) "Uploading..." else "Upload (${state.pendingUploadCount})",
                        icon = Icons.Outlined.CloudUpload,
                        onClick = { vm.uploadPending(null) },
                        enabled = state.isOnline && !state.isUploadingQueue,
                        modifier = Modifier.testTag("upload_pending_button")
                    )
                }
                AitbaarSecondaryButton(
                    text = if (state.liveSyncLoading) "Syncing..." else "Refresh",
                    icon = Icons.Outlined.Refresh,
                    onClick = { vm.refreshLiveEvents() },
                    enabled = state.isOnline,
                    modifier = Modifier.testTag("refresh_events_button")
                )
                AitbaarSecondaryButton(
                    text = "Web Studio",
                    icon = Icons.Outlined.OpenInNew,
                    onClick = {
                        ctx.startActivity(
                            Intent(
                                Intent.ACTION_VIEW,
                                Uri.parse("${AitbaarConfig.BASE_URL}/organizer")
                            )
                        )
                    },
                    modifier = Modifier.testTag("open_web_studio_button")
                )
            }
        }

        if (displayedEvents.isNotEmpty()) {
            item {
                AitbaarTextField(
                    value = search,
                    onValueChange = { search = it },
                    label = "Search events",
                    placeholder = "Filter by event name or city",
                    leadingIcon = Icons.Outlined.Search,
                    modifier = Modifier.testTag("search_events_input")
                )
            }
        }

        if (state.liveSyncLoading && displayedEvents.isEmpty()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(32.dp),
                    contentAlignment = Alignment.Center
                ) {
                    CircularProgressIndicator(color = AitbaarBrand)
                }
            }
        } else if (displayedEvents.isEmpty()) {
            item {
                EmptyStateCard(
                    title = "No events yet",
                    description = if (state.isOnline) {
                        "Create your first event or refresh to pull events from aitbaar.zebuilderspakistan.tech."
                    } else {
                        "Reconnect once to download your events for offline door check-in."
                    },
                    icon = Icons.Outlined.Event,
                    action = {
                        AitbaarPrimaryButton(
                            text = "Create Event",
                            onClick = { showCreateEvent = true },
                            enabled = state.isOnline,
                            modifier = Modifier.testTag("empty_create_event_button")
                        )
                    }
                )
            }
        } else if (filteredEvents.isEmpty()) {
            item {
                EmptyStateCard(
                    title = "No matching events",
                    description = "Try a different search keyword or clear the filter.",
                    icon = Icons.Outlined.SearchOff,
                    action = {
                        AitbaarSecondaryButton(
                            text = "Clear search",
                            onClick = { search = "" }
                        )
                    }
                )
            }
        } else {
            items(filteredEvents, key = { it.id }) { event ->
                val eventPending = state.allPendingMutations.count {
                    it.eventId == event.id && it.syncState == "PENDING"
                }
                val isSyncingThis = state.syncingEventId == event.id

                AitbaarCard(modifier = Modifier.testTag("event_card_${event.id}")) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = event.name,
                                style = MaterialTheme.typography.titleMedium.copy(
                                    color = AitbaarBrand,
                                    fontWeight = FontWeight.SemiBold
                                )
                            )
                            Text(
                                text = "${DateUtil.formatLongDate(event.dateIso)}${event.location?.let { " · $it" } ?: ""}",
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                            )
                        }
                        Spacer(Modifier.width(8.dp))
                        StatusBadge(
                            text = if (event.attendanceStatus == "OPEN") "Check-in Open" else event.status,
                            tone = if (event.attendanceStatus == "OPEN") BadgeTone.OK else BadgeTone.BRAND
                        )
                    }

                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (event.lastSyncedAt != null) {
                            StatusBadge(
                                text = "Offline ready · ${formatSyncTime(event.lastSyncedAt)}",
                                tone = BadgeTone.OK
                            )
                        } else {
                            StatusBadge("Not downloaded", BadgeTone.NEUTRAL)
                        }
                        if (eventPending > 0) {
                            StatusBadge("$eventPending queued", BadgeTone.WARN)
                        }
                    }

                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        MiniStat("Confirmed", event.registrationsCount.toString())
                        MiniStat("Present", event.presentCount.toString())
                        MiniStat("Days", event.daysCount.toString())
                    }

                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        AitbaarPrimaryButton(
                            text = "Door Check-In",
                            icon = Icons.Outlined.QrCodeScanner,
                            onClick = { onOpenDoorCheckIn(event.id) },
                            modifier = Modifier
                                .weight(1f)
                                .testTag("door_checkin_button_${event.id}")
                        )
                        AitbaarSecondaryButton(
                            text = when {
                                isSyncingThis -> "Syncing..."
                                event.lastSyncedAt != null -> "Sync"
                                else -> "Download"
                            },
                            icon = Icons.Outlined.CloudDownload,
                            onClick = { vm.downloadEventRoster(event.id) },
                            enabled = state.isOnline && !isSyncingThis,
                            modifier = Modifier.testTag("download_roster_button_${event.id}")
                        )
                    }

                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        if (event.attendanceStatus == "OPEN") {
                            AitbaarDangerButton(
                                text = "Close Check-in",
                                onClick = { vm.toggleLiveEventAttendance(event.id, false) },
                                enabled = state.isOnline
                            )
                        } else {
                            AitbaarSecondaryButton(
                                text = "Open Check-in",
                                icon = Icons.Outlined.PlayArrow,
                                onClick = { vm.toggleLiveEventAttendance(event.id, true) },
                                enabled = state.isOnline
                            )
                        }
                        if (event.attendanceToken.isNotBlank()) {
                            AitbaarSecondaryButton(
                                text = "QR",
                                icon = Icons.Outlined.QrCode2,
                                onClick = { qrLiveEvent = event }
                            )
                        }
                        AitbaarSecondaryButton(
                            text = "Web",
                            icon = Icons.Outlined.OpenInNew,
                            onClick = {
                                ctx.startActivity(
                                    Intent(
                                        Intent.ACTION_VIEW,
                                        Uri.parse("${AitbaarConfig.BASE_URL}/organizer/events/${event.id}")
                                    )
                                )
                            }
                        )
                    }
                }
            }
        }
    }

    qrLiveEvent?.let { evt ->
        val url = AitbaarConfig.attendanceUrl(evt.attendanceToken)
        val qrBitmap = remember(url) { QrGenerator.generate(url, 512) }
        AlertDialog(
            onDismissRequest = { qrLiveEvent = null },
            containerColor = AitbaarWhite,
            title = { Text(evt.name) },
            text = {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    StatusBadge(
                        text = if (evt.attendanceStatus == "OPEN") "Check-in Open" else "Check-in Closed",
                        tone = if (evt.attendanceStatus == "OPEN") BadgeTone.OK else BadgeTone.WARN
                    )
                    Image(
                        bitmap = qrBitmap.asImageBitmap(),
                        contentDescription = "Check-in QR code for ${evt.name}",
                        modifier = Modifier.size(220.dp)
                    )
                    Text(
                        text = url,
                        style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted),
                        textAlign = TextAlign.Center
                    )
                }
            },
            confirmButton = {
                AitbaarPrimaryButton(
                    text = "Open in Browser",
                    icon = Icons.Outlined.OpenInNew,
                    onClick = {
                        ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    }
                )
            },
            dismissButton = {
                TextButton(onClick = { qrLiveEvent = null }) { Text("Close") }
            }
        )
    }

    if (showCreateEvent) {
        CreateEventDialog(
            onDismiss = { showCreateEvent = false },
            onCreate = { name, desc, loc, dateIso, startT, endT, code ->
                vm.createLiveEvent(name, loc, desc, dateIso, startT, endT, code) {
                    showCreateEvent = false
                }
            }
        )
    }
}

@Composable
private fun MiniStat(label: String, value: String) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = value,
            style = MaterialTheme.typography.labelMedium.copy(
                color = AitbaarInk,
                fontWeight = FontWeight.Bold
            )
        )
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
        )
    }
}

@Composable
private fun CreateEventDialog(
    onDismiss: () -> Unit,
    onCreate: (String, String?, String?, String, String?, String?, String?) -> Unit
) {
    var name by remember { mutableStateOf("") }
    var location by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var dateIso by remember { mutableStateOf(SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())) }
    var startTime by remember { mutableStateOf("09:00") }
    var endTime by remember { mutableStateOf("17:00") }
    var code by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = AitbaarWhite,
        title = { Text("Create Event") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                AitbaarTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = "Event name",
                    placeholder = "Civic Tech Summit",
                    modifier = Modifier.testTag("create_event_name_input")
                )
                AitbaarTextField(
                    value = location,
                    onValueChange = { location = it },
                    label = "Location",
                    placeholder = "Karachi"
                )
                AitbaarTextField(
                    value = dateIso,
                    onValueChange = { dateIso = it },
                    label = "Event date",
                    placeholder = "YYYY-MM-DD"
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AitbaarTextField(
                        value = startTime,
                        onValueChange = { startTime = it },
                        label = "Start time",
                        placeholder = "09:00",
                        modifier = Modifier.weight(1f)
                    )
                    AitbaarTextField(
                        value = endTime,
                        onValueChange = { endTime = it },
                        label = "End time",
                        placeholder = "17:00",
                        modifier = Modifier.weight(1f)
                    )
                }
                AitbaarTextField(
                    value = code,
                    onValueChange = { code = it.uppercase() },
                    label = "Certificate code (optional)",
                    placeholder = "Auto from name"
                )
                AitbaarTextField(
                    value = description,
                    onValueChange = { description = it },
                    label = "Description",
                    singleLine = false,
                    minLines = 2
                )
            }
        },
        confirmButton = {
            AitbaarPrimaryButton(
                text = "Create",
                enabled = name.trim().isNotEmpty() && dateIso.trim().matches(Regex("\\d{4}-\\d{2}-\\d{2}")),
                onClick = {
                    onCreate(
                        name.trim(),
                        description.trim().ifBlank { null },
                        location.trim().ifBlank { null },
                        dateIso.trim(),
                        startTime.trim().ifBlank { null },
                        endTime.trim().ifBlank { null },
                        code.trim().ifBlank { null }
                    )
                },
                modifier = Modifier.testTag("confirm_create_event_button")
            )
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel") }
        }
    )
}

private fun formatSyncTime(millis: Long): String {
    val sdf = SimpleDateFormat("MMM d, HH:mm", Locale.US)
    return sdf.format(Date(millis))
}
