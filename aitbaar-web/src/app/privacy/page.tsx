import { PageHeader } from "@/components/ui";

export const metadata = { 
  title: "Privacy Policy",
  description: "How Aitbaar collects, uses, and protects your personal information."
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <PageHeader 
        title="Privacy Policy" 
        description="Last updated: December 24, 2024"
      />
      
      <div className="prose prose-sm mt-8 space-y-6 text-muted">
        <section>
          <h2 className="text-lg font-semibold text-ink">1. Information We Collect</h2>
          <p>When you use Aitbaar, we collect the following information:</p>
          <ul className="ml-6 list-disc space-y-2">
            <li><strong>Account Information:</strong> Name, email address, and profile photo (if you choose to upload one).</li>
            <li><strong>OAuth Information:</strong> If you sign in with Google, we receive your name, email, and profile picture from Google. We do not store your Google password.</li>
            <li><strong>Event Data:</strong> Events you create or attend, certificates you issue or receive, and registration details.</li>
            <li><strong>Usage Data:</strong> Login times, IP addresses, device information, and actions you take within the platform.</li>
            <li><strong>Security Data:</strong> Two-factor authentication setup, active sessions, and audit logs of account changes.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">2. How We Use Your Information</h2>
          <p>We use your information to:</p>
          <ul className="ml-6 list-disc space-y-2">
            <li>Provide and maintain the Aitbaar service</li>
            <li>Authenticate your identity and secure your account</li>
            <li>Issue and verify participation certificates</li>
            <li>Communicate with you about events and account updates</li>
            <li>Detect and prevent fraud or security incidents</li>
            <li>Comply with legal obligations and enforce our Terms of Service</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">3. Information Sharing</h2>
          <p>We do not sell your personal information. We share information only in these cases:</p>
          <ul className="ml-6 list-disc space-y-2">
            <li><strong>With Event Organizers:</strong> Your name and email are visible to organizers of events you register for.</li>
            <li><strong>Public Profiles:</strong> Organizer profiles and hosted events are publicly visible.</li>
            <li><strong>Service Providers:</strong> We use Neon (database), Upstash (task scheduling), and AWS S3-compatible storage (file hosting). These providers process data on our behalf under strict agreements.</li>
            <li><strong>Legal Requirements:</strong> We may disclose information when required by law or to protect rights and safety.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">4. Data Retention and Deletion</h2>
          <ul className="ml-6 list-disc space-y-2">
            <li><strong>Account Deletion:</strong> You can delete your account at any time from your settings page.</li>
            <li><strong>90-Day Restore Window:</strong> After deletion, you have 90 days to restore your account with full access.</li>
            <li><strong>Permanent Anonymization:</strong> After 90 days, your name and email are permanently removed and replaced with "Deleted account". Your events and certificates remain visible to attendees but no longer identify you.</li>
            <li><strong>Certificate Retention:</strong> Certificates are retained indefinitely for verification purposes, even after account deletion.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">5. Security</h2>
          <p>We protect your information with:</p>
          <ul className="ml-6 list-disc space-y-2">
            <li>Encrypted connections (HTTPS/TLS)</li>
            <li>Secure password hashing</li>
            <li>Optional two-factor authentication</li>
            <li>Rate limiting to prevent brute force attacks</li>
            <li>Audit logging of sensitive account changes</li>
            <li>Regular security reviews and updates</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">6. Your Rights</h2>
          <p>You have the right to:</p>
          <ul className="ml-6 list-disc space-y-2">
            <li>Access and update your personal information in your settings</li>
            <li>Delete your account and request data removal</li>
            <li>Revoke active sessions and sign out other devices</li>
            <li>Opt out of promotional emails (transactional emails required for service cannot be opted out)</li>
            <li>Request a copy of your data or deletion by contacting support</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">7. Cookies and Tracking</h2>
          <p>We use essential cookies to maintain your login session. We do not use tracking cookies or third-party analytics. Session cookies are deleted when you sign out or after 7 days of inactivity.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">8. Children's Privacy</h2>
          <p>Aitbaar is not intended for children under 13. We do not knowingly collect information from children under 13. If you believe a child has provided us with personal information, please contact us immediately.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">9. Changes to This Policy</h2>
          <p>We may update this Privacy Policy from time to time. The "Last updated" date at the top reflects the most recent changes. Continued use of Aitbaar after changes constitutes acceptance of the updated policy.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">10. Contact Us</h2>
          <p>If you have questions about this Privacy Policy or how we handle your data, contact us at:</p>
          <p className="ml-6"><strong>Email:</strong> privacy@aitbaar.com</p>
        </section>
      </div>
    </div>
  );
}
