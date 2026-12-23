package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.domain.CertificateType
import com.example.domain.DateUtil
import com.example.ui.AitbaarViewModel
import com.example.ui.MainUiState
import com.example.ui.components.*
import com.example.ui.theme.*

@Composable
fun IssuedCertificatesScreen(
    state: MainUiState,
    vm: AitbaarViewModel,
    onBack: () -> Unit,
    onVerify: (String) -> Unit
) {
    val context = LocalContext.current
    var search by remember { mutableStateOf("") }
    var revokeTargetId by remember { mutableStateOf<String?>(null) }

    val certs = remember(state.snapshot.certificates, search) {
        state.snapshot.certificates.filter { c ->
            val p = state.snapshot.participantById(c.participantId)
            val e = state.snapshot.events.find { it.id == c.eventId }
            search.isBlank() ||
                c.certificateId.contains(search, true) ||
                p?.name.orEmpty().contains(search, true) ||
                e?.name.orEmpty().contains(search, true)
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            TextButton(onClick = onBack, contentPadding = PaddingValues(horizontal = 4.dp)) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(4.dp))
                Text("Back")
            }
            SectionHeader(
                title = "Issued certificates",
                description = "Revoked certificates are never erased — their verification page shows as revoked."
            )
            Spacer(Modifier.height(8.dp))
            AitbaarTextField(search, { search = it }, "Search ID, participant, or event", leadingIcon = Icons.Outlined.Search)
        }

        if (certs.isEmpty()) {
            item { EmptyStateCard("No certificates issued yet", icon = Icons.Outlined.WorkspacePremium) }
        } else {
            items(certs, key = { it.id }) { cert ->
                val p = state.snapshot.participantById(cert.participantId)
                val e = state.snapshot.events.find { it.id == cert.eventId }
                val revoked = cert.status == "REVOKED"
                AitbaarCard(contentPadding = PaddingValues(14.dp)) {
                    Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.Top) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(cert.certificateId, style = MaterialTheme.typography.titleSmall.copy(fontFamily = FontFamily.Monospace, color = AitbaarBrand, fontWeight = FontWeight.Bold))
                            Text(p?.name ?: "Participant", style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium))
                            Text("${e?.name ?: "Event"} · ${CertificateType.valueOf(cert.certificateType).label}", style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                            Text("Issued ${DateUtil.formatDateFromMillis(cert.issuedAt)}", style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted))
                        }
                        StatusBadge(if (revoked) "Revoked" else "Valid", if (revoked) BadgeTone.BAD else BadgeTone.OK)
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        AitbaarSecondaryButton("PDF", icon = Icons.Outlined.PictureAsPdf, onClick = { vm.shareCertificatePdf(context, cert) }, modifier = Modifier.weight(1f))
                        AitbaarSecondaryButton("Verify", icon = Icons.Outlined.Verified, onClick = { onVerify(cert.certificateId) }, modifier = Modifier.weight(1f))
                        if (!revoked) {
                            IconButton(onClick = { revokeTargetId = cert.certificateId }) {
                                Icon(Icons.Outlined.Block, contentDescription = "Revoke certificate", tint = AitbaarBad)
                            }
                        }
                    }
                }
            }
        }
    }

    revokeTargetId?.let { target ->
        AlertDialog(
            onDismissRequest = { revokeTargetId = null },
            containerColor = AitbaarWhite,
            title = { Text("Revoke certificate?") },
            text = { Text("$target will remain on record but its public verification page will show Certificate Revoked.") },
            confirmButton = {
                AitbaarDangerButton("Revoke", onClick = {
                    vm.revokeCertificate(target)
                    revokeTargetId = null
                })
            },
            dismissButton = { TextButton(onClick = { revokeTargetId = null }) { Text("Cancel") } }
        )
    }
}

