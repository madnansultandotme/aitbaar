package digital.zeppelinlabs.aitbaar.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import digital.zeppelinlabs.aitbaar.data.remote.AitbaarRemoteClient
import digital.zeppelinlabs.aitbaar.data.repository.VerifiedCertificateInfo
import digital.zeppelinlabs.aitbaar.domain.AitbaarConfig
import digital.zeppelinlabs.aitbaar.domain.CertificateStatus
import digital.zeppelinlabs.aitbaar.domain.CertificateType
import digital.zeppelinlabs.aitbaar.domain.DateUtil
import digital.zeppelinlabs.aitbaar.ui.AitbaarViewModel
import digital.zeppelinlabs.aitbaar.ui.MainUiState
import digital.zeppelinlabs.aitbaar.ui.components.*
import digital.zeppelinlabs.aitbaar.ui.theme.*
import kotlinx.coroutines.launch

@Composable
fun VerifyScreen(
    prefillId: String? = null,
    state: MainUiState,
    @Suppress("UNUSED_PARAMETER") vm: AitbaarViewModel,
    onBack: (() -> Unit)? = null
) {
    val scope = rememberCoroutineScope()
    var query by remember(prefillId) { mutableStateOf(prefillId.orEmpty()) }
    var isLoading by remember { mutableStateOf(false) }
    var outcome by remember { mutableStateOf<AitbaarRemoteClient.RemoteVerifyResult?>(null) }

    fun runVerify(id: String) {
        val clean = id.trim()
        if (clean.isEmpty()) return
        isLoading = true
        outcome = null
        scope.launch {
            outcome = AitbaarRemoteClient.verifyCertificate(clean)
            isLoading = false
        }
    }

    LaunchedEffect(prefillId) {
        if (!prefillId.isNullOrBlank()) {
            runVerify(prefillId)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite)
            .let { if (onBack != null) it.safeDrawingPadding() else it }
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        if (onBack != null) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                IconButton(onClick = onBack, modifier = Modifier.testTag("verify_back_button")) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back to sign in", tint = AitbaarInk)
                }
                Text("Back to Sign In", style = MaterialTheme.typography.titleSmall.copy(color = AitbaarMuted))
            }
        }

        SectionHeader(
            eyebrow = "Live Verification",
            title = "Verify a certificate",
            description = "Checks aitbaar.zebuilderspakistan.tech directly. Only public fields are shown — emails and phone numbers stay private."
        )

        if (!state.isOnline) {
            NoticeBanner(
                text = "You are offline. Live certificate verification requires an internet connection.",
                tone = BadgeTone.WARN,
                icon = Icons.Outlined.WifiOff
            )
        }

        AitbaarCard {
            AitbaarTextField(
                value = query,
                onValueChange = {
                    query = it.uppercase()
                    outcome = null
                },
                label = "Certificate ID",
                placeholder = "CERT-HKD-2026-000001",
                supportingText = "Format: CERT-CODE-YYYY-000001",
                leadingIcon = Icons.Outlined.QrCodeScanner,
                modifier = Modifier.testTag("verify_id_input")
            )
            Spacer(Modifier.height(14.dp))
            AitbaarPrimaryButton(
                text = if (isLoading) "Checking server..." else "Verify Certificate",
                onClick = { runVerify(query) },
                enabled = !isLoading && query.isNotBlank() && state.isOnline,
                icon = Icons.Outlined.Verified,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("verify_submit_button")
            )
        }

        if (isLoading) {
            Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = AitbaarBrand)
            }
        }

        when (val res = outcome) {
            is AitbaarRemoteClient.RemoteVerifyResult.NotFound -> {
                AitbaarCard(borderColor = AitbaarBadBorder, containerColor = AitbaarBadSoft) {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Outlined.ErrorOutline, contentDescription = null, tint = AitbaarBad, modifier = Modifier.size(28.dp))
                        Column {
                            Text("Certificate not found", style = MaterialTheme.typography.titleLarge.copy(color = AitbaarBad))
                            Text(
                                "Check the ID and try again. Only issued certificates on aitbaar.zebuilderspakistan.tech appear here.",
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarBad)
                            )
                        }
                    }
                }
            }
            is AitbaarRemoteClient.RemoteVerifyResult.Error -> {
                NoticeBanner(
                    text = res.message,
                    tone = BadgeTone.WARN,
                    icon = Icons.Outlined.CloudOff
                )
            }
            is AitbaarRemoteClient.RemoteVerifyResult.Found -> {
                VerifiedCertificateCard(res.info)
            }
            null -> Unit
        }
    }
}

