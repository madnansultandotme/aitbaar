package digital.zeppelinlabs.aitbaar

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.filled.Event
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.outlined.Event
import androidx.compose.material.icons.outlined.Sync
import androidx.compose.material.icons.outlined.Verified
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import digital.zeppelinlabs.aitbaar.ui.AitbaarViewModel
import digital.zeppelinlabs.aitbaar.ui.components.AitbaarBrandLogo
import digital.zeppelinlabs.aitbaar.ui.components.AitbaarDangerButton
import digital.zeppelinlabs.aitbaar.ui.components.BadgeTone
import digital.zeppelinlabs.aitbaar.ui.components.StatusBadge
import digital.zeppelinlabs.aitbaar.ui.screens.AuthScreen
import digital.zeppelinlabs.aitbaar.ui.screens.DoorCheckInScreen
import digital.zeppelinlabs.aitbaar.ui.screens.OrganizerWorkspaceScreen
import digital.zeppelinlabs.aitbaar.ui.screens.SyncCenterScreen
import digital.zeppelinlabs.aitbaar.ui.screens.VerifyScreen
import digital.zeppelinlabs.aitbaar.ui.theme.*

private enum class AppTab(
    val label: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val testTag: String
) {
    EVENTS("Events", Icons.Filled.Event, Icons.Outlined.Event, "nav_tab_events"),
    SYNC("Sync", Icons.Filled.Sync, Icons.Outlined.Sync, "nav_tab_sync"),
    VERIFY("Verify", Icons.Filled.Verified, Icons.Outlined.Verified, "nav_tab_verify")
}

class MainActivity : ComponentActivity() {
    private val viewModel: AitbaarViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            AitbaarTheme {
                val state by viewModel.uiState.collectAsStateWithLifecycle()
                val snackbarHostState = remember { SnackbarHostState() }

                var currentTab by remember { mutableStateOf(AppTab.EVENTS) }
                var activeDoorEventId by remember { mutableStateOf<String?>(null) }
                var showPublicVerify by remember { mutableStateOf(false) }
                var showSignOutConfirm by remember { mutableStateOf(false) }

                LaunchedEffect(state.snackbarMessage) {
                    state.snackbarMessage?.let { msg ->
                        snackbarHostState.showSnackbar(msg)
                        viewModel.consumeMessage()
                    }
                }

                // Reset authenticated navigation cleanly whenever user signs out
                LaunchedEffect(state.activeUser) {
                    if (state.activeUser == null) {
                        activeDoorEventId = null
                        currentTab = AppTab.EVENTS
                    } else {
                        showPublicVerify = false
                    }
                }

                when {
                    // 1. Initial session restoration splash
                    !state.initialized -> {
                        Surface(
                            modifier = Modifier.fillMaxSize(),
                            color = AitbaarWhite
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .systemBarsPadding(),
                                verticalArrangement = Arrangement.Center,
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                AitbaarBrandLogo(iconSize = 48.dp)
                                Spacer(Modifier.height(20.dp))
                                CircularProgressIndicator(color = AitbaarBrand)
                            }
                        }
                    }

                    // 2. Unauthenticated flow — NO bottom navigation bar or organizer chrome
                    state.activeUser == null -> {
                        Scaffold(
                            containerColor = AitbaarWhite,
                            snackbarHost = { SnackbarHost(snackbarHostState) }
                        ) { innerPadding ->
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(innerPadding)
                            ) {
                                if (showPublicVerify) {
                                    BackHandler { showPublicVerify = false }
                                    VerifyScreen(
                                        state = state,
                                        vm = viewModel,
                                        onBack = { showPublicVerify = false }
                                    )
                                } else {
                                    AuthScreen(
                                        vm = viewModel,
                                        onSignedIn = {
                                            currentTab = AppTab.EVENTS
                                            activeDoorEventId = null
                                            showPublicVerify = false
                                        },
                                        onOpenPublicVerify = {
                                            showPublicVerify = true
                                        }
                                    )
                                }
                            }
                        }
                    }