@Composable
fun AdminWorkspaceScreen(
    state: MainUiState,
    vm: AitbaarViewModel,
    onBack: () -> Unit,
    onOpenCertificates: () -> Unit
) {
    val snap = state.snapshot
    val organizers = snap.users.filter { it.role == "HOST" }
    val suspendedCount = organizers.count { it.suspendedAt != null }
    val tabs = listOf("Overview", "Organizers", "Audit Logs")
    var selectedTab by remember { mutableIntStateOf(0) }
    var suspendTarget by remember { mutableStateOf<Pair<String, String>?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite)
    ) {
        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp)) {
            TextButton(onClick = onBack, contentPadding = PaddingValues(horizontal = 4.dp)) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(4.dp))
                Text("Back")
            }
            Text("Platform Admin", style = MaterialTheme.typography.headlineMedium)
            Text("Oversee organizers, events, certificates, and immutable audit logs.", style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
        }

        TabRow(selectedTabIndex = selectedTab, containerColor = AitbaarWhite, contentColor = AitbaarBrand) {
            tabs.forEachIndexed { idx, label ->
                Tab(selected = selectedTab == idx, onClick = { selectedTab = idx }, text = { Text(label) })
            }
        }

        when (selectedTab) {
            0 -> LazyColumn(
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        StatCard("Organizers", "${organizers.size}", hint = if (suspendedCount > 0) "$suspendedCount suspended" else null, icon = Icons.Outlined.Groups, modifier = Modifier.weight(1f))
                        StatCard("Events", "${snap.events.size}", hint = "${snap.events.count { it.attendanceStatus == "OPEN" }} live", icon = Icons.Outlined.Event, modifier = Modifier.weight(1f))
                    }
                }
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        StatCard("Check-ins", "${snap.attendances.size}", icon = Icons.Outlined.HowToReg, modifier = Modifier.weight(1f))
                        StatCard("Certificates", "${snap.certificates.size}", hint = "${snap.certificates.count { it.status == "REVOKED" }} revoked", icon = Icons.Outlined.WorkspacePremium, modifier = Modifier.weight(1f))
                    }
                }
                item {
                    AitbaarSecondaryButton("Review All Issued Certificates", icon = Icons.Outlined.WorkspacePremium, onClick = onOpenCertificates, modifier = Modifier.fillMaxWidth())
                }
                item {
                    SectionHeader(title = "Recent audit activity")
                }
                items(snap.auditLogs.take(8), key = { it.id }) { log ->
                    AuditLogRow(log)
                }
            }
            1 -> LazyColumn(
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                items(organizers, key = { it.id }) { org ->
                    val suspended = org.suspendedAt != null
                    val evtCount = snap.events.count { it.createdById == org.id }
                    AitbaarCard(contentPadding = PaddingValues(14.dp)) {
                        Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.Top) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(org.name, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold))
                                Text(org.email, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                                Text("$evtCount event(s)", style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted))
                            }
                            StatusBadge(if (suspended) "Suspended" else "Active", if (suspended) BadgeTone.BAD else BadgeTone.OK)
                        }
                        Spacer(Modifier.height(10.dp))
                        if (suspended) {
                            AitbaarPrimaryButton("Reactivate Account", onClick = { vm.setOrganizerSuspended(org.id, false, null) }, modifier = Modifier.fillMaxWidth())
                        } else {
                            AitbaarDangerButton("Suspend Account", onClick = { suspendTarget = org.id to org.name }, modifier = Modifier.fillMaxWidth())
                        }
                    }
                }
            }
            2 -> LazyColumn(
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                item {
                    NoticeBanner("Audit logs are append-only and cannot be edited or deleted.", BadgeTone.BRAND, Icons.Outlined.History)
                }
                items(snap.auditLogs, key = { it.id }) { log ->
                    AuditLogRow(log)
                }
            }
        }
    }

    suspendTarget?.let { (uid, uname) ->
        var reason by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { suspendTarget = null },
            containerColor = AitbaarWhite,
            title = { Text("Suspend $uname?") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("They will not be able to sign in and their check-in links will go offline.", style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                    AitbaarTextField(reason, { reason = it }, "Reason (optional)")
                }
            },
            confirmButton = {
                AitbaarDangerButton("Suspend", onClick = {
                    vm.setOrganizerSuspended(uid, true, reason)
                    suspendTarget = null
                })
            },
            dismissButton = { TextButton(onClick = { suspendTarget = null }) { Text("Cancel") } }
        )
    }
}

@Composable
private fun AuditLogRow(log: com.example.data.local.AuditLogEntity) {
    AitbaarCard(contentPadding = PaddingValues(12.dp)) {
        Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
            StatusBadge(log.action.replace("_", " ").lowercase(), BadgeTone.BRAND)
            Text(DateUtil.formatDateTime(log.createdAt), style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted))
        }
        Spacer(Modifier.height(4.dp))
        Text("${log.actorName} · ${log.entityType}", style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium))
        if (!log.metadata.isNullOrBlank()) {
            Text(log.metadata, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
        }
    }
}
