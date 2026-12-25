package digital.zeppelinlabs.aitbaar

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.automirrored.outlined.OpenInNew
import androidx.compose.material.icons.filled.Event
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import digital.zeppelinlabs.aitbaar.domain.AitbaarConfig
import digital.zeppelinlabs.aitbaar.ui.AitbaarViewModel
import digital.zeppelinlabs.aitbaar.ui.components.AitbaarBrandLogo
import digital.zeppelinlabs.aitbaar.ui.components.AitbaarDangerButton
import digital.zeppelinlabs.aitbaar.ui.components.BadgeTone
import digital.zeppelinlabs.aitbaar.ui.components.InitialsAvatar
import digital.zeppelinlabs.aitbaar.ui.components.StatusBadge
import digital.zeppelinlabs.aitbaar.ui.screens.AuthScreen
import digital.zeppelinlabs.aitbaar.ui.screens.DoorCheckInScreen
import digital.zeppelinlabs.aitbaar.ui.screens.EventDetailScreen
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

    @OptIn(ExperimentalMaterial3Api::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            AitbaarTheme {
                val state by viewModel.uiState.collectAsStateWithLifecycle()
                val snackbarHostState = remember { SnackbarHostState() }
                val ctx = LocalContext.current

                var currentTab by remember { mutableStateOf(AppTab.EVENTS) }
                var activeDetailEventId by remember { mutableStateOf<String?>(null) }
                var activeDoorEventId by remember { mutableStateOf<String?>(null) }
                var showPublicVerify by remember { mutableStateOf(false) }
                var showAccountSheet by remember { mutableStateOf(false) }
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
                        activeDetailEventId = null
                        showAccountSheet = false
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
                                            activeDetailEventId = null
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

                    // 3. Authenticated full-screen Door Check-In flow (returns to EventDetail if set)
                    activeDoorEventId != null -> {
                        BackHandler { activeDoorEventId = null }
                        Scaffold(
                            containerColor = AitbaarCanvas,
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

                    // 4. Authenticated native Event Detail Hub
                    activeDetailEventId != null -> {
                        BackHandler { activeDetailEventId = null }
                        Scaffold(
                            containerColor = AitbaarCanvas,
                            snackbarHost = { SnackbarHost(snackbarHostState) }
                        ) { innerPadding ->
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(innerPadding)
                            ) {
                                EventDetailScreen(
                                    eventId = activeDetailEventId!!,
                                    state = state,
                                    vm = viewModel,
                                    onBack = { activeDetailEventId = null },
                                    onOpenDoorCheckIn = { eventId ->
                                        activeDoorEventId = eventId
                                    }
                                )
                            }
                        }
                    }

                    // 5. Authenticated Organizer Workspace (Events / Sync / Verify)
                    else -> {
                        BackHandler(enabled = currentTab != AppTab.EVENTS) {
                            currentTab = AppTab.EVENTS
                        }

                        val user = state.activeUser!!
                        val queueAlertCount = state.pendingUploadCount + state.failedUploadCount

                        Scaffold(
                            containerColor = AitbaarCanvas,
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
                                                    tone = if (state.isOnline) BadgeTone.OK else BadgeTone.WARN,
                                                    dot = true,
                                                    pulse = state.isOnline
                                                )
                                                Spacer(Modifier.width(4.dp))
                                                IconButton(
                                                    onClick = { showAccountSheet = true },
                                                    modifier = Modifier.testTag("account_menu_button")
                                                ) {
                                                    InitialsAvatar(
                                                        name = user.name,
                                                        size = 34.dp,
                                                        containerColor = AitbaarBrandSoft,
                                                        contentColor = AitbaarBrand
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
                                    .background(AitbaarCanvas)
                                    .padding(innerPadding)
                            ) {
                                when (currentTab) {
                                    AppTab.EVENTS -> OrganizerWorkspaceScreen(
                                        state = state,
                                        vm = viewModel,
                                        onOpenEventDetail = { eventId ->
                                            activeDetailEventId = eventId
                                        },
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

                if (showAccountSheet && state.activeUser != null) {
                    val user = state.activeUser!!
                    val cachedCount = state.offlineEvents.count { it.lastSyncedAt != null }
                    val queueAlertCount = state.pendingUploadCount + state.failedUploadCount
                    val openWeb: (String) -> Unit = { url ->
                        showAccountSheet = false
                        ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    }

                    ModalBottomSheet(
                        onDismissRequest = { showAccountSheet = false },
                        containerColor = AitbaarWhite,
                        shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp)
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 20.dp)
                                .padding(bottom = 28.dp),
                            verticalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            // Profile header
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(14.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                InitialsAvatar(
                                    name = user.name,
                                    size = 50.dp,
                                    containerColor = AitbaarBrand,
                                    contentColor = AitbaarWhite
                                )
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(
                                        user.name,
                                        style = MaterialTheme.typography.titleMedium.copy(
                                            fontWeight = FontWeight.Bold,
                                            color = AitbaarInk
                                        ),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        user.email,
                                        style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Spacer(Modifier.height(2.dp))
                                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        StatusBadge(
                                            text = user.role.replaceFirstChar { it.uppercase() },
                                            tone = BadgeTone.BRAND
                                        )
                                        StatusBadge(
                                            text = if (state.isOnline) "Connected" else "Offline",
                                            tone = if (state.isOnline) BadgeTone.OK else BadgeTone.WARN,
                                            dot = true,
                                            pulse = state.isOnline
                                        )
                                    }
                                }
                            }

                            // Offline status summary strip
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = AitbaarSurface,
                                border = BorderStroke(1.dp, AitbaarLine),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 14.dp, vertical = 12.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column {
                                        Text(
                                            "Connected server",
                                            style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted)
                                        )
                                        Text(
                                            "aitbaar.zebuilderspakistan.tech",
                                            style = MaterialTheme.typography.bodySmall.copy(
                                                color = AitbaarInk,
                                                fontWeight = FontWeight.SemiBold
                                            )
                                        )
                                    }
                                    Text(
                                        "$cachedCount cached · $queueAlertCount queued",
                                        style = MaterialTheme.typography.labelSmall.copy(
                                            color = if (queueAlertCount > 0) AitbaarWarn else AitbaarBrand,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    )
                                }
                            }

                            // Web Studio Shortcuts
                            Text(
                                "WEB STUDIO",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    color = AitbaarMuted,
                                    fontWeight = FontWeight.SemiBold
                                )
                            )
                            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                AccountSheetLink(
                                    title = "Organizer Dashboard",
                                    subtitle = "Full web console, analytics & bulk actions",
                                    icon = Icons.Outlined.Dashboard,
                                    onClick = { openWeb(AitbaarConfig.organizerHomeUrl()) }
                                )
                                AccountSheetLink(
                                    title = "Public Profile Page",
                                    subtitle = "Branding, logo, bio & organizer slug",
                                    icon = Icons.Outlined.Badge,
                                    onClick = { openWeb(AitbaarConfig.organizerProfileUrl()) }
                                )
                                AccountSheetLink(
                                    title = "Security & 2FA",
                                    subtitle = "Authenticator app, backup codes & password",
                                    icon = Icons.Outlined.Security,
                                    onClick = { openWeb(AitbaarConfig.organizerSecurityUrl()) }
                                )
                                AccountSheetLink(
                                    title = "Certificate Templates",
                                    subtitle = "Visual certificate designer & font layout",
                                    icon = Icons.Outlined.Draw,
                                    onClick = { openWeb(AitbaarConfig.organizerTemplatesUrl()) }
                                )
                            }

                            HorizontalDivider(color = AitbaarLine)

                            AitbaarDangerButton(
                                text = "Sign out",
                                icon = Icons.AutoMirrored.Outlined.Logout,
                                onClick = {
                                    showAccountSheet = false
                                    if (queueAlertCount > 0) {
                                        showSignOutConfirm = true
                                    } else {
                                        viewModel.signOut {
                                            activeDoorEventId = null
                                            activeDetailEventId = null
                                            currentTab = AppTab.EVENTS
                                        }
                                    }
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("sign_out_button")
                            )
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
                                        activeDetailEventId = null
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

@Composable
private fun AccountSheetLink(
    title: String,
    subtitle: String,
    icon: ImageVector,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = AitbaarWhite,
        border = BorderStroke(1.dp, AitbaarLine),
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 56.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .background(AitbaarBrandSoft, RoundedCornerShape(9.dp)),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, contentDescription = null, tint = AitbaarBrand, modifier = Modifier.size(18.dp))
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    title,
                    style = MaterialTheme.typography.titleSmall.copy(
                        fontWeight = FontWeight.SemiBold,
                        color = AitbaarInk
                    )
                )
                Text(
                    subtitle,
                    style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Icon(
                Icons.AutoMirrored.Outlined.OpenInNew,
                contentDescription = "Open in browser",
                tint = AitbaarMuted,
                modifier = Modifier.size(16.dp)
            )
        }
    }
}

