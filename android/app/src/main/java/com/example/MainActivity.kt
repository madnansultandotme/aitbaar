package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.ui.AitbaarViewModel
import com.example.ui.components.AitbaarBrandLogo
import com.example.ui.screens.*
import com.example.ui.theme.*

private sealed interface AppScreen {
    data object Home : AppScreen
    data class PublicEvent(val eventId: String) : AppScreen
    data class CheckIn(val token: String? = null) : AppScreen
    data object Certificates : AppScreen
    data class Verify(val certId: String? = null) : AppScreen
    data object Auth : AppScreen
    data object Workspace : AppScreen
    data class EventDetail(val eventId: String) : AppScreen
    data class CheckInQr(val eventId: String, val dayId: String? = null) : AppScreen
    data object Templates : AppScreen
    data object IssuedCertificates : AppScreen
    data object Admin : AppScreen
}

private data class NavTab(
    val label: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val screen: AppScreen
)

class MainActivity : ComponentActivity() {
    private val viewModel: AitbaarViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            AitbaarTheme {
                val state by viewModel.uiState.collectAsStateWithLifecycle()
                val snackbarHostState = remember { SnackbarHostState() }
                var currentScreen by remember { mutableStateOf<AppScreen>(AppScreen.Home) }

                LaunchedEffect(state.snackbarMessage) {
                    state.snackbarMessage?.let { msg ->
                        snackbarHostState.showSnackbar(msg)
                        viewModel.consumeMessage()
                    }
                }

                // BackHandler for secondary screens so Android system back behaves naturally
                val isRootTab = currentScreen is AppScreen.Home ||
                    currentScreen is AppScreen.CheckIn ||
                    currentScreen is AppScreen.Certificates ||
                    currentScreen is AppScreen.Verify ||
                    currentScreen is AppScreen.Workspace ||
                    currentScreen is AppScreen.Auth

                BackHandler(enabled = !isRootTab) {
                    currentScreen = when (currentScreen) {
                        is AppScreen.PublicEvent -> AppScreen.Home
                        is AppScreen.EventDetail -> AppScreen.Workspace
                        is AppScreen.CheckInQr -> AppScreen.EventDetail((currentScreen as AppScreen.CheckInQr).eventId)
                        is AppScreen.Templates -> AppScreen.Workspace
                        is AppScreen.IssuedCertificates -> if (state.isAdmin) AppScreen.Admin else AppScreen.Workspace
                        is AppScreen.Admin -> AppScreen.Workspace
                        else -> AppScreen.Home
                    }
                }

                val tabs = listOf(
                    NavTab("Home", Icons.Filled.Home, Icons.Outlined.Home, AppScreen.Home),
                    NavTab("Check-in", Icons.Filled.QrCode2, Icons.Outlined.QrCode2, AppScreen.CheckIn()),
                    NavTab("Certs", Icons.Filled.WorkspacePremium, Icons.Outlined.WorkspacePremium, AppScreen.Certificates),
                    NavTab("Verify", Icons.Filled.Verified, Icons.Outlined.Verified, AppScreen.Verify()),
                    NavTab(
                        label = if (state.activeUser != null) "Studio" else "Sign in",
                        selectedIcon = if (state.activeUser != null) Icons.Filled.Dashboard else Icons.Filled.Person,
                        unselectedIcon = if (state.activeUser != null) Icons.Outlined.Dashboard else Icons.Outlined.Person,
                        screen = if (state.activeUser != null) AppScreen.Workspace else AppScreen.Auth
                    )
                )

                val showChrome = currentScreen !is AppScreen.CheckInQr

                @OptIn(ExperimentalMaterial3Api::class)
                Scaffold(
                    containerColor = AitbaarWhite,
                    snackbarHost = { SnackbarHost(snackbarHostState) },
                    topBar = {
                        if (showChrome) {
                            Surface(color = AitbaarWhite, tonalElevation = 0.dp, shadowElevation = 0.dp) {
                                Column {
                                    TopAppBar(
                                        title = { AitbaarBrandLogo(iconSize = 30.dp) },
                                        colors = TopAppBarDefaults.topAppBarColors(containerColor = AitbaarWhite),
                                        actions = {
                                            if (state.isAdmin) {
                                                IconButton(onClick = { currentScreen = AppScreen.Admin }) {
                                                    Icon(Icons.Outlined.AdminPanelSettings, contentDescription = "Platform Admin", tint = AitbaarBrand)
                                                }
                                            }
                                        }
                                    )
                                    HorizontalDivider(color = AitbaarLine)
                                }
                            }
                        }
                    },
                    bottomBar = {
                        if (showChrome) {
                            Column {
                                HorizontalDivider(color = AitbaarLine)
                                NavigationBar(
                                    containerColor = AitbaarWhite,
                                    tonalElevation = 0.dp
                                ) {
                                    tabs.forEach { tab ->
                                        val selected = when (tab.label) {
                                            "Home" -> currentScreen is AppScreen.Home || currentScreen is AppScreen.PublicEvent
                                            "Check-in" -> currentScreen is AppScreen.CheckIn
                                            "Certs" -> currentScreen is AppScreen.Certificates
                                            "Verify" -> currentScreen is AppScreen.Verify
                                            else -> currentScreen is AppScreen.Auth ||
                                                currentScreen is AppScreen.Workspace ||
                                                currentScreen is AppScreen.EventDetail ||
                                                currentScreen is AppScreen.Templates ||
                                                currentScreen is AppScreen.IssuedCertificates ||
                                                currentScreen is AppScreen.Admin
                                        }
                                        NavigationBarItem(
                                            selected = selected,
                                            onClick = { currentScreen = tab.screen },
                                            icon = {
                                                Icon(
                                                    imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                                                    contentDescription = tab.label
                                                )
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
                    }
                ) { innerPadding ->
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(innerPadding)
                    ) {
                        when (val s = currentScreen) {
                            is AppScreen.Home -> HomeScreen(
                                state = state,
                                onOpenEvent = { currentScreen = AppScreen.PublicEvent(it) },
                                onNavigateCheckIn = { currentScreen = AppScreen.CheckIn() },
                                onNavigateCertificates = { currentScreen = AppScreen.Certificates },
                                onNavigateVerify = { currentScreen = AppScreen.Verify() },
                                onNavigateWorkspace = {
                                    currentScreen = if (state.activeUser != null) AppScreen.Workspace else AppScreen.Auth
                                }
                            )
                            is AppScreen.PublicEvent -> PublicEventScreen(
                                eventId = s.eventId,
                                state = state,
                                vm = viewModel,
                                onBack = { currentScreen = AppScreen.Home },
                                onOpenCheckIn = { token -> currentScreen = AppScreen.CheckIn(token) },
                                onOpenCertificates = { currentScreen = AppScreen.Certificates },
                                onOpenVerify = { currentScreen = AppScreen.Verify() }
                            )
                            is AppScreen.CheckIn -> CheckInScreen(
                                prefillToken = s.token,
                                state = state,
                                vm = viewModel
                            )
                            is AppScreen.Certificates -> CertificatePortalScreen(
                                state = state,
                                vm = viewModel,
                                onVerifyId = { id -> currentScreen = AppScreen.Verify(id) }
                            )
                            is AppScreen.Verify -> VerifyScreen(
                                prefillId = s.certId,
                                state = state,
                                vm = viewModel
                            )
                            is AppScreen.Auth -> AuthScreen(
                                vm = viewModel,
                                onSignedIn = { isAdmin ->
                                    currentScreen = if (isAdmin) AppScreen.Admin else AppScreen.Workspace
                                }
                            )
                            is AppScreen.Workspace -> OrganizerWorkspaceScreen(
                                state = state,
                                vm = viewModel,
                                onOpenEvent = { currentScreen = AppScreen.EventDetail(it) },
                                onOpenQr = { currentScreen = AppScreen.CheckInQr(it) },
                                onOpenTemplates = { currentScreen = AppScreen.Templates },
                                onOpenCertificates = { currentScreen = AppScreen.IssuedCertificates },
                                onOpenAdmin = { currentScreen = AppScreen.Admin },
                                onSignOut = { viewModel.signOut { currentScreen = AppScreen.Home } }
                            )
                            is AppScreen.EventDetail -> EventDetailScreen(
                                eventId = s.eventId,
                                state = state,
                                vm = viewModel,
                                onBack = { currentScreen = AppScreen.Workspace },
                                onOpenQr = { eid, did -> currentScreen = AppScreen.CheckInQr(eid, did) },
                                onOpenPublicPage = { currentScreen = AppScreen.PublicEvent(it) }
                            )
                            is AppScreen.CheckInQr -> CheckInQrScreen(
                                eventId = s.eventId,
                                dayId = s.dayId,
                                state = state,
                                vm = viewModel,
                                onBack = { currentScreen = AppScreen.EventDetail(s.eventId) }
                            )
                            is AppScreen.Templates -> TemplatesScreen(
                                state = state,
                                vm = viewModel,
                                onBack = { currentScreen = AppScreen.Workspace }
                            )
                            is AppScreen.IssuedCertificates -> IssuedCertificatesScreen(
                                state = state,
                                vm = viewModel,
                                onBack = { currentScreen = if (state.isAdmin) AppScreen.Admin else AppScreen.Workspace },
                                onVerify = { currentScreen = AppScreen.Verify(it) }
                            )
                            is AppScreen.Admin -> AdminWorkspaceScreen(
                                state = state,
                                vm = viewModel,
                                onBack = { currentScreen = AppScreen.Workspace },
                                onOpenCertificates = { currentScreen = AppScreen.IssuedCertificates }
                            )
                        }
                    }
                }
            }
        }
    }
}
