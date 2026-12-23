package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.example.ui.AitbaarViewModel
import com.example.ui.MainUiState
import com.example.ui.components.*
import com.example.ui.theme.*

@Composable
fun CheckInScreen(
    prefillToken: String?,
    state: MainUiState,
    vm: AitbaarViewModel
) {
    val openEvents = state.snapshot.events.filter { it.attendanceStatus == "OPEN" }
    var token by remember(prefillToken) {
        mutableStateOf(prefillToken ?: openEvents.firstOrNull()?.attendanceToken ?: "")
    }
    var email by remember { mutableStateOf("") }
    var feedback by remember { mutableStateOf<Pair<Boolean, String>?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        SectionHeader(
            eyebrow = "Self Check-In",
            title = "Mark your attendance",
            description = "Enter the event's check-in code and the email address you registered with."
        )

        if (openEvents.isNotEmpty()) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Open right now", style = MaterialTheme.typography.labelMedium.copy(color = AitbaarMuted))
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    openEvents.forEach { evt ->
                        val openDay = state.snapshot.daysFor(evt.id).firstOrNull { it.attendanceStatus == "OPEN" }
                        val evtToken = if (evt.checkInMode == "DAY_LINKS" && openDay?.attendanceToken != null) {
                            openDay.attendanceToken
                        } else evt.attendanceToken
                        FilterChip(
                            selected = token == evtToken,
                            onClick = {
                                token = evtToken
                                feedback = null
                            },
                            label = {
                                val daySuffix = if (openDay != null && state.snapshot.daysFor(evt.id).size > 1) {
                                    " · Day ${openDay.dayNumber}"
                                } else ""
                                Text("${evt.name}$daySuffix")
                            },
                            leadingIcon = { Icon(Icons.Outlined.RadioButtonChecked, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            modifier = Modifier.heightIn(min = 48.dp)
                        )
                    }
                }
            }
        }

        AitbaarCard {
            AitbaarTextField(
                value = token,
                onValueChange = { token = it; feedback = null },
                label = "Attendance link / token",
                placeholder = "e.g. devSeedToken01",
                leadingIcon = Icons.Outlined.QrCode2
            )
            Spacer(Modifier.height(12.dp))
            AitbaarTextField(
                value = email,
                onValueChange = { email = it; feedback = null },
                label = "Registered email",
                placeholder = "ali.khan@example.com",
                leadingIcon = Icons.Outlined.Email
            )
            Spacer(Modifier.height(12.dp))
            Text("Quick fill sample attendee:", style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted))
            Spacer(Modifier.height(6.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                listOf("adnan@example.com" to "Adnan (absent)", "ali.khan@example.com" to "Ali (present)").forEach { (e, label) ->
                    AssistChip(
                        onClick = { email = e; feedback = null },
                        label = { Text(label) },
                        modifier = Modifier.heightIn(min = 48.dp)
                    )
                }
            }
            Spacer(Modifier.height(14.dp))
            AitbaarPrimaryButton(
                text = "Mark Present",
                onClick = {
                    vm.checkIn(token, email) { ok, msg ->
                        feedback = ok to msg
                    }
                },
                icon = Icons.Outlined.CheckCircle,
                modifier = Modifier.fillMaxWidth()
            )
        }

        feedback?.let { (ok, msg) ->
            NoticeBanner(
                text = msg,
                tone = if (ok) BadgeTone.OK else BadgeTone.BAD,
                icon = if (ok) Icons.Outlined.CheckCircle else Icons.Outlined.ErrorOutline
            )
        }

        NoticeBanner(
            text = "Only confirmed (Going) guests can check in. Each participant is marked present once per day.",
            tone = BadgeTone.NEUTRAL
        )
    }
}
