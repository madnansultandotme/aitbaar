package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.example.data.local.SeedData
import com.example.ui.AitbaarViewModel
import com.example.ui.components.*
import com.example.ui.theme.*

@Composable
fun AuthScreen(
    vm: AitbaarViewModel,
    onSignedIn: (isAdmin: Boolean) -> Unit
) {
    var isRegister by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarSurface)
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Spacer(Modifier.height(12.dp))
        AitbaarBrandLogo(iconSize = 44.dp)

        AitbaarCard(contentPadding = PaddingValues(20.dp)) {
            Text(
                text = if (isRegister) "Create organizer account" else "Sign in",
                style = MaterialTheme.typography.headlineSmall
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = if (isRegister) "Run events, record attendance, and issue verifiable certificates."
                else "Access your Aitbaar organizer or admin workspace.",
                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
            )
            Spacer(Modifier.height(16.dp))
            if (isRegister) {
                AitbaarTextField(name, { name = it }, "Full name", leadingIcon = Icons.Outlined.Person)
                Spacer(Modifier.height(10.dp))
            }
            AitbaarTextField(email, { email = it }, "Email", placeholder = SeedData.DEMO_HOST_EMAIL, leadingIcon = Icons.Outlined.Email)
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                modifier = Modifier.fillMaxWidth(),
                label = { Text("Password") },
                visualTransformation = PasswordVisualTransformation(),
                leadingIcon = { Icon(Icons.Outlined.Lock, contentDescription = null, tint = AitbaarMuted) },
                singleLine = true,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = AitbaarBrand,
                    unfocusedBorderColor = AitbaarLine,
                    focusedLabelColor = AitbaarBrand,
                    cursorColor = AitbaarBrand
                )
            )
            Spacer(Modifier.height(16.dp))
            AitbaarPrimaryButton(
                text = if (isRegister) "Create Account" else "Sign In",
                onClick = {
                    if (isRegister) {
                        vm.registerOrganizer(name, email, password) { user -> onSignedIn(user.role == "ADMIN") }
                    } else {
                        vm.signIn(email, password) { user -> onSignedIn(user.role == "ADMIN") }
                    }
                },
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(Modifier.height(8.dp))
            TextButton(
                onClick = { isRegister = !isRegister },
                modifier = Modifier.align(Alignment.CenterHorizontally)
            ) {
                Text(if (isRegister) "Already have an account? Sign in" else "New organizer? Create account", color = AitbaarBrand)
            }
        }

        AitbaarCard(contentPadding = PaddingValues(16.dp)) {
            Text("Quick Workspace Access (Demo Accounts)", style = MaterialTheme.typography.titleSmall)
            Spacer(Modifier.height(4.dp))
            Text("Password: ${SeedData.DEMO_PASSWORD}", style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
            Spacer(Modifier.height(12.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                AitbaarSecondaryButton(
                    text = "Organizer",
                    icon = Icons.Outlined.Event,
                    onClick = { vm.quickDemoSignIn(SeedData.DEMO_HOST_EMAIL) { onSignedIn(false) } },
                    modifier = Modifier.weight(1f)
                )
                AitbaarSecondaryButton(
                    text = "Admin",
                    icon = Icons.Outlined.AdminPanelSettings,
                    onClick = { vm.quickDemoSignIn(SeedData.DEMO_ADMIN_EMAIL) { onSignedIn(true) } },
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}
