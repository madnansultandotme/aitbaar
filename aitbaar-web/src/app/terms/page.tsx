import { PageHeader } from "@/components/ui";

export const metadata = { 
  title: "Terms of Service",
  description: "Terms and conditions for using Aitbaar."
};

export default function TermsOfServicePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <PageHeader 
        title="Terms of Service" 
        description="Last updated: December 24, 2024"
      />
      
      <div className="prose prose-sm mt-8 space-y-6 text-muted">
        <section>
          <h2 className="text-lg font-semibold text-ink">1. Acceptance of Terms</h2>
          <p>By accessing or using Aitbaar, you agree to be bound by these Terms of Service and our Privacy Policy. If you do not agree, you may not use the service.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">2. Description of Service</h2>
          <p>Aitbaar is a platform for event organizers to issue verifiable participation certificates and for attendees to collect and share proof of attendance. The service includes:</p>
          <ul className="ml-6 list-disc space-y-2">
            <li>Event management and registration</li>
            <li>Digital certificate issuance and verification</li>
            <li>Public organizer profiles</li>
            <li>Certificate portal for attendees</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">3. Account Registration</h2>
          <ul className="ml-6 list-disc space-y-2">
            <li>You must provide accurate and complete information when creating an account.</li>
            <li>You are responsible for maintaining the security of your account credentials.</li>
            <li>You must be at least 13 years old to create an account.</li>
            <li>One person may not maintain multiple accounts.</li>
            <li>You may sign in with your email and password, email code, or Google OAuth.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">4. Acceptable Use</h2>
          <p>You agree not to:</p>
          <ul className="ml-6 list-disc space-y-2">
            <li>Issue fraudulent or misleading certificates</li>
            <li>Impersonate another person or organization</li>
            <li>Collect or harvest user information without consent</li>
            <li>Interfere with the proper functioning of the service</li>
            <li>Attempt to gain unauthorized access to accounts or systems</li>
            <li>Use the service for illegal purposes or to violate any laws</li>
            <li>Transmit viruses, malware, or malicious code</li>
            <li>Spam, harass, or abuse other users</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">5. Organizer Responsibilities</h2>
          <p>As an event organizer, you are responsible for:</p>
          <ul className="ml-6 list-disc space-y-2">
            <li>Accurate event information and certificate details</li>
            <li>Only issuing certificates to verified participants</li>
            <li>Complying with applicable laws regarding data collection and event hosting</li>
            <li>Respecting attendee privacy and not misusing their information</li>
            <li>Maintaining your organizer profile and public page content</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">6. Certificates</h2>
          <ul className="ml-6 list-disc space-y-2">
            <li>Certificates are verifiable digital records of participation.</li>
            <li>Aitbaar does not guarantee the accuracy or legitimacy of certificates issued by organizers.</li>
            <li>Certificates remain accessible even if the issuing organizer deletes their account.</li>
            <li>Certificate verification is public and available without login.</li>
            <li>You may not forge, alter, or misrepresent certificates.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">7. Content Ownership</h2>
          <ul className="ml-6 list-disc space-y-2">
            <li>You retain ownership of content you upload (profile photos, event descriptions, certificate templates).</li>
            <li>You grant Aitbaar a license to display, store, and transmit your content as necessary to provide the service.</li>
            <li>You represent that you have the right to upload and share the content you provide.</li>
            <li>Aitbaar reserves the right to remove content that violates these Terms.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">8. Account Suspension and Termination</h2>
          <p>We reserve the right to:</p>
          <ul className="ml-6 list-disc space-y-2">
            <li>Suspend or terminate accounts that violate these Terms</li>
            <li>Remove content that violates our policies</li>
            <li>Refuse service to anyone for any reason</li>
            <li>Terminate the service entirely with reasonable notice</li>
          </ul>
          <p className="mt-2">You may delete your account at any time from your settings. Deleted accounts enter a 90-day restore window before permanent anonymization.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">9. Disclaimers</h2>
          <p>THE SERVICE IS PROVIDED "AS IS" WITHOUT WARRANTIES OF ANY KIND. WE DO NOT GUARANTEE:</p>
          <ul className="ml-6 list-disc space-y-2">
            <li>Uninterrupted or error-free service</li>
            <li>Accuracy or reliability of information on the platform</li>
            <li>Security against unauthorized access or data loss</li>
            <li>That certificates issued by organizers are legitimate</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">10. Limitation of Liability</h2>
          <p>TO THE MAXIMUM EXTENT PERMITTED BY LAW, AITBAAR AND ITS OPERATORS SHALL NOT BE LIABLE FOR:</p>
          <ul className="ml-6 list-disc space-y-2">
            <li>Indirect, incidental, or consequential damages</li>
            <li>Loss of data, profits, or business opportunities</li>
            <li>Damages resulting from use or inability to use the service</li>
            <li>Actions or content of organizers or attendees</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">11. Indemnification</h2>
          <p>You agree to indemnify and hold harmless Aitbaar, its operators, and service providers from any claims, damages, or expenses arising from:</p>
          <ul className="ml-6 list-disc space-y-2">
            <li>Your use of the service</li>
            <li>Your violation of these Terms</li>
            <li>Your violation of any rights of another party</li>
            <li>Content you upload or certificates you issue</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">12. Changes to Terms</h2>
          <p>We may update these Terms from time to time. The "Last updated" date at the top reflects the most recent changes. Material changes will be announced via email or a notice on the platform. Continued use after changes constitutes acceptance.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">13. Governing Law</h2>
          <p>These Terms are governed by and construed in accordance with applicable laws. Any disputes shall be resolved in the courts of competent jurisdiction.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-ink">14. Contact</h2>
          <p>For questions about these Terms, contact us at:</p>
          <p className="ml-6"><strong>Email:</strong> legal@aitbaar.com</p>
        </section>
      </div>
    </div>
  );
}