@Composable
private fun VerifiedCertificateCard(info: VerifiedCertificateInfo) {
    val ctx = LocalContext.current
    val revoked = info.status == CertificateStatus.REVOKED
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.5.dp, if (revoked) AitbaarBadBorder else AitbaarOkBorder, RoundedCornerShape(12.dp)),
        shape = RoundedCornerShape(12.dp),
        color = AitbaarWhite
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(if (revoked) AitbaarBadSoft else AitbaarOkSoft)
                    .padding(horizontal = 20.dp, vertical = 18.dp)
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = if (revoked) Icons.Outlined.Block else Icons.Outlined.Verified,
                        contentDescription = null,
                        tint = if (revoked) AitbaarBad else AitbaarOk,
                        modifier = Modifier.size(32.dp)
                    )
                    Column {
                        Text(
                            text = if (revoked) "Certificate Revoked" else "Certificate Verified",
                            style = MaterialTheme.typography.headlineSmall.copy(
                                color = if (revoked) AitbaarBad else AitbaarOk,
                                fontWeight = FontWeight.SemiBold
                            )
                        )
                        if (revoked) {
                            Text(
                                "This certificate is no longer valid.",
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarBad)
                            )
                        }
                    }
                }
            }
            Column(modifier = Modifier.padding(horizontal = 20.dp, vertical = 12.dp)) {
                VerifyRow("Participant", info.participantName)
                VerifyRow("Event", info.eventName)
                VerifyRow("Certificate Type", info.certificateType.label)
                if (info.certificateType == CertificateType.COMPLETION && info.daysAttended != null) {
                    VerifyRow("Attended", "${info.daysAttended} of ${info.totalDays} days")
                }
                if (info.certificateType == CertificateType.PARTICIPATION && info.dayNumber != null && info.totalDays > 1) {
                    VerifyRow(
                        "Day",
                        listOfNotNull(
                            "Day ${info.dayNumber} of ${info.totalDays}",
                            info.dayLabel,
                            info.dayDateIso?.let { DateUtil.formatLongDate(it) }
                        ).joinToString(" · ")
                    )
                }
                VerifyRow("Issued", DateUtil.formatDateFromMillis(info.issuedAt))
                VerifyRow("Certificate ID", info.certificateId, mono = true, showDivider = false)
            }
            Box(modifier = Modifier.padding(start = 20.dp, end = 20.dp, bottom = 16.dp)) {
                AitbaarSecondaryButton(
                    text = "Open Verification Page on Web",
                    icon = Icons.Outlined.OpenInNew,
                    onClick = {
                        ctx.startActivity(
                            Intent(Intent.ACTION_VIEW, Uri.parse(AitbaarConfig.verifyUrl(info.certificateId)))
                        )
                    },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }
}

@Composable
private fun VerifyRow(label: String, value: String, mono: Boolean = false, showDivider: Boolean = true) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(vertical = 10.dp)) {
            Text(label.uppercase(), style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted))
            Spacer(Modifier.height(2.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.titleMedium.copy(
                    color = AitbaarInk,
                    fontFamily = if (mono) FontFamily.Monospace else null
                )
            )
        }
        if (showDivider) HorizontalDivider(color = AitbaarLine)
    }
}
