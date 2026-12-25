package digital.zeppelinlabs.aitbaar.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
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

private enum class EventFilter(val label: String) {
    ALL("All"),
    LIVE("Check-in Open"),
    OFFLINE("Offline Ready")
}

@Composable
fun OrganizerWorkspaceScreen(
    state: MainUiState,
    vm: AitbaarViewModel,
    onOpenEventDetail: (String) -> Unit,
    onOpenDoorCheckIn: (String) -> Unit
) {
    val user = state.activeUser ?: return
    val ctx = LocalContext.current
    var showCreateEvent by remember { mutableStateOf(false) }
    var qrLiveEvent by remember { mutableStateOf<OfflineEventEntity?>(null) }
    var search by remember { mutableStateOf("") }
    var eventFilter by remember { mutableStateOf(EventFilter.ALL) }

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

    val liveEvents = remember(displayedEvents) {
        displayedEvents.filter { it.attendanceStatus == "OPEN" }
    }

    val filteredEvents = remember(displayedEvents, search, eventFilter) {
        val q = search.trim()
        displayedEvents.filter { evt ->
            val matchesFilter = when (eventFilter) {
                EventFilter.ALL -> true
                EventFilter.LIVE -> evt.attendanceStatus == "OPEN"
                EventFilter.OFFLINE -> evt.lastSyncedAt != null
            }
            val matchesSearch = q.isBlank() ||
                evt.name.contains(q, ignoreCase = true) ||
                evt.location.orEmpty().contains(q, ignoreCase = true)
            matchesFilter && matchesSearch
        }
    }

    val cachedCount = remember(displayedEvents) { displayedEvents.count { it.lastSyncedAt != null } }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarCanvas)
            .testTag("organizer_events_list"),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Executive emerald greeting card
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(
                        Brush.linearGradient(
                            colors = listOf(AitbaarBrand, AitbaarBrandHover)
                        )
                    )
                    .padding(18.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.weight(1f)
                        ) {
                            InitialsAvatar(
                                name = user.name,
                                size = 46.dp,
                                containerColor = AitbaarWhite.copy(alpha = 0.16f),
                                contentColor = AitbaarWhite
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = if (user.role == "ADMIN") "PLATFORM ADMIN" else "ORGANIZER WORKSPACE",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        color = AitbaarWhite.copy(alpha = 0.72f),
                                        letterSpacing = 1.0.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                )
                                Text(
                                    text = "Welcome, ${user.name.substringBefore(" ")}",
                                    style = MaterialTheme.typography.headlineSmall.copy(
                                        color = AitbaarWhite,
                                        fontWeight = FontWeight.Bold
                                    ),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                        if (state.pendingUploadCount > 0 || state.failedUploadCount > 0) {
                            StatusBadge(
                                text = if (state.failedUploadCount > 0) "${state.failedUploadCount} failed" else "${state.pendingUploadCount} queued",
                                tone = if (state.failedUploadCount > 0) BadgeTone.BAD else BadgeTone.WARN,
                                dot = true
                            )
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { showCreateEvent = true },
                            enabled = state.isOnline,
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = AitbaarWhite,
                                contentColor = AitbaarBrand,
                                disabledContainerColor = AitbaarWhite.copy(alpha = 0.5f),
                                disabledContentColor = AitbaarBrand
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                                .testTag("new_event_button")
                        ) {
                            Icon(Icons.Outlined.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("New Event", style = MaterialTheme.typography.labelLarge)
                        }
                        OutlinedButton(
                            onClick = { vm.refreshLiveEvents() },
                            enabled = state.isOnline && !state.liveSyncLoading,
                            shape = RoundedCornerShape(10.dp),
                            border = androidx.compose.foundation.BorderStroke(1.dp, AitbaarWhite.copy(alpha = 0.35f)),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = AitbaarWhite),
                            modifier = Modifier
                                .heightIn(min = 48.dp)
                                .testTag("refresh_events_button")
                        ) {
                            Icon(Icons.Outlined.Refresh, contentDescription = "Refresh events", modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(if (state.liveSyncLoading) "Syncing" else "Refresh", style = MaterialTheme.typography.labelLarge)
                        }
                    }
                }
            }
        }

        // KPI row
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
                    label = "Offline",
                    value = cachedCount.toString(),
                    hint = "Ready",
                    icon = Icons.Outlined.CloudDone,
                    accentColor = AitbaarOk,
                    accentSoft = AitbaarOkSoft,
                    modifier = Modifier.weight(1f)
                )
                StatCard(
                    label = "Queue",
                    value = state.pendingUploadCount.toString(),
                    hint = if (state.failedUploadCount > 0) "${state.failedUploadCount} failed" else "To upload",
                    icon = Icons.Outlined.CloudUpload,
                    accentColor = if (state.failedUploadCount > 0) AitbaarBad else if (state.pendingUploadCount > 0) AitbaarWarn else AitbaarBrand,
                    accentSoft = if (state.failedUploadCount > 0) AitbaarBadSoft else if (state.pendingUploadCount > 0) AitbaarWarnSoft else AitbaarBrandSoft,
                    modifier = Modifier.weight(1f)
                )
            }
        }

        if (state.pendingUploadCount > 0) {
            item {
                AitbaarCard(containerColor = AitbaarWarnSoft, borderColor = AitbaarWarnBorder) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                            Text(
                                "${state.pendingUploadCount} offline check-in(s) waiting",
                                style = MaterialTheme.typography.titleSmall.copy(color = AitbaarWarn, fontWeight = FontWeight.Bold)
                            )
                            Text(
                                if (state.isOnline) "Upload now to sync attendance to the server." else "Will upload automatically when back online.",
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarWarn)
                            )
                        }
                        AitbaarPrimaryButton(
                            text = if (state.isUploadingQueue) "Uploading" else "Upload",
                            onClick = { vm.uploadPending(null) },
                            enabled = state.isOnline && !state.isUploadingQueue,
                            modifier = Modifier.testTag("upload_pending_button")
                        )
                    }
                }
            }
        }

        // Check-in open now spotlight (mirrors web organizer dashboard!)
        if (liveEvents.isNotEmpty() && eventFilter == EventFilter.ALL && search.isBlank()) {
            item {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    LivePulseDot(color = AitbaarOk, size = 9.dp)
                    Text(
                        "Check-in open now",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold, color = AitbaarInk)
                    )
                    StatusBadge("${liveEvents.size} live", BadgeTone.OK)
                }
            }
            items(liveEvents, key = { "live_${it.id}" }) { evt ->
                AitbaarCard(
                    onClick = { onOpenDoorCheckIn(evt.id) },
                    containerColor = AitbaarOkSoft.copy(alpha = 0.45f),
                    borderColor = AitbaarOkBorder
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                            Text(
                                evt.name,
                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold, color = AitbaarInk),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                "${evt.presentCount} of ${evt.registrationsCount} checked in",
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            if (evt.attendanceToken.isNotBlank()) {
                                IconButton(
                                    onClick = { qrLiveEvent = evt },
                                    modifier = Modifier
                                        .border(1.dp, AitbaarOkBorder, RoundedCornerShape(10.dp))
                                        .background(AitbaarWhite, RoundedCornerShape(10.dp))
                                ) {
                                    Icon(Icons.Outlined.QrCode2, contentDescription = "Show check-in QR", tint = AitbaarOk)
                                }
                            }
                            AitbaarPrimaryButton(
                                text = "Door",
                                icon = Icons.Outlined.QrCodeScanner,
                                onClick = { onOpenDoorCheckIn(evt.id) }
                            )
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    AttendanceProgressBar(
                        present = evt.presentCount,
                        total = evt.registrationsCount,
                        trackColor = AitbaarWhite,
                        barColor = AitbaarOk
                    )
                }
            }
        }

        // Section header + search & filters
        item {
            SectionHeader(
                title = "All events",
                description = "Tap any event to view KPIs, schedule, share links, and offline guest roster.",
                trailing = {
                    TextButton(
                        onClick = {
                            ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(AitbaarConfig.organizerHomeUrl())))
                        },
                        modifier = Modifier.testTag("open_web_studio_button")
                    ) {
                        Text("Web", color = AitbaarBrand, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.width(4.dp))
                        Icon(Icons.Outlined.OpenInNew, contentDescription = null, tint = AitbaarBrand, modifier = Modifier.size(16.dp))
                    }
                }
            )
        }

        if (displayedEvents.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    AitbaarTextField(
                        value = search,
                        onValueChange = { search = it },
                        label = "Search events",
                        placeholder = "Filter by event name or city",
                        leadingIcon = Icons.Outlined.Search,
                        modifier = Modifier.testTag("search_events_input")
                    )
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        EventFilter.entries.forEach { f ->
                            val selected = eventFilter == f
                            FilterChip(
                                selected = selected,
                                onClick = { eventFilter = f },
                                label = { Text(f.label) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = AitbaarBrand,
                                    selectedLabelColor = AitbaarWhite
                                ),
                                modifier = Modifier.heightIn(min = 48.dp)
                            )
                        }
                    }
                }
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
                            icon = Icons.Outlined.Add,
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
                    description = "Try a different search keyword or switch filters.",
                    icon = Icons.Outlined.SearchOff,
                    action = {
                        AitbaarSecondaryButton(
                            text = "Reset filters",
                            onClick = {
                                search = ""
                                eventFilter = EventFilter.ALL
                            }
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
                val isOpen = event.attendanceStatus == "OPEN"
                val pct = if (event.registrationsCount > 0) {
                    ((event.presentCount * 100f) / event.registrationsCount).toInt().coerceIn(0, 100)
                } else 0

                AitbaarCard(
                    onClick = { onOpenEventDetail(event.id) },
                    modifier = Modifier.testTag("event_card_${event.id}")
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = event.name,
                                style = MaterialTheme.typography.titleMedium.copy(
                                    color = AitbaarInk,
                                    fontWeight = FontWeight.Bold
                                ),
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )
                            Spacer(Modifier.height(2.dp))
                            Text(
                                text = "${DateUtil.formatLongDate(event.dateIso)}${event.location?.let { " · $it" } ?: ""}",
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Spacer(Modifier.width(8.dp))
                        StatusBadge(
                            text = if (isOpen) "Open" else event.status,
                            tone = if (isOpen) BadgeTone.OK else BadgeTone.BRAND,
                            dot = true,
                            pulse = isOpen
                        )
                    }

                    Spacer(Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            MiniStat("Going", event.registrationsCount.toString())
                            MiniStat("Present", event.presentCount.toString())
                            MiniStat("Days", event.daysCount.toString())
                        }
                        Text(
                            text = "$pct%",
                            style = MaterialTheme.typography.labelMedium.copy(
                                color = AitbaarBrand,
                                fontWeight = FontWeight.Bold,
                                fontFeatureSettings = "tnum"
                            )
                        )
                    }
                    Spacer(Modifier.height(6.dp))
                    AttendanceProgressBar(present = event.presentCount, total = event.registrationsCount)

                    Spacer(Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (event.lastSyncedAt != null) {
                            StatusBadge(
                                text = "Offline · ${formatSyncTime(event.lastSyncedAt)}",
                                tone = BadgeTone.OK,
                                dot = true
                            )
                        } else {
                            StatusBadge("Not cached", BadgeTone.NEUTRAL)
                        }
                        if (eventPending > 0) {
                            StatusBadge("$eventPending queued", BadgeTone.WARN, dot = true)
                        }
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
                                isSyncingThis -> "Syncing"
                                event.lastSyncedAt != null -> "Sync"
                                else -> "Cache"
                            },
                            icon = Icons.Outlined.CloudDownload,
                            onClick = { vm.downloadEventRoster(event.id) },
                            enabled = state.isOnline && !isSyncingThis,
                            modifier = Modifier.testTag("download_roster_button_${event.id}")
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
            title = { Text(evt.name, fontWeight = FontWeight.Bold) },
            text = {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    StatusBadge(
                        text = if (evt.attendanceStatus == "OPEN") "Check-in Open" else "Check-in Closed",
                        tone = if (evt.attendanceStatus == "OPEN") BadgeTone.OK else BadgeTone.WARN,
                        dot = true,
                        pulse = evt.attendanceStatus == "OPEN"
                    )
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = AitbaarWhite,
                        modifier = Modifier.border(1.dp, AitbaarLine, RoundedCornerShape(14.dp))
                    ) {
                        Image(
                            bitmap = qrBitmap.asImageBitmap(),
                            contentDescription = "Check-in QR code for ${evt.name}",
                            modifier = Modifier
                                .padding(10.dp)
                                .size(210.dp)
                        )
                    }
                    Text(
                        text = url,
                        style = MaterialTheme.typography.bodySmall.copy(
                            color = AitbaarMuted,
                            fontFamily = FontFamily.Monospace
                        ),
                        textAlign = TextAlign.Center
                    )
                }
            },
            confirmButton = {
                AitbaarPrimaryButton(
                    text = "Open in Browser",
                    icon = Icons.Outlined.OpenInNew,
                    onClick = { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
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
                fontWeight = FontWeight.Bold,
                fontFeatureSettings = "tnum"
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
        title = { Text("Create Event", fontWeight = FontWeight.Bold) },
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
