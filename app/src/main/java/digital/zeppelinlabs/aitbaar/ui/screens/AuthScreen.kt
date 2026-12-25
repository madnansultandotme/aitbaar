package digital.zeppelinlabs.aitbaar.ui.screens

import android.util.Patterns
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil.compose.AsyncImage
import digital.zeppelinlabs.aitbaar.R
import digital.zeppelinlabs.aitbaar.ui.AitbaarViewModel
import digital.zeppelinlabs.aitbaar.ui.components.*
import digital.zeppelinlabs.aitbaar.ui.theme.*

@Composable
fun AuthScreen(
    vm: AitbaarViewModel,
    onSignedIn: () -> Unit,
    onOpenPublicVerify: () -> Unit
) {
    val state by vm.uiState.collectAsStateWithLifecycle()
    var isRegister by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var twoFactorCode by remember { mutableStateOf("") }
    var useBackupCode by remember { mutableStateOf(false) }
    val needsTwoFactor = state.authTwoFactorPending

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarCanvas)
            .safeDrawingPadding()
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 20.dp)
                .widthIn(max = 520.dp)
                .align(Alignment.TopCenter),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            AitbaarBrandLogo(iconSize = 42.dp)

            // Branded hero visual using Coil AsyncImage with emerald scrim
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(148.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .border(1.dp, AitbaarLine, RoundedCornerShape(16.dp))
                    .background(AitbaarBrand)
            ) {
                AsyncImage(
                    model = R.drawable.img_hero_banner,
                    contentDescription = "Aitbaar verified attendance illustration",
                    contentScale = ContentScale.Crop,
                    placeholder = if (LocalInspectionMode.current) painterResource(R.drawable.img_hero_banner) else null,
                    error = painterResource(R.drawable.img_hero_banner),
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(Color.Transparent, AitbaarBrandHover.copy(alpha = 0.85f))
                            )
                        )
                )
                Column(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Text(
                        "Participation you can trust.",
                        style = MaterialTheme.typography.titleMedium.copy(
                            color = AitbaarWhite,
                            fontWeight = FontWeight.Bold
                        )
                    )
                    Text(
                        "Offline-ready door check-in & live verification",
                        style = MaterialTheme.typography.labelSmall.copy(color = AitbaarWhite.copy(alpha = 0.85f))
                    )
                }
            }

            AitbaarCard(contentPadding = PaddingValues(20.dp), shadowElevation = 2.dp) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    StatusBadge(
                        text = if (state.isOnline) "Live server connected" else "Offline",
                        tone = if (state.isOnline) BadgeTone.OK else BadgeTone.WARN,
                        dot = true,
                        pulse = state.isOnline
                    )
                    if (needsTwoFactor) {
                        StatusBadge("2FA", BadgeTone.BRAND, dot = true)
                    }
                }
                Spacer(Modifier.height(12.dp))
                Text(
                    text = when {
                        needsTwoFactor -> "Verify your identity"
                        isRegister -> "Create organizer account"
                        else -> "Sign in to continue"
                    },
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold, color = AitbaarInk)
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = when {
                        needsTwoFactor && useBackupCode ->
                            "Enter one of your saved backup codes to finish signing in."
                        needsTwoFactor ->
                            "Enter the 6-digit code from your authenticator app to finish signing in."
                        isRegister ->
                            "Creates a live organizer account on aitbaar.zebuilderspakistan.tech (minimum 10-character password)."
                        else ->
                            "Access your events, download guest lists, and run fast offline door check-in."
                    },
                    style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                )
                Spacer(Modifier.height(16.dp))

                if (needsTwoFactor) {
                    AitbaarTextField(
                        value = twoFactorCode,
                        onValueChange = { twoFactorCode = it },
                        label = if (useBackupCode) "Backup code" else "Authenticator code",
                        placeholder = if (useBackupCode) "XXXX-XXXX" else "123456",
                        leadingIcon = Icons.Outlined.Security,
                        keyboardOptions = KeyboardOptions(
                            keyboardType = if (useBackupCode) KeyboardType.Ascii else KeyboardType.Number
                        ),
                        modifier = Modifier.testTag("auth_two_factor_input")
                    )
                } else {
                    if (isRegister) {
                        AitbaarTextField(
                            value = name,
                            onValueChange = { name = it },
                            label = "Full name",
                            leadingIcon = Icons.Outlined.Person,
                            modifier = Modifier.testTag("auth_name_input")
                        )
                        Spacer(Modifier.height(10.dp))
                    }
                    AitbaarTextField(
                        value = email,
                        onValueChange = { email = it },
                        label = "Email",
                        placeholder = "you@domain.com",
                        leadingIcon = Icons.Outlined.Email,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                        modifier = Modifier.testTag("auth_email_input")
                    )
                    Spacer(Modifier.height(10.dp))
                    AitbaarTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = if (isRegister) "Password (min 10 chars)" else "Password",
                        leadingIcon = Icons.Outlined.Lock,
                        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = {
                            IconButton(onClick = { showPassword = !showPassword }) {
                                Icon(
                                    imageVector = if (showPassword) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                                    contentDescription = if (showPassword) "Hide password" else "Show password",
                                    tint = AitbaarMuted
                                )
                            }
                        },
                        modifier = Modifier.testTag("auth_password_input")
                    )
                }

                Spacer(Modifier.height(18.dp))
                AitbaarPrimaryButton(
                    text = when {
                        state.liveSyncLoading -> "Please wait..."
                        needsTwoFactor -> "Verify Code"
                        isRegister -> "Create Account"
                        else -> "Sign In"
                    },
                    onClick = {
                        if (needsTwoFactor) {
                            val code = twoFactorCode.trim()
                            if (code.isBlank()) {
                                vm.showMessage(if (useBackupCode) "Enter a backup code." else "Enter the 6-digit authenticator code.")
                            } else if (!useBackupCode && !Regex("^\\d{6}$").matches(code)) {
                                vm.showMessage("The authenticator code must contain 6 digits.")
                            } else {
                                vm.verifySignInTwoFactor(code, useBackupCode) { onSignedIn() }
                            }
                        } else {
                            val normalizedEmail = email.trim()
                            if (!Patterns.EMAIL_ADDRESS.matcher(normalizedEmail).matches()) {
                                vm.showMessage("Enter a valid email address.")
                            } else if (password.isBlank()) {
                                vm.showMessage("Enter your password.")
                            } else if (isRegister && name.isBlank()) {
                                vm.showMessage("Enter your full name.")
                            } else if (isRegister && password.length < 10) {
                                vm.showMessage("Password must be at least 10 characters.")
                            } else if (isRegister) {
                                vm.registerOrganizer(name, normalizedEmail, password) { onSignedIn() }
                            } else {
                                vm.signIn(normalizedEmail, password) { onSignedIn() }
                            }
                        }
                    },
                    enabled = !state.liveSyncLoading,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("auth_submit_button")
                )
                Spacer(Modifier.height(6.dp))
                if (needsTwoFactor) {
                    TextButton(
                        onClick = { useBackupCode = !useBackupCode; twoFactorCode = "" },
                        modifier = Modifier.align(Alignment.CenterHorizontally)
                    ) {
                        Text(if (useBackupCode) "Use authenticator app" else "Use a backup code", color = AitbaarBrand)
                    }
                    TextButton(
                        onClick = {
                            vm.cancelTwoFactorSignIn()
                            twoFactorCode = ""
                            useBackupCode = false
                        },
                        modifier = Modifier.align(Alignment.CenterHorizontally)
                    ) {
                        Text("Back to sign in", color = AitbaarMuted)
                    }
                } else {
                    TextButton(
                        onClick = { isRegister = !isRegister },
                        modifier = Modifier.align(Alignment.CenterHorizontally)
                    ) {
                        Text(
                            if (isRegister) "Already have an account? Sign in" else "New organizer? Create account",
                            color = AitbaarBrand,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }
            }

            if (!state.isOnline) {
                NoticeBanner(
                    text = "You are offline. Reconnect to sign in — once signed in, downloaded events work completely offline.",
                    tone = BadgeTone.WARN,
                    icon = Icons.Outlined.WifiOff
                )
            }

            AitbaarSecondaryButton(
                text = "Verify a Certificate (Public)",
                icon = Icons.Outlined.Verified,
                onClick = onOpenPublicVerify,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("auth_public_verify_button")
            )

            Text(
                text = "Secured by Better Auth · Session cookies · Optional 2FA",
                style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted)
            )
            Spacer(Modifier.height(4.dp))
        }
    }
}