                    // 3. Authenticated full-screen Door Check-In flow (no top/bottom chrome)
                    activeDoorEventId != null -> {
                        BackHandler { activeDoorEventId = null }
                        Scaffold(
                            containerColor = AitbaarWhite,
                            snackbarHost = { SnackbarHost(snackbarHostState) }
                        ) { innerPadding ->
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(innerPadding)
                            ) {
                                DoorCheckInScreen(
                                    eventId = activeDoorEventId!!,
                                    state = state,
                                    vm = viewModel,
                                    onBack = { activeDoorEventId = null }
                                )
                            }
                        }
                    }

                    // 4. Authenticated Organizer Workspace (Events / Sync / Verify)
                    else -> {
                        BackHandler(enabled = currentTab != AppTab.EVENTS) {
                            currentTab = AppTab.EVENTS
                        }

                        val queueAlertCount = state.pendingUploadCount + state.failedUploadCount

                        @OptIn(ExperimentalMaterial3Api::class)
                        Scaffold(
                            containerColor = AitbaarWhite,
                            snackbarHost = { SnackbarHost(snackbarHostState) },
                            topBar = {
                                Surface(
                                    color = AitbaarWhite,
                                    tonalElevation = 0.dp,
                                    shadowElevation = 0.dp
                                ) {
                                    Column {
                                        TopAppBar(
                                            title = { AitbaarBrandLogo(iconSize = 28.dp) },
                                            colors = TopAppBarDefaults.topAppBarColors(
                                                containerColor = AitbaarWhite
                                            ),
                                            actions = {
                                                StatusBadge(
                                                    text = if (state.isOnline) "Online" else "Offline",
                                                    tone = if (state.isOnline) BadgeTone.OK else BadgeTone.WARN
                                                )
                                                Spacer(Modifier.width(4.dp))
                                                IconButton(
                                                    onClick = {
                                                        if (queueAlertCount > 0) {
                                                            showSignOutConfirm = true
                                                        } else {
                                                            viewModel.signOut {
                                                                activeDoorEventId = null
                                                                currentTab = AppTab.EVENTS
                                                            }
                                                        }
                                                    },
                                                    modifier = Modifier.testTag("sign_out_button")
                                                ) {
                                                    Icon(
                                                        imageVector = Icons.AutoMirrored.Outlined.Logout,
                                                        contentDescription = "Sign out",
                                                        tint = AitbaarMuted
                                                    )
                                                }
                                            }
                                        )
                                        HorizontalDivider(color = AitbaarLine)
                                    }
                                }
                            },
                            bottomBar = {
                                Column {
                                    HorizontalDivider(color = AitbaarLine)
                                    NavigationBar(
                                        containerColor = AitbaarWhite,
                                        tonalElevation = 0.dp
                                    ) {
                                        AppTab.entries.forEach { tab ->
                                            val selected = currentTab == tab
                                            NavigationBarItem(
                                                selected = selected,
                                                onClick = { currentTab = tab },
                                                modifier = Modifier.testTag(tab.testTag),
                                                icon = {
                                                    val icon = if (selected) tab.selectedIcon else tab.unselectedIcon
                                                    if (tab == AppTab.SYNC && queueAlertCount > 0) {
                                                        BadgedBox(
                                                            badge = {
                                                                Badge(
                                                                    containerColor = if (state.failedUploadCount > 0) AitbaarBad else AitbaarWarn,
                                                                    contentColor = AitbaarWhite
                                                                ) {
                                                                    Text(if (queueAlertCount > 99) "99+" else "$queueAlertCount")
                                                                }
                                                            }
                                                        ) {
                                                            Icon(
                                                                imageVector = icon,
                                                                contentDescription = "${tab.label} ($queueAlertCount pending)"
                                                            )
                                                        }
                                                    } else {
                                                        Icon(
                                                            imageVector = icon,
                                                            contentDescription = tab.label
                                                        )
                                                    }
                                                },
                                                label = { Text(tab.label, maxLines = 1) },
                                                colors = NavigationBarItemDefaults.colors(
                                                    selectedIconColor = AitbaarBrand,
                                                    selectedTextColor = AitbaarBrand,
                                                    indicatorColor = AitbaarBrandSoft,
                                                    unselectedIconColor = AitbaarMuted,
                                                    unselectedTextColor = AitbaarMuted
                                                )
                                            )
                                        }
                                    }
                                }
                            }
                        ) { innerPadding ->
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(AitbaarWhite)
                                    .padding(innerPadding)
                            ) {
                                when (currentTab) {
                                    AppTab.EVENTS -> OrganizerWorkspaceScreen(
                                        state = state,
                                        vm = viewModel,
                                        onOpenDoorCheckIn = { eventId ->
                                            activeDoorEventId = eventId
                                        }
                                    )
                                    AppTab.SYNC -> SyncCenterScreen(
                                        state = state,
                                        vm = viewModel,
                                        onOpenDoorCheckIn = { eventId ->
                                            activeDoorEventId = eventId
                                        }
                                    )
                                    AppTab.VERIFY -> VerifyScreen(
                                        state = state,
                                        vm = viewModel
                                    )
                                }
                            }
                        }
                    }
                }

                if (showSignOutConfirm) {
                    val unsynced = state.pendingUploadCount + state.failedUploadCount
                    AlertDialog(
                        onDismissRequest = { showSignOutConfirm = false },
                        containerColor = AitbaarWhite,
                        title = { Text("Unsynced check-ins") },
                        text = {
                            Text(
                                "You have $unsynced check-in change(s) not yet uploaded to the server. Signing out clears the offline cache and discards unsynced changes."
                            )
                        },
                        confirmButton = {
                            AitbaarDangerButton(
                                text = "Sign out anyway",
                                onClick = {
                                    showSignOutConfirm = false
                                    viewModel.signOut {
                                        activeDoorEventId = null
                                        currentTab = AppTab.EVENTS
                                    }
                                }
                            )
                        },
                        dismissButton = {
                            TextButton(onClick = {
                                showSignOutConfirm = false
                                currentTab = AppTab.SYNC
                            }) {
                                Text("Review Sync Queue")
                            }
                        }
                    )
                }
            }
        }
    }
}
