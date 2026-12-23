package digital.zeppelinlabs.aitbaar.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import digital.zeppelinlabs.aitbaar.ui.AitbaarViewModel
import digital.zeppelinlabs.aitbaar.ui.MainUiState
import digital.zeppelinlabs.aitbaar.ui.components.*
import digital.zeppelinlabs.aitbaar.ui.theme.*
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun SyncCenterScreen(
    state: MainUiState,
    vm: AitbaarViewModel,
    onOpenDoorCheckIn: (String) -> Unit
) {
    val cachedCount = state.offlineEvents.count { it.lastSyncedAt != null }
    val pending = state.allPendingMutations.filter { it.syncState == "PENDING" }
    val failed = state.allPendingMutations.filter { it.syncState == "FAILED" }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            SectionHeader(
                eyebrow = "Offline Sync",
                title = "Sync & Upload Queue",
                description = "Check-ins saved offline upload automatically when connectivity returns."
            )
        }

        // Status KPI row
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                StatCard(
                    label = "Cached",
                    value = "$cachedCount/${state.offlineEvents.size}",
                    hint = "Events ready",
                    icon = Icons.Outlined.CloudDone,
                    modifier = Modifier.weight(1f)
                )
                StatCard(
                    label = "Pending",
                    value = "${pending.size}",
                    hint = "To upload",
                    icon = Icons.Outlined.CloudUpload,
                    modifier = Modifier.weight(1f)
                )
                StatCard(
                    label = "Failed",
                    value = "${failed.size}",
                    hint = "Need review",
                    icon = Icons.Outlined.ErrorOutline,
                    modifier = Modifier.weight(1f)
                )
            }
        }

        // Actions
        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                AitbaarPrimaryButton(
                    text = if (state.isUploadingQueue) "Uploading..." else "Upload All Now",
                    icon = Icons.Outlined.CloudUpload,
                    onClick = { vm.uploadPending(null) },
                    enabled = state.isOnline && !state.isUploadingQueue && pending.isNotEmpty()
                )
                AitbaarSecondaryButton(
                    text = if (state.liveSyncLoading) "Refreshing..." else "Refresh Events",
                    icon = Icons.Outlined.Refresh,
                    onClick = { vm.refreshLiveEvents() },
                    enabled = state.isOnline && !state.liveSyncLoading
                )
            }
        }

        if (!state.isOnline) {
            item {
                NoticeBanner(
                    text = "Offline mode active. Keep checking guests in — changes stay safely queued on this device until connection returns.",
                    tone = BadgeTone.WARN,
                    icon = Icons.Outlined.WifiOff
                )
            }
        }

        // Pending / Failed Queue Section
        item {
            SectionHeader(
                title = "Outbound Check-in Queue",
                description = if (state.allPendingMutations.isEmpty()) "All local check-ins are synced with the server." else "${state.allPendingMutations.size} record(s) awaiting sync or review."
            )
        }

        if (state.allPendingMutations.isEmpty()) {
            item {
                AitbaarCard(containerColor = AitbaarOkSoft.copy(alpha = 0.45f), borderColor = AitbaarOkBorder) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Outlined.CheckCircle, contentDescription = null, tint = AitbaarOk)
                        Text(
                            "Everything is up to date with aitbaar.zebuilderspakistan.tech.",
                            style = MaterialTheme.typography.bodyMedium.copy(color = AitbaarOk, fontWeight = FontWeight.Medium)
                        )
                    }
                }
            }
        } else {
            items(state.allPendingMutations, key = { it.clientMutationId }) { m ->
                val eventName = state.offlineEvents.find { it.id == m.eventId }?.name ?: "Event"
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = if (m.syncState == "FAILED") AitbaarBadSoft else AitbaarSurface,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(m.guestName, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold))
                            StatusBadge(
                                text = if (m.syncState == "FAILED") "Failed" else if (m.present) "Present · Queued" else "Undo · Queued",
                                tone = if (m.syncState == "FAILED") BadgeTone.BAD else BadgeTone.WARN
                            )
                        }
                        Text(
                            "$eventName · ${m.guestEmail}",
                            style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                        )
                        Text(
                            "Recorded ${formatSyncCenterTime(m.recordedAtMs)}",
                            style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted)
                        )
                        m.lastError?.let {
                            Text(it, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarBad))
                        }
                        if (m.syncState == "FAILED") {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                TextButton(onClick = { vm.retryFailedSync(m.eventId) }) {
                                    Text("Retry", color = AitbaarBrand)
                                }
                                TextButton(onClick = { vm.clearFailedSync(m.eventId) }) {
                                    Text("Clear Failed", color = AitbaarBad)
                                }
                            }
                        }
                    }
                }
            }
        }

        // Event offline roster cache list
        item {
            Spacer(Modifier.height(4.dp))
            SectionHeader(
                title = "Offline Event Rosters",
                description = "Download rosters while online so check-in works reliably in low-signal venues."
            )
        }

        if (state.offlineEvents.isEmpty()) {
            item {
                EmptyStateCard(
                    title = "No events synced yet",
                    description = "Refresh while online to fetch your events from aitbaar.zebuilderspakistan.tech.",
                    icon = Icons.Outlined.Event
                )
            }
        } else {
            items(state.offlineEvents, key = { "cache_${it.id}" }) { evt ->
                val isDownloading = state.syncingEventId == evt.id
                AitbaarCard(contentPadding = PaddingValues(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                            Text(evt.name, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold))
                            Text(
                                text = evt.lastSyncedAt?.let {
                                    "${evt.registrationsCount} confirmed · Synced ${formatSyncCenterTime(it)}"
                                } ?: "Not downloaded for offline yet",
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            AitbaarSecondaryButton(
                                text = if (isDownloading) "..." else if (evt.lastSyncedAt != null) "Sync" else "Download",
                                icon = Icons.Outlined.CloudDownload,
                                onClick = { vm.downloadEventRoster(evt.id) },
                                enabled = state.isOnline && !isDownloading
                            )
                            IconButton(onClick = { onOpenDoorCheckIn(evt.id) }) {
                                Icon(Icons.Outlined.QrCodeScanner, contentDescription = "Open Door Check-In", tint = AitbaarBrand)
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun formatSyncCenterTime(millis: Long): String {
    val sdf = SimpleDateFormat("MMM d, HH:mm", Locale.US)
    return sdf.format(Date(millis))
}
